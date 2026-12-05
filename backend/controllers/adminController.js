const crypto = require('crypto');
const db = require('../config/db');
const { logAction } = require('../utils/auditLogger');

const getDashboardData = async (req, res) => {
  try {
    // 1. Total Community, Membership Status & Demographic Counts
    const [totalRows] = await db.execute('SELECT COUNT(*) AS total FROM users');
    const totalCommunity = totalRows[0].total;

    const [statusRows] = await db.execute(`
      SELECT
        SUM(CASE WHEN membership_status = 'Active' OR membership_status IS NULL THEN 1 ELSE 0 END) AS activeMembers,
        SUM(CASE WHEN membership_status = 'Inactive' THEN 1 ELSE 0 END) AS inactiveMembers,
        SUM(CASE WHEN membership_status = 'Transferred' THEN 1 ELSE 0 END) AS transferredMembers
      FROM users
    `);

    const [youthRows] = await db.execute("SELECT COUNT(*) AS count FROM users WHERE category LIKE '%Youth%'");
    const [childrenRows] = await db.execute(`
      SELECT COUNT(*) AS count FROM users
      WHERE category LIKE '%Children%'
         OR (dob IS NOT NULL AND TIMESTAMPDIFF(YEAR, dob, CURDATE()) < 18)
    `);
    const [adultRows] = await db.execute("SELECT COUNT(*) AS count FROM users WHERE category LIKE '%Adult%' OR category LIKE '%Local%'");

    const [residentRows] = await db.execute("SELECT COUNT(*) AS count FROM users WHERE category LIKE '%Resident%' OR category NOT LIKE '%Visitor%'");
    const [visitorRows] = await db.execute("SELECT COUNT(*) AS count FROM users WHERE category LIKE '%Visitor%'");

    const [maleRows] = await db.execute("SELECT COUNT(*) AS count FROM users WHERE gender = 'Male'");
    const [femaleRows] = await db.execute("SELECT COUNT(*) AS count FROM users WHERE gender = 'Female'");

    // 2. Souls Won Analytics
    let weeklySouls = 0;
    let monthlySouls = 0;
    let yearlySouls = 0;

    try {
      const [wRows] = await db.execute("SELECT COUNT(*) AS count FROM souls_won WHERE created_at >= NOW() - INTERVAL 1 WEEK");
      weeklySouls = wRows[0].count;

      const [mRows] = await db.execute("SELECT COUNT(*) AS count FROM souls_won WHERE created_at >= NOW() - INTERVAL 1 MONTH");
      monthlySouls = mRows[0].count;

      const [yRows] = await db.execute("SELECT COUNT(*) AS count FROM souls_won WHERE created_at >= NOW() - INTERVAL 1 YEAR");
      yearlySouls = yRows[0].count;
    } catch (e) {
      console.warn('souls_won table query skipped:', e.message);
    }

    // 3. Acquisition & Recent Attendance Rate
    const [recentRows] = await db.execute(
      "SELECT COUNT(*) AS count FROM users WHERE created_at >= NOW() - INTERVAL 30 DAY"
    );
    const monthlySignups = recentRows[0].count;
    const weeklyAcquisitionAvg = Math.round((monthlySignups / 4) * 10) / 10;

    let recentAttendanceRate = 0;
    let absenteeAlertCount = 0;

    try {
      const [latestSession] = await db.execute(
        'SELECT id FROM attendance_sessions ORDER BY starts_at DESC LIMIT 1'
      );
      const activeDenominator = Math.max(Number(statusRows[0].activeMembers || 0), 1);

      if (latestSession.length > 0) {
        const [attCount] = await db.execute(
          'SELECT COUNT(DISTINCT user_id) AS presentCount FROM attendance_records WHERE session_id = ?',
          [latestSession[0].id]
        );
        recentAttendanceRate = Math.min(100, Math.round((attCount[0].presentCount / activeDenominator) * 100));
      }

      // Members who missed the last 3 consecutive services
      const [last3Sessions] = await db.execute(
        'SELECT id FROM attendance_sessions ORDER BY starts_at DESC LIMIT 3'
      );
      if (last3Sessions.length === 3) {
        const sessionIds = last3Sessions.map(s => s.id);
        const [absentees] = await db.execute(
          `SELECT COUNT(*) AS alertCount
           FROM users u
           WHERE (u.membership_status = 'Active' OR u.membership_status IS NULL)
             AND u.clearance = 'Member'
             AND NOT EXISTS (
               SELECT 1 FROM attendance_records ar
               WHERE ar.user_id = u.id AND ar.session_id IN (?, ?, ?)
             )`,
          sessionIds
        );
        absenteeAlertCount = absentees[0].alertCount;
      }
    } catch (e) {
      console.warn('Attendance stats skipped:', e.message);
    }

    res.status(200).json({
      totalCommunity,
      youthCount: youthRows[0].count,
      childrenCount: childrenRows[0].count,
      adultCount: adultRows[0].count,
      maleCount: maleRows[0].count,
      femaleCount: femaleRows[0].count,
      activeMembers: Number(statusRows[0].activeMembers || 0),
      inactiveMembers: Number(statusRows[0].inactiveMembers || 0),
      transferredMembers: Number(statusRows[0].transferredMembers || 0),
      recentAttendanceRate,
      absenteeAlertCount,
      metrics: {
        totalMembers: totalCommunity,
        residentMembers: residentRows[0].count || 0,
        visitors: visitorRows[0].count || 0,
        soulsWonWeek: weeklySouls,
        soulsWonMonth: monthlySouls,
        soulsWonYear: yearlySouls,
      },
      weeklyAcquisitionAvg: weeklyAcquisitionAvg || 1,
      peakWeeklyAcquisition: Math.max(Math.round(weeklyAcquisitionAvg * 2), 2)
    });
  } catch (err) {
    console.error('Dashboard Data Error:', err.message);
    res.status(500).json({ error: 'Database error fetching dashboard stats' });
  }
};

