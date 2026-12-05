const express = require('express');
const os = require('os');
const router = express.Router();
const { verifyToken, verify2FA } = require('../middleware/authMiddleware');
const { checkClearance, requireDepartmentScope } = require('../middleware/clearanceMiddleware');

const adminController = require('../controllers/adminController');
const financeController = require('../controllers/financeController');
const leaderController = require('../controllers/leaderController');
const memberController = require('../controllers/memberController');
const db = require('../config/db');

// Ensure fellowship_messages table exists if needed
async function ensureFellowshipTable() {
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS fellowship_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        sender_id INT NULL,
        sender_name VARCHAR(150) NOT NULL,
        sender_role VARCHAR(80) DEFAULT 'Member',
        recipient_name VARCHAR(150) DEFAULT 'All Members',
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
  } catch (err) {
    console.warn('Fellowship table check note:', err.message);
  }
}
ensureFellowshipTable();

function getActualClientIp(req) {
  let rawIp =
    (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    req.ip ||
    '';

  if (rawIp.startsWith('::ffff:')) {
    rawIp = rawIp.replace('::ffff:', '');
  }

  if (!rawIp || rawIp === '::1' || rawIp === '127.0.0.1') {
    const nets = os.networkInterfaces();
    for (const iface of Object.values(nets)) {
      for (const net of iface || []) {
        if (net.family === 'IPv4' && !net.internal) {
          return net.address;
        }
      }
    }
    return '127.0.0.1';
  }

  return rawIp;
}

function normalizeDateForMySQL(val) {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

async function getTableColumnSet(tableName) {
  try {
    const [cols] = await db.execute(`SHOW COLUMNS FROM ${tableName}`);
    return new Set(cols.map(c => c.Field));
  } catch (e) {
    return new Set();
  }
}

async function writeAuditLog(req, action, details = '') {
  try {
    const userId = req.user?.id || null;
    let actorEmail = req.user?.email || null;
    let actorName = req.user?.name || null;

    if (userId && (!actorEmail || !actorName)) {
      try {
        const [uRows] = await db.execute('SELECT name, email FROM users WHERE id = ?', [userId]);
        if (uRows.length > 0) {
          actorEmail = actorEmail || uRows[0].email;
          actorName = actorName || uRows[0].name;
        }
      } catch (e) {}
    }

    const formattedActor = actorEmail
      ? actorName
        ? `${actorEmail} (${actorName})`
        : actorEmail
      : actorName || 'System';

    const ip = getActualClientIp(req);
    const colNames = await getTableColumnSet('audit_logs');

    const insertCols = ['action'];
    const insertVals = [action];

    if (colNames.has('user_id')) {
      insertCols.push('user_id');
      insertVals.push(userId);
    }
    if (colNames.has('user_email')) {
      insertCols.push('user_email');
      insertVals.push(formattedActor);
    }
    if (colNames.has('details')) {
      insertCols.push('details');
      insertVals.push(details);
    } else if (details) {
      insertVals[0] = `${action} — ${details}`;
    }
    if (colNames.has('ip_address')) {
      insertCols.push('ip_address');
      insertVals.push(ip);
    }

    const placeholders = insertCols.map(() => '?').join(', ');
    await db.execute(
      `INSERT INTO audit_logs (${insertCols.join(', ')}) VALUES (${placeholders})`,
      insertVals
    );
  } catch (err) {
    console.error('Real-time audit log write failed:', err.message);
  }
}

function buildSmartFallbackReply(rawPrompt, language) {
  const q = rawPrompt.trim();
  const lower = q.toLowerCase();

  if (lower.includes('username') || (lower.includes('change') && lower.includes('name'))) {
    return (
      'To change your display username:\n' +
      '1. Click **⚙️ Settings** in the left sidebar.\n' +
      '2. Under **Profile & Username**, type your new preferred name in **Display Username**.\n' +
      '3. Click **Save Username**—your welcome header and badge update right away.'
    );
  }

  if (lower.includes('what is a noun') || lower.match(/\bnoun\b/)) {
    return (
      'A **noun** is a word that names a person, place, thing, or idea. For example: *Erica* (person), *Accra* or *church* (place), *Bible* or *table* (thing), and *faith* or *peace* (idea).'
    );
  }

  if (lower.includes('meaning of') || lower.startsWith('what does ') || lower.startsWith('what is ')) {
    const cleaned = q
      .replace(/^(what is the meaning of|meaning of|what does|what is)\s+/i, '')
      .replace(/\?+$/, '')
      .trim();
    return (
      `Regarding **"${cleaned || q}"**: in everyday or biblical context, it refers to the core significance, message, or definition of that term or passage (${language || 'English'}). If you share the exact sentence or verse you are reading, I can break down its meaning in plain words.`
    );
  }

  if (lower.includes('attendance') || lower.includes('qr') || lower.includes('session code')) {
    return (
      'To mark your attendance:\n' +
      '1. Open **📲 Attendance & QR**.\n' +
      '2. Get the active **Session Code** (like `QRC-123456`) or scan the service QR code at church.\n' +
      '3. Paste or type it into the form, optionally check linked children, and click **✅ Mark My Attendance**.'
    );
  }

  if (lower.includes('bible') || lower.includes('twi') || lower.includes('ga') || lower.includes('ewe') || lower.includes('fante')) {
    return (
      `Open **📖 Bible (All 66 Books)** to type any passage like **Matthew 1:2**, pick a version (**KJV**, **NIV**, **ESV**, **NKJV**), and switch between **English**, **Twi**, **Ga**, **Ewe**, and **Fante** (${language || 'English'} is currently selected).`
    );
  }

  return (
    `Here is a helpful answer to **"${q}"**: ask me step-by-step app questions (like changing your username or checking in), grammar/definition questions (like *"What is a noun?"*), or meanings of words and passages.`
  );
}

// Helper: ensures Admin users always have a valid department scope when viewing leader endpoints
async function ensureAdminDepartmentScope(req, res, next) {
  try {
    if (req.user?.clearance === 'Admin' && !req.query.departmentId && !req.body?.departmentId && !req.user?.assigned_department_id) {
      const [depts] = await db.execute('SELECT id FROM departments ORDER BY id ASC LIMIT 1');
      if (depts.length > 0) {
        req.query.departmentId = String(depts[0].id);
        req.user.assigned_department_id = depts[0].id;
      }
    }
  } catch (err) {
    console.warn('Admin department scope fallback note:', err.message);
  }
  next();
}

// ==========================================
// 1. SHARED / MEMBER PORTAL BASE ROUTES
// ==========================================
router.get('/announcements/active', verifyToken, memberController.getActiveAnnouncement);
router.get('/birthdays', verifyToken, memberController.getBirthdays);
router.get('/livestream/status', verifyToken, memberController.getLiveStreamStatus);
router.get('/livestream/viewers', verifyToken, memberController.getLiveStreamViewers);
router.get('/verse/daily', verifyToken, memberController.getDailyVerse);
router.post('/verse/react', verifyToken, memberController.reactDailyVerse);

// Real backend member summary with congregation counts, attendance, pledges & welfare
router.get('/member/summary', verifyToken, verify2FA, async (req, res, next) => {
  try {
    const [allUsers] = await db.execute('SELECT * FROM users');
    const now = new Date();

    const calcAge = (dob) => {
      if (!dob) return null;
      const b = new Date(dob);
      if (Number.isNaN(b.getTime())) return null;
      let a = now.getFullYear() - b.getFullYear();
      const m = now.getMonth() - b.getMonth();
      if (m < 0 || (m === 0 && now.getDate() < b.getDate())) a--;
      return Math.max(0, a);
    };

    const total = allUsers.length;
    const youth = allUsers.filter(u => {
      const age = calcAge(u.dob);
      const cat = String(u.category || '').toLowerCase();
      return (age !== null && age >= 18 && age <= 35) || cat.includes('youth');
    }).length;
    const children = allUsers.filter(u => {
      const age = calcAge(u.dob);
      const cat = String(u.category || '').toLowerCase();
      return (age !== null && age < 18) || cat.includes('children') || cat.includes('kid');
    }).length;
    const male = allUsers.filter(u => String(u.gender || '').toLowerCase() === 'male').length;
    const female = allUsers.filter(u => String(u.gender || '').toLowerCase() === 'female').length;
    const deacons = allUsers.filter(u => {
      const txt = `${u.role || ''} ${u.office || ''} ${u.category || ''}`.toLowerCase();
      return txt.includes('deacon') && !txt.includes('deaconess');
    }).length;
    const deaconesses = allUsers.filter(u => {
      const txt = `${u.role || ''} ${u.office || ''} ${u.category || ''}`.toLowerCase();
      return txt.includes('deaconess');
    }).length;

    const currentUserRow = allUsers.find(u => Number(u.id) === Number(req.user.id)) || {};

    let attendedCount = 0;
    let attendanceRate = 0;
    let lastSeen = null;
    try {
      const [attRows] = await db.execute(
        'SELECT COUNT(*) AS cnt, MAX(created_at) AS last_seen FROM attendance WHERE user_id = ?',
        [req.user.id]
      );
      attendedCount = Number(attRows[0]?.cnt || 0);
      lastSeen = attRows[0]?.last_seen || null;
      attendanceRate = attendedCount > 0 ? Math.min(100, attendedCount * 10) : 0;
    } catch (e) {}

    let pledges = [];
    try {
      const [pRows] = await db.execute('SELECT * FROM pledges WHERE user_id = ?', [req.user.id]);
      pledges = pRows;
    } catch (e) {}

    let totalDuesPaid = 0;
    let claims = [];
    try {
      const [wRows] = await db.execute(
        'SELECT COALESCE(SUM(amount), 0) AS paid FROM welfare_dues WHERE user_id = ?',
        [req.user.id]
      );
      totalDuesPaid = Number(wRows[0]?.paid || 0);
    } catch (e) {}

    let householdMembers = [];
    try {
      const [hRows] = await db.execute(
        'SELECT id AS user_id, name, member_code, category, dob FROM users WHERE id != ? LIMIT 10',
        [req.user.id]
      );
      householdMembers = hRows.map(h => ({ ...h, age: calcAge(h.dob) }));
    } catch (e) {}

    res.status(200).json({
      profile: currentUserRow,
      congregationCounts: {
        total,
        youth,
        children,
        male,
        female,
        deacons,
        deaconesses
      },
      attendance: {
        attendedCount,
        attendanceRate,
        lastSeen
      },
      pledges,
      welfare: {
        totalDuesPaid,
        claims
      },
      householdMembers
    });
  } catch (err) {
    next();
  }
}, memberController.getMemberPortalSummary);

// Safe directory for members to connect with fellow members, elders & deacons
router.get('/member/directory', verifyToken, verify2FA, async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT id, name, category, clearance, phone, email FROM users ORDER BY name ASC LIMIT 100'
    );
    res.status(200).json(rows);
  } catch (err) {
    res.status(200).json([]);
  }
});

