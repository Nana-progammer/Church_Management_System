const db = require('../config/db');
const { logAction } = require('../utils/auditLogger');

// 1. Scoped Department Overview Dashboard (KPIs, Turnout, Birthdays, Consecutive Absences)
const getLeaderDashboard = async (req, res) => {
  const deptId = req.scopedDepartmentId;
  if (!deptId) {
    return res.status(400).json({ error: 'Department scope is required.' });
  }

  try {
    const [deptRows] = await db.execute('SELECT * FROM departments WHERE id = ?', [deptId]);
    if (deptRows.length === 0) {
      return res.status(404).json({ error: 'Assigned department not found.' });
    }
    const department = deptRows[0];

    // Active members in this department
    const [memberRows] = await db.execute(
      `SELECT id, member_code, name, email, phone, gender, dob, membership_status
       FROM users
       WHERE assigned_department_id = ?
         AND (membership_status = 'Active' OR membership_status IS NULL)`,
      [deptId]
    );

    const activeGroupSize = memberRows.length;

    // Upcoming birthdays inside this department (within the next 30 days)
    const [upcomingBirthdays] = await db.execute(
      `SELECT id, member_code, name, phone, dob,
              DATE_FORMAT(dob, '%M %d') AS birthday_label
       FROM users
       WHERE assigned_department_id = ?
         AND dob IS NOT NULL
         AND (
           DATE_FORMAT(dob, '%m-%d') BETWEEN DATE_FORMAT(CURDATE(), '%m-%d')
           AND DATE_FORMAT(DATE_ADD(CURDATE(), INTERVAL 30 DAY), '%m-%d')
         )
       ORDER BY DATE_FORMAT(dob, '%m-%d') ASC`,
      [deptId]
    );

    // Last department/service session turnout & 3-consecutive-absence alerts
    let lastServiceTurnoutPct = 0;
    let consecutiveAbsentees = [];

    const [recentSessions] = await db.execute(
      `SELECT id, title, starts_at
       FROM attendance_sessions
       WHERE department_id = ? OR department_id IS NULL
       ORDER BY starts_at DESC
       LIMIT 3`,
      [deptId]
    );

    if (recentSessions.length > 0 && activeGroupSize > 0) {
      const [presentRows] = await db.execute(
        `SELECT COUNT(DISTINCT ar.user_id) AS presentCount
         FROM attendance_records ar
         JOIN users u ON ar.user_id = u.id
         WHERE ar.session_id = ? AND u.assigned_department_id = ?`,
        [recentSessions[0].id, deptId]
      );
      lastServiceTurnoutPct = Math.min(
        100,
        Math.round((presentRows[0].presentCount / activeGroupSize) * 100)
      );
    }

    if (recentSessions.length === 3) {
      const sIds = recentSessions.map(s => s.id);
      const [absentRows] = await db.execute(
        `SELECT u.id, u.member_code, u.name, u.phone
         FROM users u
         WHERE u.assigned_department_id = ?
           AND (u.membership_status = 'Active' OR u.membership_status IS NULL)
           AND NOT EXISTS (
             SELECT 1 FROM attendance_records ar
             WHERE ar.user_id = u.id AND ar.session_id IN (?, ?, ?)
           )`,
        [deptId, ...sIds]
      );
      consecutiveAbsentees = absentRows;
    }

    // Internal department dues summary (completely separate from central church tithes)
    const [duesRows] = await db.execute(
      'SELECT COALESCE(SUM(amount), 0) AS totalDues FROM department_dues WHERE department_id = ?',
      [deptId]
    );

    res.status(200).json({
      department,
      kpis: {
        activeGroupSize,
        lastServiceTurnoutPct,
        upcomingBirthdaysCount: upcomingBirthdays.length,
        consecutiveAbsenteesCount: consecutiveAbsentees.length,
        internalDuesCollected: parseFloat(duesRows[0].totalDues || 0)
      },
      upcomingBirthdays,
      consecutiveAbsentees
    });
  } catch (err) {
    console.error('Leader dashboard error:', err);
    res.status(500).json({ error: 'Failed to load department dashboard' });
  }
};