// Generate timed QR session (30 mins to 4 hours)
const createAttendanceSession = async (req, res) => {
  try {
    const { title, service_type, department_id, durationMinutes = 120 } = req.body;
    const minutes = Math.min(Math.max(Number(durationMinutes) || 120, 30), 240);

    const qrToken = crypto.randomBytes(24).toString('hex');
    const sessionCode = `QRC-${crypto.randomInt(100000, 999999)}`;

    const [result] = await db.execute(
      `INSERT INTO attendance_sessions
        (title, service_type, department_id, qr_token, session_code, starts_at, expires_at, is_active, created_by)
       VALUES (?, ?, ?, ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? MINUTE), 1, ?)`,
      [
        title || `${service_type || 'Service'} Check-In`,
        service_type || 'Sunday Service',
        department_id || null,
        qrToken,
        sessionCode,
        minutes,
        req.user.id
      ]
    );

    await logAction(req.user.id, 'CREATED_QR_SESSION', `Created attendance session ${sessionCode} (${minutes}m)`, req);

    res.status(201).json({
      id: result.insertId,
      title: title || `${service_type || 'Service'} Check-In`,
      service_type: service_type || 'Sunday Service',
      qr_token: qrToken,
      session_code: sessionCode,
      expiresInMinutes: minutes
    });
  } catch (err) {
    console.error('Error creating attendance session:', err);
    res.status(500).json({ error: 'Failed to generate QR attendance session' });
  }
};