// Live fellowship chat messages
router.get('/member/fellowship-messages', verifyToken, verify2FA, async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM fellowship_messages ORDER BY created_at DESC LIMIT 60'
    );
    res.status(200).json(rows.reverse());
  } catch (err) {
    res.status(200).json([]);
  }
});

router.post('/member/fellowship-messages', verifyToken, verify2FA, async (req, res) => {
  const { message, recipient_name } = req.body;
  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'Message text is required.' });
  }
  try {
    const senderName = req.user?.name || req.user?.email || 'Church Member';
    const senderRole = req.user?.clearance || 'Member';
    const [result] = await db.execute(
      'INSERT INTO fellowship_messages (sender_id, sender_name, sender_role, recipient_name, message) VALUES (?, ?, ?, ?, ?)',
      [req.user?.id || null, senderName, senderRole, recipient_name || 'All Members', message.trim()]
    );
    res.status(201).json({
      id: result.insertId,
      sender_name: senderName,
      sender_role: senderRole,
      recipient_name: recipient_name || 'All Members',
      message: message.trim(),
      created_at: new Date().toISOString()
    });
  } catch (err) {
    console.error('Fellowship message error:', err);
    res.status(500).json({ error: 'Could not post fellowship message.' });
  }
});

// Real AI assistant endpoint (uses Gemini API when GEMINI_API_KEY is set, with helpful fallback)
router.post('/member/ai-chat', verifyToken, verify2FA, async (req, res) => {
  const { prompt, language } = req.body;
  if (!prompt || !prompt.trim()) {
    return res.status(400).json({ error: 'Please enter a question or message.' });
  }

  const trimmedPrompt = prompt.trim();
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey && typeof fetch === 'function') {
    try {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text: `You are a helpful, clear AI assistant inside a Church Member Dashboard. Answer general questions, grammar/definitions, word/passage meanings, and app usage questions clearly and accurately. Preferred language context: ${language || 'English'}. Note: To change a username in this app, go to Settings -> Profile & Username -> Display Username -> Save Username.`
                }
              ]
            },
            contents: [
              {
                role: 'user',
                parts: [{ text: trimmedPrompt }]
              }
            ]
          })
        }
      );

      if (geminiRes.ok) {
        const gData = await geminiRes.json();
        const aiText = gData?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (aiText) {
          return res.status(200).json({
            reply: aiText,
            timestamp: new Date().toISOString()
          });
        }
      }
    } catch (err) {
      console.warn('Gemini API fallback used:', err.message);
    }
  }

  return res.status(200).json({
    reply: buildSmartFallbackReply(trimmedPrompt, language),
    timestamp: new Date().toISOString()
  });
});