// 2. Scoped Roster & Internal Group Duties/Roles
const getDepartmentRoster = async (req, res) => {
  const deptId = req.scopedDepartmentId;
  try {
    const [members] = await db.execute(
      `SELECT u.id, u.member_code, u.name, u.email, u.phone, u.gender, u.dob, u.membership_status,
              TIMESTAMPDIFF(YEAR, u.dob, CURDATE()) AS age,
              dr.role_title AS internal_role, dr.shift_schedule
       FROM users u
       LEFT JOIN department_roles dr ON dr.user_id = u.id AND dr.department_id = ?
       WHERE u.assigned_department_id = ?
       ORDER BY u.name ASC`,
      [deptId, deptId]
    );
    res.status(200).json(members);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load department roster' });
  }
};

const assignDepartmentRole = async (req, res) => {
  const deptId = req.scopedDepartmentId;
  const { user_id, role_title, shift_schedule } = req.body;

  if (!user_id || !role_title) {
    return res.status(400).json({ error: 'Member ID and role title are required.' });
  }

  try {
    // Verify the target member belongs to this leader's department
    const [check] = await db.execute(
      'SELECT id FROM users WHERE id = ? AND assigned_department_id = ?',
      [user_id, deptId]
    );
    if (check.length === 0) {
      return res.status(403).json({ error: 'Member does not belong to your department.' });
    }

    await db.execute('DELETE FROM department_roles WHERE department_id = ? AND user_id = ?', [deptId, user_id]);
    await db.execute(
      'INSERT INTO department_roles (department_id, user_id, role_title, shift_schedule) VALUES (?, ?, ?, ?)',
      [deptId, user_id, role_title, shift_schedule || null]
    );

    await logAction(req.user.id, 'DEPT_ROLE_ASSIGNED', `Assigned "${role_title}" to user #${user_id} in dept #${deptId}`, req);
    res.status(200).json({ message: 'Department role assigned successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to assign department role' });
  }
};

// 3. Group Attendance & Children's Ministry Age-Bracket Check-In / Safe Pickup
const getChildrensMinistryRoster = async (req, res) => {
  const deptId = req.scopedDepartmentId;
  try {
    const [children] = await db.execute(
      `SELECT u.id, u.member_code, u.name, u.dob,
              TIMESTAMPDIFF(YEAR, u.dob, CURDATE()) AS age,
              CASE
                WHEN TIMESTAMPDIFF(YEAR, u.dob, CURDATE()) BETWEEN 0 AND 2 THEN '0-2'
                WHEN TIMESTAMPDIFF(YEAR, u.dob, CURDATE()) BETWEEN 3 AND 5 THEN '3-5'
                WHEN TIMESTAMPDIFF(YEAR, u.dob, CURDATE()) BETWEEN 6 AND 12 THEN '6-12'
                WHEN TIMESTAMPDIFF(YEAR, u.dob, CURDATE()) BETWEEN 13 AND 17 THEN '13-17'
                ELSE 'Adult'
              END AS age_bracket,
              p.id AS guardian_id, p.name AS guardian_name, p.phone AS guardian_phone, hm.relationship_role
       FROM users u
       LEFT JOIN household_members child_hm ON child_hm.user_id = u.id AND child_hm.relationship_role = 'Child'
       LEFT JOIN household_members hm ON hm.household_id = child_hm.household_id AND hm.can_pickup_children = 1
       LEFT JOIN users p ON p.id = hm.user_id
       WHERE u.assigned_department_id = ?
          OR (u.dob IS NOT NULL AND TIMESTAMPDIFF(YEAR, u.dob, CURDATE()) < 18)
       ORDER BY age ASC, u.name ASC`,
      [deptId]
    );
    res.status(200).json(children);
  } catch (err) {
    console.error('Kids roster error:', err);
    res.status(500).json({ error: 'Failed to load Children\'s Ministry roster' });
  }
};

