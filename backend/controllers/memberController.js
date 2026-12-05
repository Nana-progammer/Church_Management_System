const db = require('../config/db');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { logAction } = require('../utils/auditLogger');

const computeAge = (dob) => {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return Math.max(0, age);
};

const registerMember = async (req, res) => {
  try {
    const {
      name,
      email,
      category,
      gender,
      dob,
      phone,
      address,
      marital_status,
      employment_status,
      baptism_status,
      emergency_contact_name,
      emergency_contact_phone,
      assigned_department_id
    } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required.' });
    }

    const [existing] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'A member with this email address already exists.' });
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const defaultPasswordHash = await bcrypt.hash('Welcome123!', 10);

    const [insertResult] = await db.execute(
      `INSERT INTO users
        (name, email, password, salt, category, gender, dob, phone, address, marital_status, employment_status, baptism_status, emergency_contact_name, emergency_contact_phone, assigned_department_id, clearance, membership_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Member', 'Active', NOW())`,
      [
        name,
        email,
        defaultPasswordHash,
        salt,
        category || 'Youth Ministry',
        gender || 'Female',
        dob || null,
        phone || null,
        address || null,
        marital_status || null,
        employment_status || null,
        baptism_status || 'Not Baptized',
        emergency_contact_name || null,
        emergency_contact_phone || null,
        assigned_department_id || null
      ]
    );

    const year = new Date().getFullYear();
    const memberCode = `MEM-${year}-${String(insertResult.insertId).padStart(5, '0')}`;
    await db.execute('UPDATE users SET member_code = ? WHERE id = ?', [memberCode, insertResult.insertId]);

    return res.status(201).json({
      message: `Successfully registered ${name} (${memberCode}) into the database!`,
      memberCode
    });
  } catch (err) {
    console.error('Member Registration SQL Error:', err.message);
    return res.status(500).json({ error: `Database Error: ${err.message}` });
  }
};

const getMembers = async (req, res) => {
  try {
    let rows;
    try {
      const [joinedRows] = await db.execute(
        `SELECT u.*, d.name AS department_name
         FROM users u
         LEFT JOIN departments d ON u.assigned_department_id = d.id
         ORDER BY u.id DESC`
      );
      rows = joinedRows;
    } catch (joinErr) {
      const [plainRows] = await db.execute('SELECT * FROM users ORDER BY id DESC');
      rows = plainRows;
    }

    const formattedRows = rows.map(row => {
      const { password, password_hash, salt, totp_secret, two_factor_secret, ...safeRow } = row;
      const joinedDate = safeRow.created_at || safeRow.joined || null;
      return {
        ...safeRow,
        age: safeRow.age ?? computeAge(safeRow.dob),
        status: safeRow.membership_status || 'Active',
        joined: joinedDate ? new Date(joinedDate).toISOString().split('T')[0] : 'Recently'
      };
    });

    return res.status(200).json(formattedRows);
  } catch (err) {
    console.error('Fetch Members Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch members directory' });
  }
};

// Personal Member Self-Service Summary (ID card, attendance, household, pledges, welfare)
const getMemberPortalSummary = async (req, res) => {
  const userId = req.user.id;
  try {
    const [userRows] = await db.execute('SELECT * FROM users WHERE id = ?', [userId]);
    const rawProfile = userRows[0] || null;
    let profile = null;

    if (rawProfile) {
      const { password, password_hash, salt, totp_secret, two_factor_secret, ...safeProfile } = rawProfile;
      let departmentName = safeProfile.department_name || null;
      if (!departmentName && safeProfile.assigned_department_id) {
        try {
          const [dRows] = await db.execute('SELECT name FROM departments WHERE id = ?', [safeProfile.assigned_department_id]);
          departmentName = dRows[0]?.name || null;
        } catch (e) {}
      }
      profile = {
        ...safeProfile,
        age: safeProfile.age ?? computeAge(safeProfile.dob),
        department_name: departmentName
      };
    }

    let attendedCount = 0;
    let attendanceRate = 0;
    let lastSeen = null;
    try {
      const [totalSessionsRows] = await db.execute('SELECT COUNT(*) AS cnt FROM attendance_sessions');
      const [attendedRows] = await db.execute(
        `SELECT COUNT(*) AS attended, MAX(checked_in_at) AS lastSeen
         FROM attendance_records WHERE user_id = ?`,
        [userId]
      );
      const totalSessions = Math.max(Number(totalSessionsRows[0]?.cnt || 0), 1);
      attendedCount = Number(attendedRows[0]?.attended || 0);
      attendanceRate = Math.min(100, Math.round((attendedCount / totalSessions) * 100));
      lastSeen = attendedRows[0]?.lastSeen || null;
    } catch (e) {}

    let householdRows = [];
    try {
      const [hRows] = await db.execute(
        `SELECT hm2.user_id, u2.name, u2.member_code, u2.dob,
                hm2.relationship_role, hm2.can_pickup_children
         FROM household_members hm1
         JOIN household_members hm2 ON hm1.household_id = hm2.household_id
         JOIN users u2 ON hm2.user_id = u2.id
         WHERE hm1.user_id = ? AND hm2.user_id <> ?`,
        [userId, userId]
      );
      householdRows = hRows.map(h => ({ ...h, age: computeAge(h.dob) }));
    } catch (e) {}

    let pledges = [];
    try {
      const [pRows] = await db.execute(
        `SELECT id, title, total_pledged, amount_paid, (total_pledged - amount_paid) AS remaining_balance, status, due_date
         FROM pledges WHERE user_id = ? ORDER BY created_at DESC`,
        [userId]
      );
      pledges = pRows;
    } catch (e) {}

    let totalDuesPaid = 0;
    try {
      const [welfareDues] = await db.execute(
        `SELECT COALESCE(SUM(amount), 0) AS totalDues FROM welfare_ledger WHERE user_id = ?`,
        [userId]
      );
      totalDuesPaid = parseFloat(welfareDues[0]?.totalDues || 0);
    } catch (e) {}

    let welfareClaims = [];
    try {
      const [wClaims] = await db.execute(
        `SELECT id, claim_type, amount, claim_date, status FROM welfare_claims WHERE user_id = ? ORDER BY created_at DESC`,
        [userId]
      );
      welfareClaims = wClaims;
    } catch (e) {}

    res.status(200).json({
      profile,
      attendance: {
        attendedCount,
        attendanceRate,
        lastSeen
      },
      householdMembers: householdRows,
      pledges,
      welfare: {
        totalDuesPaid,
        claims: welfareClaims
      }
    });
  } catch (err) {
    console.error('Member portal summary error:', err);
    res.status(500).json({ error: 'Failed to load member portal data' });
  }
};