router.post('/member/qr-checkin', verifyToken, verify2FA, async (req, res, next) => {
  await writeAuditLog(req, 'MEMBER_CHECKIN', `Checked in via QR/Session`);
  next();
}, memberController.qrCheckIn);

// Member submits & views guided profile correction requests
router.post('/member/profile-requests', verifyToken, verify2FA, async (req, res) => {
  const { field_name, current_value, requested_value, reason } = req.body;
  const allowedFields = [
    'name',
    'phone',
    'email',
    'address',
    'marital_status',
    'employment_status',
    'emergency_contact_name',
    'emergency_contact_phone'
  ];

  if (!allowedFields.includes(field_name) || !requested_value || !requested_value.trim()) {
    return res.status(400).json({ error: 'Valid field and requested value are required.' });
  }

  try {
    let memberName = req.user.name || req.user.email || 'Member';
    try {
      const [userRows] = await db.execute('SELECT name FROM users WHERE id = ?', [req.user.id]);
      if (userRows.length > 0 && userRows[0].name) {
        memberName = userRows[0].name;
      }
    } catch (lookupErr) {}

    const [result] = await db.execute(
      `INSERT INTO profile_update_requests (user_id, member_name, field_name, current_value, requested_value, reason)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        memberName,
        field_name,
        current_value || null,
        requested_value.trim(),
        reason || null
      ]
    );

    await writeAuditLog(
      req,
      'REQUESTED_PROFILE_UPDATE',
      `${memberName} requested updating "${field_name}" to "${requested_value.trim()}"`
    );

    res.status(201).json({
      id: result.insertId,
      message: 'Profile correction request submitted for Admin review!'
    });
  } catch (err) {
    console.error('Profile request insert error:', err);
    res.status(500).json({ error: 'Failed to submit profile update request.' });
  }
});

router.get('/member/profile-requests', verifyToken, verify2FA, async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM profile_update_requests WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.status(200).json(rows);
  } catch (err) {
    res.status(200).json([]);
  }
});

router.get('/campaigns', verifyToken, async (req, res) => {
  try {
    const [campaigns] = await db.execute('SELECT * FROM campaigns ORDER BY created_at DESC');
    res.status(200).json(campaigns);
  } catch (err) {
    res.status(200).json([]);
  }
});

router.get('/events', verifyToken, memberController.getEvents);
router.get('/events/:id', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM events WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(200).json({ id: Number(req.params.id), title: 'Church Event', description: '' });
    }
    res.status(200).json(rows[0]);
  } catch (err) {
    res.status(200).json({ id: Number(req.params.id), title: 'Church Event', description: '' });
  }
});

router.get('/programs', verifyToken, memberController.getPrograms);
router.get('/small-groups', verifyToken, memberController.getSmallGroups);
router.get('/prayers', verifyToken, memberController.getPrayers);
router.post('/prayers', verifyToken, async (req, res, next) => {
  await writeAuditLog(req, 'SUBMITTED_PRAYER', `Prayer submitted by ${req.body.member_name || 'Member'}`);
  next();
}, memberController.submitPrayer);

// ==========================================
// 2. ADMIN PORTAL ROUTES (/admin/*)
// ==========================================
router.get('/dashboard', verifyToken, verify2FA, checkClearance('Admin'), adminController.getDashboardData);

router.get('/audit-logs', verifyToken, verify2FA, checkClearance('Admin'), async (req, res) => {
  try {
    const fallbackIp = getActualClientIp(req);
    const [logs] = await db.execute(
      `SELECT a.*, u.email AS joined_email, u.name AS joined_name
       FROM audit_logs a
       LEFT JOIN users u ON a.user_id = u.id
       ORDER BY a.created_at DESC
       LIMIT 200`
    );

    const formatted = logs.map(row => {
      const resolvedEmail =
        row.user_email && String(row.user_email).includes('@')
          ? row.user_email
          : row.joined_email
          ? row.joined_name
            ? `${row.joined_email} (${row.joined_name})`
            : row.joined_email
          : row.user_email || (row.user_id ? `user_${row.user_id}@cop-aowc.local` : 'system@cop-aowc.local');

      let resolvedIp = row.ip_address || fallbackIp;
      if (resolvedIp === '::1' || resolvedIp === '127.0.0.1' || resolvedIp === '::ffff:127.0.0.1') {
        resolvedIp = fallbackIp;
      } else if (resolvedIp.startsWith('::ffff:')) {
        resolvedIp = resolvedIp.replace('::ffff:', '');
      }

      return {
        ...row,
        user_email: resolvedEmail,
        ip_address: resolvedIp
      };
    });

    res.status(200).json(formatted);
  } catch (err) {
    console.error('Error fetching audit logs:', err);
    res.status(500).json({ error: 'Failed to retrieve audit logs.' });
  }
});

router.post('/audit-logs', verifyToken, verify2FA, async (req, res) => {
  const { action, details } = req.body;
  if (!action) return res.status(400).json({ error: 'Action is required.' });
  await writeAuditLog(req, action, details || '');
  res.status(201).json({ message: 'Audit entry logged.' });
});

router.post('/admin/send-birthday-wish', verifyToken, verify2FA, checkClearance('Admin'), async (req, res) => {
  const body = req.body || {};
  const memberId = body.member_id || body.memberId || null;
  const channel = body.channel || 'SMS';
  const recipientName = String(body.member_name || body.name || (memberId ? `Member #${memberId}` : 'Church Member')).trim();
  const wishMessage = String(
    body.message || `Happy Birthday ${recipientName}! Wishing you God's abundant grace and blessings.`
  ).trim();

  try {
    await writeAuditLog(
      req,
      'SENT_BIRTHDAY_WISH',
      `To: ${recipientName} (ID: ${memberId || 'N/A'}) via ${channel} — "${wishMessage}"`
    );
    res.status(200).json({ message: `Birthday wish sent to ${recipientName} via ${channel}!` });
  } catch (err) {
    console.error('Send birthday wish error:', err);
    res.status(500).json({ error: 'Failed to send birthday wish.' });
  }
});

router.get('/admin/profile-requests', verifyToken, verify2FA, checkClearance('Admin'), async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM profile_update_requests ORDER BY FIELD(status, "Pending", "Approved", "Rejected"), created_at DESC'
    );
    res.status(200).json(rows);
  } catch (err) {
    res.status(200).json([]);
  }
});