const markDepartmentAttendance = async (req, res) => {
  const deptId = req.scopedDepartmentId;
  const { session_id, user_id, age_bracket = 'Adult', is_kids_checkin = false } = req.body;

  if (!session_id || !user_id) {
    return res.status(400).json({ error: 'Session ID and Member ID are required.' });
  }

  try {
    await db.execute(
      `INSERT INTO attendance_records
        (session_id, user_id, department_id, age_bracket, check_in_method, checked_in_by, checked_in_at)
       VALUES (?, ?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE
         checked_in_by = VALUES(checked_in_by),
         age_bracket = VALUES(age_bracket)`,
      [
        session_id,
        user_id,
        deptId,
        age_bracket,
        is_kids_checkin ? 'Kids Check-In' : 'Manual Entry',
        req.user.id
      ]
    );

    res.status(200).json({ message: 'Attendance recorded successfully.' });
  } catch (err) {
    console.error('Mark dept attendance error:', err);
    res.status(500).json({ error: 'Failed to mark department attendance' });
  }
};

const verifyChildPickup = async (req, res) => {
  const { attendance_record_id } = req.body;
  try {
    await db.execute(
      `UPDATE attendance_records
       SET checked_out_at = NOW(), checked_out_by = ?, pickup_verified = 1
       WHERE id = ?`,
      [req.user.id, attendance_record_id]
    );
    await logAction(req.user.id, 'KIDS_PICKUP_VERIFIED', `Verified safe child pickup for attendance #${attendance_record_id}`, req);
    res.status(200).json({ message: 'Child pickup verified and checked out safely.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to verify child pickup' });
  }
};

// 4. Internal Department Dues (Separate from central tithes)
const getDepartmentDues = async (req, res) => {
  const deptId = req.scopedDepartmentId;
  try {
    const [rows] = await db.execute(
      `SELECT dd.*, u.name AS member_name, u.member_code
       FROM department_dues dd
       JOIN users u ON dd.user_id = u.id
       WHERE dd.department_id = ?
       ORDER BY dd.payment_date DESC, dd.id DESC`,
      [deptId]
    );
    res.status(200).json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load department dues' });
  }
};

const recordDepartmentDue = async (req, res) => {
  const deptId = req.scopedDepartmentId;
  const { user_id, amount, period_label, notes } = req.body;

  if (!user_id || !amount || parseFloat(amount) <= 0) {
    return res.status(400).json({ error: 'Member and valid dues amount are required.' });
  }

  try {
    const [check] = await db.execute(
      'SELECT id FROM users WHERE id = ? AND assigned_department_id = ?',
      [user_id, deptId]
    );
    if (check.length === 0) {
      return res.status(403).json({ error: 'Member is not in your department.' });
    }

    const [result] = await db.execute(
      `INSERT INTO department_dues (department_id, user_id, amount, payment_date, period_label, notes, recorded_by)
       VALUES (?, ?, ?, CURDATE(), ?, ?, ?)`,
      [deptId, user_id, parseFloat(amount), period_label || null, notes || null, req.user.id]
    );

    res.status(201).json({ id: result.insertId, message: 'Internal department due recorded.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to record department due' });
  }
};

// 5. Targeted SMS to Own Department Members Only
const sendDepartmentSms = async (req, res) => {
  const deptId = req.scopedDepartmentId;
  const { message_body } = req.body;

  if (!message_body || !message_body.trim()) {
    return res.status(400).json({ error: 'Message content is required.' });
  }

  try {
    const [members] = await db.execute(
      `SELECT id, name, phone FROM users
       WHERE assigned_department_id = ? AND phone IS NOT NULL AND phone <> ''`,
      [deptId]
    );

    for (const m of members) {
      await db.execute(
        `INSERT INTO sms_logs (recipient_phone, recipient_user_id, sms_category, message_body, delivery_status, sent_by)
         VALUES (?, ?, 'Department Broadcast', ?, 'Sent', ?)`,
        [m.phone, m.id, message_body.trim(), req.user.id]
      );
    }

    await logAction(req.user.id, 'DEPT_SMS_BROADCAST', `Sent department SMS to ${members.length} members in dept #${deptId}`, req);
    res.status(200).json({ message: `Department SMS queued for ${members.length} members.` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send department SMS' });
  }
};

module.exports = {
  getLeaderDashboard,
  getDepartmentRoster,
  assignDepartmentRole,
  getChildrensMinistryRoster,
  markDepartmentAttendance,
  verifyChildPickup,
  getDepartmentDues,
  recordDepartmentDue,
  sendDepartmentSms
};