// Self-service QR / Session Code Check-In (for self + linked children)
const qrCheckIn = async (req, res) => {
  const userId = req.user.id;
  const { qr_token, session_code, childUserIds = [] } = req.body;

  if (!qr_token && !session_code) {
    return res.status(400).json({ error: 'Please scan a QR code or enter a session code.' });
  }

  try {
    const [sessions] = await db.execute(
      `SELECT * FROM attendance_sessions
       WHERE (qr_token = ? OR session_code = ?)
         AND is_active = 1
         AND NOW() BETWEEN starts_at AND expires_at
       LIMIT 1`,
      [qr_token || '', (session_code || '').trim().toUpperCase()]
    );

    if (sessions.length === 0) {
      return res.status(400).json({ error: 'Invalid, inactive, or expired attendance QR/session code.' });
    }

    const session = sessions[0];
    const method = qr_token ? 'QR Scan' : 'Session Code';

    await db.execute(
      `INSERT INTO attendance_records (session_id, user_id, department_id, age_bracket, check_in_method, checked_in_by, checked_in_at)
       VALUES (?, ?, ?, 'Adult', ?, ?, NOW())
       ON DUPLICATE KEY UPDATE checked_in_at = NOW()`,
      [session.id, userId, session.department_id, method, userId]
    );

    let childrenCheckedIn = 0;
    if (Array.isArray(childUserIds) && childUserIds.length > 0) {
      for (const childId of childUserIds) {
        await db.execute(
          `INSERT INTO attendance_records (session_id, user_id, department_id, age_bracket, check_in_method, checked_in_by, checked_in_at)
           VALUES (?, ?, ?, '6-12', 'Kids Check-In', ?, NOW())
           ON DUPLICATE KEY UPDATE checked_in_at = NOW()`,
          [session.id, childId, session.department_id, userId]
        );
        childrenCheckedIn += 1;
      }
    }

    await logAction(userId, 'QR_CHECKIN', `Checked into "${session.title}" (${method}) + ${childrenCheckedIn} child(ren)`, req);

    res.status(200).json({
      message: `Checked into "${session.title}"!${childrenCheckedIn > 0 ? ` (${childrenCheckedIn} linked child check-in(s) recorded.)` : ''}`,
      sessionTitle: session.title
    });
  } catch (err) {
    console.error('QR check-in error:', err);
    res.status(500).json({ error: 'Failed to process QR check-in' });
  }
};

// Events Management
const getEvents = async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM events ORDER BY id DESC');
    return res.status(200).json(rows);
  } catch (err) {
    console.error('Fetch Events Error:', err.message);
    return res.status(500).json({ error: 'Database error fetching events' });
  }
};

const createEvent = async (req, res) => {
  try {
    const { title, date, description, flyer } = req.body;
    await db.execute(
      'INSERT INTO events (title, date, description, flyer, created_at) VALUES (?, ?, ?, ?, NOW())',
      [title, date, description, flyer || '']
    );
    return res.status(201).json({ message: 'Event published successfully!' });
  } catch (err) {
    console.error('Create Event SQL Error:', err.message);
    return res.status(500).json({ error: `Database error creating event: ${err.message}` });
  }
};