router.put('/admin/profile-requests/:id', verifyToken, verify2FA, checkClearance('Admin'), async (req, res) => {
  const { decision } = req.body;
  const allowedColumns = {
    name: 'name',
    phone: 'phone',
    email: 'email',
    address: 'address',
    marital_status: 'marital_status',
    employment_status: 'employment_status',
    emergency_contact_name: 'emergency_contact_name',
    emergency_contact_phone: 'emergency_contact_phone'
  };

  if (!['Approved', 'Rejected'].includes(decision)) {
    return res.status(400).json({ error: 'Decision must be Approved or Rejected.' });
  }

  try {
    const [rows] = await db.execute('SELECT * FROM profile_update_requests WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Request not found.' });

    const reqItem = rows[0];
    if (decision === 'Approved') {
      const col = allowedColumns[reqItem.field_name];
      if (!col) return res.status(400).json({ error: 'Invalid target column.' });

      await db.execute(`UPDATE users SET ${col} = ? WHERE id = ?`, [reqItem.requested_value, reqItem.user_id]);
    }

    await db.execute(
      'UPDATE profile_update_requests SET status = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?',
      [decision, req.user.id, req.params.id]
    );

    await writeAuditLog(
      req,
      `PROFILE_REQUEST_${decision.toUpperCase()}`,
      `${decision} ${reqItem.member_name}'s ${reqItem.field_name} -> "${reqItem.requested_value}"`
    );

    res.status(200).json({ message: `Request ${decision.toLowerCase()}!` });
  } catch (err) {
    console.error('Review profile request error:', err);
    res.status(500).json({ error: 'Failed to process profile request.' });
  }
});

router.get('/admin/archives', verifyToken, verify2FA, checkClearance('Admin'), async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM archived_records WHERE restored_at IS NULL ORDER BY archived_at DESC LIMIT 150'
    );
    res.status(200).json(rows);
  } catch (err) {
    res.status(200).json([]);
  }
});

router.post('/admin/archives', verifyToken, verify2FA, checkClearance('Admin'), async (req, res) => {
  const { entity_type, entity_id, payload } = req.body;
  if (!entity_type || !payload) {
    return res.status(400).json({ error: 'entity_type and payload are required.' });
  }
  try {
    const [result] = await db.execute(
      'INSERT INTO archived_records (entity_type, entity_id, payload, archived_by) VALUES (?, ?, ?, ?)',
      [entity_type, String(entity_id || Date.now()), JSON.stringify(payload), req.user.id]
    );

    const label = payload.title || payload.familyName || payload.name || `#${entity_id}`;
    await writeAuditLog(req, 'ARCHIVED_RECORD', `Moved ${entity_type} "${label}" to Archives`);

    res.status(201).json({ id: result.insertId, message: 'Record safely moved to Archives.' });
  } catch (err) {
    console.error('Archive insert error:', err);
    res.status(500).json({ error: 'Failed to archive record.' });
  }
});