// Visitors & Follow-Up Pipeline
const getVisitors = async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT v.*, d.name AS department_name
      FROM visitors v
      LEFT JOIN departments d ON v.assigned_department_id = d.id
      ORDER BY v.last_visit_date DESC, v.id DESC
    `);
    res.status(200).json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load visitors' });
  }
};

const logVisitor = async (req, res) => {
  try {
    const { full_name, phone, email, address, assigned_department_id, notes } = req.body;
    if (!full_name) return res.status(400).json({ error: 'Visitor full name is required' });

    const [existing] = await db.execute(
      'SELECT * FROM visitors WHERE full_name = ? AND (? IS NULL OR phone = ?) LIMIT 1',
      [full_name, phone || null, phone || null]
    );

    if (existing.length > 0) {
      const visitor = existing[0];
      const nextCount = visitor.visit_count + 1;
      const conversionReady = nextCount >= 5 ? 1 : 0;

      await db.execute(
        `UPDATE visitors
         SET visit_count = ?, last_visit_date = CURDATE(), conversion_ready = ?, notes = COALESCE(?, notes)
         WHERE id = ?`,
        [nextCount, conversionReady, notes || null, visitor.id]
      );

      return res.status(200).json({
        message: conversionReady
          ? 'Returning visitor logged — flagged as ready for member conversion (5+ visits)!'
          : `Returning visitor logged (Visit #${nextCount}).`,
        visitorId: visitor.id,
        visit_count: nextCount,
        conversion_ready: Boolean(conversionReady)
      });
    }

    const [result] = await db.execute(
      `INSERT INTO visitors
        (full_name, phone, email, address, assigned_department_id, visit_count, first_visit_date, last_visit_date, welcome_sms_sent, notes)
       VALUES (?, ?, ?, ?, ?, 1, CURDATE(), CURDATE(), ?, ?)`,
      [
        full_name,
        phone || null,
        email || null,
        address || null,
        assigned_department_id || null,
        phone ? 1 : 0,
        notes || null
      ]
    );

    if (phone) {
      await db.execute(
        `INSERT INTO sms_logs (recipient_phone, sms_category, message_body, delivery_status, sent_by)
         VALUES (?, 'Welcome Visitor', ?, 'Sent', ?)`,
        [phone, `Welcome to church, ${full_name}! We're glad you worshipped with us today.`, req.user.id]
      );
    }

    await logAction(req.user.id, 'LOGGED_VISITOR', `Logged first-time visitor: ${full_name}`, req);

    res.status(201).json({
      message: 'First-time visitor logged and welcome SMS queued.',
      visitorId: result.insertId
    });
  } catch (err) {
    console.error('Error logging visitor:', err);
    res.status(500).json({ error: 'Failed to log visitor' });
  }
};

// Assets & Inventory
const getAssets = async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT a.*, d.name AS department_name
      FROM assets a
      LEFT JOIN departments d ON a.department_id = d.id
      ORDER BY a.created_at DESC
    `);
    res.status(200).json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch assets' });
  }
};

const createAsset = async (req, res) => {
  try {
    const {
      asset_code,
      name,
      category = 'Equipment',
      department_id = null,
      purchase_date = null,
      purchase_cost = null,
      quantity = 1,
      reorder_level = 2,
      condition_status = 'Good',
      location = null
    } = req.body;

    if (!asset_code || !name) {
      return res.status(400).json({ error: 'Asset code and name are required' });
    }

    const qrToken = `AST-${crypto.randomBytes(12).toString('hex')}`;

    const [result] = await db.execute(
      `INSERT INTO assets
        (asset_code, asset_qr_token, name, category, department_id, purchase_date, purchase_cost, quantity, reorder_level, condition_status, location)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        asset_code,
        qrToken,
        name,
        category,
        department_id,
        purchase_date,
        purchase_cost,
        Number(quantity) || 1,
        Number(reorder_level) || 2,
        condition_status,
        location
      ]
    );

    await logAction(req.user.id, 'CREATED_ASSET', `Added asset ${asset_code} (${name})`, req);

    res.status(201).json({ id: result.insertId, asset_code, asset_qr_token: qrToken, name });
  } catch (err) {
    console.error('Error creating asset:', err);
    res.status(500).json({ error: 'Failed to create asset' });
  }
};

module.exports = {
  getDashboardData,
  createAttendanceSession,
  getVisitors,
  logVisitor,
  getAssets,
  createAsset
};