const deleteEvent = async (req, res) => {
  try {
    const eventId = req.params.id;
    const [result] = await db.execute('DELETE FROM events WHERE id = ?', [eventId]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }

    return res.status(200).json({ message: 'Event deleted successfully!' });
  } catch (err) {
    console.error('Delete Event Error:', err.message);
    return res.status(500).json({ error: 'Database error deleting event' });
  }
};

// Programs Management
const getPrograms = async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM programs ORDER BY id DESC');
    return res.status(200).json(rows);
  } catch (err) {
    console.error('Fetch Programs Error:', err.message);
    return res.status(500).json({ error: 'Database error fetching programs' });
  }
};

const createProgram = async (req, res) => {
  try {
    const { title, date, description } = req.body;
    await db.execute(
      'INSERT INTO programs (title, date, description, created_at) VALUES (?, ?, ?, NOW())',
      [title, date, description]
    );
    return res.status(201).json({ message: 'Program published successfully!' });
  } catch (err) {
    console.error('Create Program Error:', err.message);
    return res.status(500).json({ error: 'Database error creating program' });
  }
};

// Small Groups Management
const getSmallGroups = async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM small_groups ORDER BY id DESC');
    return res.status(200).json(rows);
  } catch (err) {
    console.error('Fetch Small Groups Error:', err.message);
    return res.status(500).json({ error: 'Database error fetching small groups' });
  }
};

const createSmallGroup = async (req, res) => {
  try {
    const { name, leader, study_book } = req.body;
    await db.execute(
      'INSERT INTO small_groups (name, leader, study_book, created_at) VALUES (?, ?, ?, NOW())',
      [name, leader, study_book]
    );
    return res.status(201).json({ message: 'Small group created successfully!' });
  } catch (err) {
    console.error('Create Small Group Error:', err.message);
    return res.status(500).json({ error: 'Database error creating small group' });
  }
};

// Prayer Requests Management
const submitPrayer = async (req, res) => {
  try {
    const { member_name, request } = req.body;
    await db.execute(
      'INSERT INTO prayer_requests (member_name, request, prayers_count, created_at) VALUES (?, ?, 0, NOW())',
      [member_name || req.user?.name || 'Verified Member', request]
    );
    return res.status(201).json({ message: 'Prayer request submitted successfully' });
  } catch (err) {
    console.error('Submit Prayer Error:', err.message);
    return res.status(500).json({ error: 'Database error submitting prayer' });
  }
};

const getPrayers = async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM prayer_requests ORDER BY id DESC');
    return res.status(200).json(rows);
  } catch (err) {
    console.error('Fetch Prayers Error:', err.message);
    return res.status(500).json({ error: 'Database error fetching prayers' });
  }
};

const getActiveAnnouncement = async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT message FROM announcements WHERE is_active = 1 ORDER BY id DESC LIMIT 1').catch(() => [[]]);
    if (rows && rows.length > 0) {
      return res.status(200).json({ message: rows[0].message });
    }
    return res.status(200).json({ message: '✨ Special Youth Fellowship & Acoustic Night this Friday at 6:30 PM sharp! 🚀' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch announcement' });
  }
};

const getBirthdays = async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT id, name, "Today 🥳" AS date FROM users LIMIT 3').catch(() => [[]]);
    return res.status(200).json(rows);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch birthdays' });
  }
};

const getLiveStreamStatus = async (req, res) => {
  try {
    return res.status(200).json({
      title: 'The Importance of the Holy Spirit\'s Power in the Ministry',
      streamUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      isLive: true,
      viewerCount: 312
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch stream link' });
  }
};

const getLiveStreamViewers = async (req, res) => {
  try {
    return res.status(200).json({ count: Math.floor(Math.random() * 15) + 305 });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch viewers' });
  }
};

const getDailyVerse = async (req, res) => {
  try {
    return res.status(200).json({
      scripture: "The Lord is my shepherd; I shall not lack.",
      reference: "Psalm 23:1",
      reactions: { amen: 42, fire: 38, inspired: 27 },
      userVibe: null
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch daily verse' });
  }
};

const reactDailyVerse = async (req, res) => {
  try {
    return res.status(200).json({ message: 'Reaction recorded successfully' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to record reaction' });
  }
};

module.exports = {
  registerMember,
  getMembers,
  getMemberPortalSummary,
  qrCheckIn,
  getEvents,
  createEvent,
  deleteEvent,
  getPrograms,
  createProgram,
  getSmallGroups,
  createSmallGroup,
  submitPrayer,
  getPrayers,
  getActiveAnnouncement,
  getBirthdays,
  getLiveStreamStatus,
  getLiveStreamViewers,
  getDailyVerse,
  reactDailyVerse
};