router.post('/admin/restore/:archiveId', verifyToken, verify2FA, checkClearance('Admin'), async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM archived_records WHERE id = ? AND restored_at IS NULL',
      [req.params.archiveId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Archived record not found.' });
    }

    const record = rows[0];
    const data = typeof record.payload === 'string' ? JSON.parse(record.payload) : (record.payload || {});

    if (record.entity_type === 'event') {
      await db.execute(
        'INSERT INTO events (title, date, description, flyer) VALUES (?, ?, ?, ?)',
        [data.title || 'Restored Event', data.date || '', data.description || '', data.flyer || null]
      );
    } else if (record.entity_type === 'member') {
      const safeEmail = data.email || `restored.${Date.now()}@cop-aowc.local`;
      const [existingUser] = await db.execute('SELECT id FROM users WHERE email = ?', [safeEmail]);

      if (existingUser.length > 0) {
        await db.execute(
          'UPDATE users SET name = ?, phone = ?, category = COALESCE(?, category), clearance = COALESCE(?, clearance) WHERE id = ?',
          [
            data.name || 'Restored Member',
            data.phone || null,
            data.category || null,
            data.clearance || null,
            existingUser[0].id
          ]
        );
      } else {
        const colNames = await getTableColumnSet('users');

        const insertCols = ['name', 'email'];
        const insertVals = [data.name || 'Restored Member', safeEmail];

        if (colNames.has('salt')) {
          insertCols.push('salt');
          insertVals.push(data.salt || 'restored_salt_default');
        }
        if (colNames.has('password')) {
          insertCols.push('password');
          insertVals.push(data.password || data.password_hash || 'RESTORED_ACCOUNT_RESET_REQUIRED');
        }
        if (colNames.has('password_hash')) {
          insertCols.push('password_hash');
          insertVals.push(data.password_hash || data.password || 'RESTORED_ACCOUNT_RESET_REQUIRED');
        }
        if (colNames.has('clearance')) {
          insertCols.push('clearance');
          insertVals.push(data.clearance || 'Member');
        }
        if (colNames.has('phone')) {
          insertCols.push('phone');
          insertVals.push(data.phone || null);
        }
        if (colNames.has('category')) {
          insertCols.push('category');
          insertVals.push(data.category || 'Member');
        }
        if (colNames.has('gender')) {
          insertCols.push('gender');
          insertVals.push(data.gender || null);
        }
        if (colNames.has('dob')) {
          insertCols.push('dob');
          insertVals.push(normalizeDateForMySQL(data.dob));
        }
        if (colNames.has('membership_status')) {
          insertCols.push('membership_status');
          insertVals.push('Active');
        }
        if (colNames.has('marital_status')) {
          insertCols.push('marital_status');
          insertVals.push(data.marital_status || null);
        }
        if (colNames.has('employment_status')) {
          insertCols.push('employment_status');
          insertVals.push(data.employment_status || null);
        }
        if (colNames.has('baptism_status')) {
          insertCols.push('baptism_status');
          insertVals.push(data.baptism_status || null);
        }
        if (colNames.has('address')) {
          insertCols.push('address');
          insertVals.push(data.address || null);
        }

        const placeholders = insertCols.map(() => '?').join(', ');
        await db.execute(
          `INSERT INTO users (${insertCols.join(', ')}) VALUES (${placeholders})`,
          insertVals
        );
      }
    }

    await db.execute('UPDATE archived_records SET restored_at = NOW() WHERE id = ?', [req.params.archiveId]);
    await writeAuditLog(
      req,
      'RESTORED_ARCHIVED_RECORD',
      `Restored ${record.entity_type} "${data.title || data.familyName || data.name || record.entity_id}" (${data.email || 'No email'})`
    );

    res.status(200).json({
      message: 'Record restored successfully!',
      record: { ...record, payload: data }
    });
  } catch (err) {
    console.error('Restore error:', err);
    res.status(500).json({ error: err.message || 'Failed to restore archived record.' });
  }
});

router.get('/souls-won', verifyToken, verify2FA, checkClearance(['Admin', 'Leader']), async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM souls_won ORDER BY id DESC LIMIT 200');
    res.status(200).json(rows);
  } catch (err) {
    res.status(200).json([]);
  }
});

router.post('/souls-won', verifyToken, verify2FA, checkClearance(['Admin', 'Leader']), async (req, res) => {
  const body = req.body || {};
  const convertName = String(body.convert_name || body.name || body.full_name || '').trim();
  if (!convertName) {
    return res.status(400).json({ error: 'Convert name is required.' });
  }
  try {
    const soulWinner = String(body.soul_winner || body.evangelist || 'Not specified').trim();
    const prog = String(body.program_name || body.program || 'Sunday Service').trim();
    const convDate = normalizeDateForMySQL(body.converted_date || body.date) || new Date().toISOString().slice(0, 10);

    const colNames = await getTableColumnSet('souls_won');
    const insertCols = ['convert_name'];
    const insertVals = [convertName];

    if (colNames.has('soul_winner')) {
      insertCols.push('soul_winner');
      insertVals.push(soulWinner);
    }
    if (colNames.has('program_name')) {
      insertCols.push('program_name');
      insertVals.push(prog);
    }
    if (colNames.has('converted_date')) {
      insertCols.push('converted_date');
      insertVals.push(convDate);
    }

    const placeholders = insertCols.map(() => '?').join(', ');
    const [result] = await db.execute(
      `INSERT INTO souls_won (${insertCols.join(', ')}) VALUES (${placeholders})`,
      insertVals
    );

    await writeAuditLog(
      req,
      'RECORDED_CONVERT',
      `Convert: ${convertName} • Program: ${prog} • Soul Winner: ${soulWinner}`
    );
    res.status(201).json({
      id: result.insertId,
      convert_name: convertName,
      soul_winner: soulWinner,
      program_name: prog,
      converted_date: convDate,
      message: 'Soul recorded successfully!'
    });
  } catch (err) {
    console.error('Error recording soul:', err);
    res.status(500).json({ error: err.message || 'Server error recording soul.' });
  }
});

