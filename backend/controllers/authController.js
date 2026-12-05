const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const qrcode = require('qrcode');
const db = require('../config/db');
const { logAction } = require('../utils/auditLogger');

const PASSWORD_PEPPER = process.env.PASSWORD_PEPPER || '';
const JWT_SECRET = process.env.JWT_SECRET || 'church_portal_dev_secret_key';

const signup = async (req, res) => {
  const { name, email, password } = req.body;
  const cleanEmail = String(email || '').trim().toLowerCase();

  try {
    if (!cleanEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const [existing] = await db.execute('SELECT id FROM users WHERE LOWER(email) = ?', [cleanEmail]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const salt = await bcrypt.genSalt(10);
    const pepperedPassword = password + PASSWORD_PEPPER;
    const hashedPassword = await bcrypt.hash(pepperedPassword, salt);

    const secret = speakeasy.generateSecret({ name: `ChurchMS (${cleanEmail})` });

    // Force default clearance level to 'Member' on public registration (no self-signup for staff roles)
    const userClearance = 'Member';
    const userName = (name || 'User').trim() || 'User';

    const [result] = await db.execute(
      'INSERT INTO users (name, email, password, salt, clearance, two_factor_secret, is_2fa_enabled) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [userName, cleanEmail, hashedPassword, salt, userClearance, secret.base32, true]
    );

    // Generate unique Member ID code (e.g., MEM-2026-00012)
    const year = new Date().getFullYear();
    const memberCode = `MEM-${year}-${String(result.insertId).padStart(5, '0')}`;
    await db.execute('UPDATE users SET member_code = ? WHERE id = ?', [memberCode, result.insertId]);

    await logAction(
      result.insertId,
      'SIGNUP',
      `New member account created: ${cleanEmail} (${userName}) [${memberCode}]`,
      req
    );

    qrcode.toDataURL(secret.otpauth_url, (err, data_url) => {
      if (err) {
        return res.status(201).json({
          message: 'Account created successfully',
          userId: result.insertId,
          memberCode,
          secret: secret.base32,
          qrCode: null
        });
      }
      res.status(201).json({
        message: 'Account created successfully',
        userId: result.insertId,
        memberCode,
        secret: secret.base32,
        qrCode: data_url
      });
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: err.message || 'Server error during signup' });
  }
};

const login = async (req, res) => {
  const { email, password, token } = req.body;
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanToken = String(token || '').trim();

  try {
    let users = [];
    try {
      const [rows] = await db.execute(
        `SELECT u.*, d.name AS department_name
         FROM users u
         LEFT JOIN departments d ON u.assigned_department_id = d.id
         WHERE LOWER(u.email) = ?`,
        [cleanEmail]
      );
      users = rows;
    } catch (joinErr) {
      const [rows] = await db.execute('SELECT * FROM users WHERE LOWER(email) = ?', [cleanEmail]);
      users = rows;
    }

    if (users.length === 0) {
      await logAction(null, 'LOGIN_FAILED_UNKNOWN_USER', `Failed login attempt for non-existent email: ${cleanEmail}`, req);
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const user = users[0];

    if (user.is_locked) {
      await logAction(user.id, 'LOGIN_BLOCKED', 'Attempted login on locked account', req);
      return res.status(403).json({ error: 'Account is locked due to 3 failed login attempts. Contact Admin.' });
    }

    if (user.membership_status && user.membership_status !== 'Active' && user.clearance !== 'Admin') {
      await logAction(user.id, 'LOGIN_BLOCKED_INACTIVE', `Blocked login for ${user.membership_status} account`, req);
      return res.status(403).json({ error: `Account is marked as ${user.membership_status}. Contact Admin.` });
    }

    const pepperedPassword = (password || '') + PASSWORD_PEPPER;
    const isMatch = await bcrypt.compare(pepperedPassword, user.password || '');

    if (!isMatch) {
      const newAttempts = (user.failed_login_attempts || 0) + 1;
      const isLocked = newAttempts >= 3;
      await db.execute(
        'UPDATE users SET failed_login_attempts = ?, is_locked = ? WHERE id = ?',
        [newAttempts, isLocked ? 1 : 0, user.id]
      );

      await logAction(user.id, 'FAILED_PASSWORD', `Failed password attempt (${newAttempts}/3)`, req);

      return res.status(400).json({ error: `Invalid credentials. Attempts left: ${Math.max(0, 3 - newAttempts)}` });
    }

    // Verify 2FA token when 2FA secret is configured
    const requires2FA = Boolean(user.two_factor_secret) && (user.is_2fa_enabled === undefined || Boolean(user.is_2fa_enabled));
    if (requires2FA) {
      const verified = speakeasy.totp.verify({
        secret: user.two_factor_secret,
        encoding: 'base32',
        token: cleanToken,
        window: 2
      });

      if (!verified) {
        await logAction(user.id, '2FA_CHALLENGE_FAILURE', 'Invalid 2FA OTP code provided during login', req);
        return res.status(400).json({ error: 'Invalid Two-Factor Authentication token' });
      }
    }

    // Reset failed attempts on success
    await db.execute('UPDATE users SET failed_login_attempts = 0 WHERE id = ?', [user.id]);
    await logAction(user.id, 'LOGIN_SUCCESS', `Successful password & 2FA authentication (${user.clearance})`, req);

    const normalizedClearance = user.clearance || 'Member';
    const isKidsDept = String(user.department_name || '').toLowerCase().includes('children');

    // Include clearance, member_code, and assigned_department_id in JWT payload
    const jwtToken = jwt.sign(
      {
        id: user.id,
        memberCode: user.member_code,
        name: user.name,
        email: user.email,
        clearance: normalizedClearance,
        assigned_department_id: user.assigned_department_id || null,
        department_name: user.department_name || null,
        is_childrens_ministry: isKidsDept,
        is2FAVerified: true
      },
      JWT_SECRET,
      { expiresIn: '2h' }
    );

    res.json({
      message: 'Login successful',
      token: jwtToken,
      name: user.name,
      memberCode: user.member_code,
      clearance: normalizedClearance,
      assigned_department_id: user.assigned_department_id || null,
      department_name: user.department_name || null,
      is_childrens_ministry: isKidsDept
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: err.message || 'Server error during login' });
  }
};

const forgotPassword = async (req, res) => {
  const cleanEmail = String(req.body.email || '').trim().toLowerCase();

  try {
    const [users] = await db.execute('SELECT id, email FROM users WHERE LOWER(email) = ?', [cleanEmail]);
    if (users.length === 0) {
      return res.status(404).json({ error: 'Email not found in system.' });
    }

    const user = users[0];
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();

    await db.execute('UPDATE users SET reset_code = ? WHERE id = ?', [resetCode, user.id]);
    await logAction(user.id, 'FORGOT_PASSWORD_REQUEST', `Password reset code requested for ${cleanEmail}`, req);
    console.log(`🔑 Password Reset Code for ${cleanEmail}: ${resetCode}`);

    res.json({ message: 'Reset code generated successfully.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const resetPassword = async (req, res) => {
  const cleanEmail = String(req.body.email || '').trim().toLowerCase();
  const cleanCode = String(req.body.code || '').trim();
  const { newPassword } = req.body;

  try {
    const [users] = await db.execute(
      'SELECT * FROM users WHERE LOWER(email) = ? AND reset_code = ?',
      [cleanEmail, cleanCode]
    );
    if (users.length === 0) {
      return res.status(400).json({ error: 'Invalid reset code or email.' });
    }

    const user = users[0];
    const salt = await bcrypt.genSalt(10);
    const pepperedPassword = (newPassword || '') + PASSWORD_PEPPER;
    const hashedPassword = await bcrypt.hash(pepperedPassword, salt);

    await db.execute(
      'UPDATE users SET password = ?, salt = ?, reset_code = NULL, failed_login_attempts = 0, is_locked = 0 WHERE id = ?',
      [hashedPassword, salt, user.id]
    );

    await logAction(user.id, 'PASSWORD_RESET_SUCCESS', 'Password successfully reset via recovery code', req);

    res.json({ message: 'Password updated successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = {
  signup,
  login,
  forgotPassword,
  resetPassword
};