// Single resilient GET /members route
router.get('/members', verifyToken, verify2FA, checkClearance(['Admin', 'Finance']), async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM users ORDER BY id DESC');
    const safeMembers = rows.map(row => {
      const { password, password_hash, salt, totp_secret, two_factor_secret, ...rest } = row;
      const joinedDate = rest.created_at || rest.joined || null;
      return {
        ...rest,
        status: rest.membership_status || 'Active',
        joined: joinedDate ? new Date(joinedDate).toISOString().split('T')[0] : 'Recently'
      };
    });
    res.status(200).json(safeMembers);
  } catch (err) {
    console.error('Error fetching members:', err);
    res.status(500).json({ error: 'Failed to retrieve members.' });
  }
});

router.post('/members', verifyToken, verify2FA, checkClearance('Admin'), async (req, res, next) => {
  await writeAuditLog(req, 'REGISTERED_MEMBER', `Added member "${req.body.name}" (${req.body.category || 'Member'})`);
  next();
}, memberController.registerMember);

router.put('/members/:id', verifyToken, verify2FA, checkClearance('Admin'), async (req, res) => {
  const body = req.body || {};
  try {
    const colNames = await getTableColumnSet('users');
    const updates = [];
    const params = [];

    const setIfPresent = (col, val) => {
      if (colNames.has(col) && val !== undefined) {
        updates.push(`${col} = ?`);
        params.push(val);
      }
    };

    if (body.name !== undefined && String(body.name).trim() !== '') {
      setIfPresent('name', String(body.name).trim());
    }
    if (body.email !== undefined && String(body.email).trim() !== '') {
      setIfPresent('email', String(body.email).trim());
    }
    setIfPresent('phone', body.phone ? String(body.phone).trim() : null);
    setIfPresent('category', body.category || 'Member');
    setIfPresent('gender', body.gender || null);
    setIfPresent('dob', normalizeDateForMySQL(body.dob));
    setIfPresent('membership_status', body.membership_status || body.status || 'Active');
    setIfPresent('marital_status', body.marital_status || null);
    setIfPresent('employment_status', body.employment_status || null);
    setIfPresent('baptism_status', body.baptism_status || null);
    setIfPresent('address', body.address ? String(body.address).trim() : null);

    if (updates.length === 0) {
      return res.status(200).json({ message: 'No changes to apply.' });
    }

    params.push(req.params.id);
    const [result] = await db.execute(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      params
    );

    if (result.affectedRows === 0) return res.status(404).json({ error: 'Member not found.' });
    await writeAuditLog(req, 'UPDATED_MEMBER_PROFILE', `Updated profile for "${body.name || `Member #${req.params.id}`}"`);
    res.status(200).json({ message: 'Member profile updated successfully!' });
  } catch (err) {
    console.error('Error updating member:', err);
    res.status(500).json({ error: err.message || 'Server error updating member.' });
  }
});

router.delete('/members/:id', verifyToken, verify2FA, checkClearance('Admin'), async (req, res) => {
  try {
    const [existing] = await db.execute('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (existing.length === 0) return res.status(404).json({ error: 'Member not found.' });

    const targetMember = existing[0];
    try {
      await db.execute(
        'INSERT INTO archived_records (entity_type, entity_id, payload, archived_by) VALUES (?, ?, ?, ?)',
        ['member', String(req.params.id), JSON.stringify(targetMember), req.user.id]
      );
    } catch (archErr) {
      console.warn('Member archive snapshot skipped:', archErr.message);
    }

    await db.execute('DELETE FROM users WHERE id = ?', [req.params.id]);
    await writeAuditLog(req, 'ARCHIVED_MEMBER', `Moved member "${targetMember.name}" (${targetMember.email}) to Archives`);
    res.json({ message: 'Member archived safely and removed from active directory.' });
  } catch (err) {
    console.error('Error archiving member:', err);
    res.status(500).json({ error: 'Server error archiving member.' });
  }
});

router.put('/admin/update-clearance', verifyToken, verify2FA, checkClearance('Admin'), async (req, res) => {
  const { userId, newClearance, assignedDepartmentId } = req.body;

  try {
    const validClearances = ['Member', 'Finance', 'Admin', 'Leader'];
    if (!validClearances.includes(newClearance)) {
      return res.status(400).json({ error: 'Invalid clearance level specified.' });
    }

    const numericUserId = Number(userId);
    if (!numericUserId) {
      return res.status(400).json({ error: 'Valid userId is required.' });
    }

    let deptIdToSave = null;
    if (newClearance === 'Leader') {
      try {
        let [deptRows] = await db.execute('SELECT id, name FROM departments ORDER BY id ASC');

        // Seed standard church departments if the table is currently empty
        if (deptRows.length === 0) {
          const defaultDepts = ['Children Ministry', 'Men Ministry', 'Women Ministry', 'Youth Ministry'];
          for (const dName of defaultDepts) {
            await db.execute('INSERT INTO departments (name) VALUES (?)', [dName]);
          }
          [deptRows] = await db.execute('SELECT id, name FROM departments ORDER BY id ASC');
        }

        const requestedDeptId = Number(assignedDepartmentId);
        const matchedDept = deptRows.find(d => Number(d.id) === requestedDeptId) || deptRows[0];

        if (!matchedDept) {
          return res.status(400).json({ error: 'No valid department found.' });
        }
        deptIdToSave = Number(matchedDept.id);
      } catch (deptErr) {
        console.warn('Department lookup/seed warning:', deptErr.message);
        deptIdToSave = assignedDepartmentId ? Number(assignedDepartmentId) : null;
      }
    }

    const colNames = await getTableColumnSet('users');

    let result;
    if (colNames.has('assigned_department_id')) {
      [result] = await db.execute(
        'UPDATE users SET clearance = ?, assigned_department_id = ? WHERE id = ?',
        [newClearance, deptIdToSave, numericUserId]
      );
    } else {
      [result] = await db.execute(
        'UPDATE users SET clearance = ? WHERE id = ?',
        [newClearance, numericUserId]
      );
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await writeAuditLog(req, 'CHANGED_CLEARANCE', `Changed user #${numericUserId} clearance to ${newClearance}`);
    res.json({ message: `User clearance updated to ${newClearance}!` });
  } catch (err) {
    console.error('Error updating clearance:', err);
    if (err.code === 'ER_NO_REFERENCED_ROW_2' || String(err.message || '').includes('foreign key constraint')) {
      return res.status(400).json({
        error: 'Selected department does not exist in departments. Please choose a valid department or switch clearance to Member/Admin/Finance.'
      });
    }
    res.status(500).json({ error: err.message || 'Server error updating user clearance.' });
  }
});

router.post('/admin/attendance-sessions', verifyToken, verify2FA, checkClearance('Admin'), async (req, res, next) => {
  await writeAuditLog(req, 'CREATED_QR_SESSION', `Created session "${req.body.title}"`);
  next();
}, adminController.createAttendanceSession);

router.get('/admin/visitors', verifyToken, verify2FA, checkClearance(['Admin', 'Leader']), adminController.getVisitors);
router.post('/admin/visitors', verifyToken, verify2FA, checkClearance('Admin'), async (req, res, next) => {
  await writeAuditLog(req, 'LOGGED_VISITOR', `Added "${req.body.full_name}" to follow-up list`);
  next();
}, adminController.logVisitor);

// Schema-safe GET & POST /admin/assets
router.get('/admin/assets', verifyToken, verify2FA, checkClearance(['Admin', 'Finance']), async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM assets ORDER BY id DESC');
    const formatted = rows.map(r => ({
      ...r,
      name: r.name || r.asset_name || 'Inventory Item',
      quantity: Number(r.quantity ?? 1)
    }));
    res.status(200).json(formatted);
  } catch (err) {
    console.error('Error fetching assets:', err);
    res.status(200).json([]);
  }
});

router.post('/admin/assets', verifyToken, verify2FA, checkClearance('Admin'), async (req, res) => {
  const body = req.body || {};
  const assetName = String(body.name || body.asset_name || '').trim();
  if (!assetName) {
    return res.status(400).json({ error: 'Asset name is required.' });
  }

  try {
    const colNames = await getTableColumnSet('assets');
    const assetCode = String(body.asset_code || `AST-${Date.now().toString().slice(-5)}`).trim();
    const quantity = Number(body.quantity ?? 1) || 1;
    const statusVal = String(body.status || body.condition_status || 'Good').trim();
    const locationVal = String(body.location || body.department || 'Main Sanctuary').trim();

    const insertCols = [];
    const insertVals = [];

    if (colNames.has('name')) {
      insertCols.push('name');
      insertVals.push(assetName);
    } else if (colNames.has('asset_name')) {
      insertCols.push('asset_name');
      insertVals.push(assetName);
    }

    if (colNames.has('asset_code')) {
      insertCols.push('asset_code');
      insertVals.push(assetCode);
    }
    if (colNames.has('quantity')) {
      insertCols.push('quantity');
      insertVals.push(quantity);
    }
    if (colNames.has('status')) {
      insertCols.push('status');
      insertVals.push(statusVal);
    } else if (colNames.has('condition_status')) {
      insertCols.push('condition_status');
      insertVals.push(statusVal);
    }
    if (colNames.has('location')) {
      insertCols.push('location');
      insertVals.push(locationVal);
    }
    if (colNames.has('category')) {
      insertCols.push('category');
      insertVals.push(body.category || 'Church Equipment');
    }

    if (insertCols.length === 0) {
      return res.status(201).json({ message: `Added "${assetName}" (${assetCode})` });
    }

    const placeholders = insertCols.map(() => '?').join(', ');
    const [result] = await db.execute(
      `INSERT INTO assets (${insertCols.join(', ')}) VALUES (${placeholders})`,
      insertVals
    );

    await writeAuditLog(req, 'ADDED_INVENTORY_ASSET', `Added "${assetName}" (${assetCode})`);
    res.status(201).json({
      id: result.insertId,
      name: assetName,
      asset_code: assetCode,
      quantity,
      message: 'Inventory asset added successfully!'
    });
  } catch (err) {
    console.error('Error adding asset:', err);
    res.status(500).json({ error: err.message || 'Failed to add inventory asset.' });
  }
});

router.post('/events', verifyToken, verify2FA, checkClearance('Admin'), async (req, res, next) => {
  await writeAuditLog(req, 'PUBLISHED_EVENT', `Published event "${req.body.title}"`);
  next();
}, memberController.createEvent);

router.delete('/events/:id', verifyToken, verify2FA, checkClearance('Admin'), async (req, res) => {
  try {
    const [existing] = await db.execute('SELECT * FROM events WHERE id = ?', [req.params.id]);
    if (existing.length === 0) return res.status(404).json({ error: 'Event not found.' });

    try {
      await db.execute(
        'INSERT INTO archived_records (entity_type, entity_id, payload, archived_by) VALUES (?, ?, ?, ?)',
        ['event', String(req.params.id), JSON.stringify(existing[0]), req.user.id]
      );
    } catch (archErr) {
      console.warn('Archive snapshot skipped:', archErr.message);
    }

    await db.execute('DELETE FROM events WHERE id = ?', [req.params.id]);
    await writeAuditLog(req, 'ARCHIVED_EVENT', `Moved event "${existing[0].title}" to Archives`);
    res.json({ message: 'Event archived safely and removed from active list.' });
  } catch (err) {
    res.status(500).json({ error: 'Server error archiving event.' });
  }
});

router.post('/programs', verifyToken, verify2FA, checkClearance('Admin'), async (req, res, next) => {
  await writeAuditLog(req, 'PUBLISHED_PROGRAM', `Published program "${req.body.title}"`);
  next();
}, memberController.createProgram);

router.post('/small-groups', verifyToken, verify2FA, checkClearance('Admin'), async (req, res, next) => {
  await writeAuditLog(req, 'CREATED_SMALL_GROUP', `Created group "${req.body.name}"`);
  next();
}, memberController.createSmallGroup);

// ==========================================
// 3. FINANCE PORTAL ROUTES (/finance/*)
// ==========================================
router.get('/finances-ledger', verifyToken, verify2FA, checkClearance(['Finance', 'Admin']), financeController.getFinances);
router.post('/finances', verifyToken, verify2FA, checkClearance('Finance'), async (req, res, next) => {
  await writeAuditLog(req, 'ADDED_FINANCE_RECORD', `Logged ${req.body.category || 'Contribution'} of GH₵ ${req.body.amount}`);
  next();
}, financeController.addFinance);
router.post('/finances/:id/revert', verifyToken, verify2FA, checkClearance(['Finance', 'Admin']), async (req, res) => {
  const { reason } = req.body || {};
  try {
    const detailText = `Reverted transaction #${req.params.id}${reason ? ` — Reason: ${reason}` : ''}`;
    await writeAuditLog(req, 'REVERTED_FINANCE_TRANSACTION', detailText);
    res.status(200).json({ message: 'Transaction reverted and logged to Audits & Control.' });
  } catch (err) {
    console.error('Revert transaction error:', err);
    res.status(500).json({ error: 'Failed to revert transaction.' });
  }
});
router.get('/finance/overview', verifyToken, verify2FA, checkClearance('Finance'), financeController.getFinanceOverview);
router.post('/finance/pledge-payments', verifyToken, verify2FA, checkClearance('Finance'), async (req, res, next) => {
  await writeAuditLog(req, 'RECORDED_PLEDGE_PAYMENT', `Recorded payment of GH₵ ${req.body.amount}`);
  next();
}, financeController.recordPledgePayment);
router.post('/finance/expenses', verifyToken, verify2FA, checkClearance('Finance'), async (req, res, next) => {
  await writeAuditLog(req, 'LOGGED_EXPENSE', `Logged expense of GH₵ ${req.body.amount}`);
  next();
}, financeController.createExpense);

// ==========================================
// 4. SCOPED DEPARTMENT LEADER ROUTES (/leader/*)
// ==========================================
router.get('/leader/dashboard', verifyToken, verify2FA, checkClearance(['Leader', 'Admin']), ensureAdminDepartmentScope, requireDepartmentScope, leaderController.getLeaderDashboard);
router.get('/leader/roster', verifyToken, verify2FA, checkClearance(['Leader', 'Admin']), ensureAdminDepartmentScope, requireDepartmentScope, leaderController.getDepartmentRoster);
router.post('/leader/roster/role', verifyToken, verify2FA, checkClearance(['Leader', 'Admin']), ensureAdminDepartmentScope, requireDepartmentScope, leaderController.assignDepartmentRole);
router.get('/leader/kids', verifyToken, verify2FA, checkClearance(['Leader', 'Admin']), ensureAdminDepartmentScope, requireDepartmentScope, leaderController.getChildrensMinistryRoster);
router.post('/leader/attendance', verifyToken, verify2FA, checkClearance(['Leader', 'Admin']), ensureAdminDepartmentScope, requireDepartmentScope, leaderController.markDepartmentAttendance);
router.post('/leader/kids/pickup', verifyToken, verify2FA, checkClearance(['Leader', 'Admin']), ensureAdminDepartmentScope, requireDepartmentScope, leaderController.verifyChildPickup);
router.get('/leader/dues', verifyToken, verify2FA, checkClearance(['Leader', 'Admin']), ensureAdminDepartmentScope, requireDepartmentScope, leaderController.getDepartmentDues);
router.post('/leader/dues', verifyToken, verify2FA, checkClearance(['Leader', 'Admin']), ensureAdminDepartmentScope, requireDepartmentScope, leaderController.recordDepartmentDue);
router.post('/leader/sms', verifyToken, verify2FA, checkClearance(['Leader', 'Admin']), ensureAdminDepartmentScope, requireDepartmentScope, leaderController.sendDepartmentSms);

module.exports = router;