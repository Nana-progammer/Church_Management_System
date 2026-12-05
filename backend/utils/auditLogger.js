const db = require('../config/db');

const logAction = async (userId, action, details, req) => {
  try {
    let ipAddress = 'unknown';
    let userAgent = 'unknown';

    if (req && typeof req === 'object') {
      // Extract IP address safely (handles proxies or direct connections)
      ipAddress = req.headers['x-forwarded-for'] 
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : (req.ip || req.socket?.remoteAddress || 'unknown');

      // Extract User-Agent string
      userAgent = req.headers['user-agent'] || 'unknown';
    } else if (typeof req === 'string') {
      ipAddress = req; // Fallback if a plain IP string is passed
    }

    await db.execute(
      'INSERT INTO audit_logs (user_id, action, details, ip_address, user_agent) VALUES (?, ?, ?, ?, ?)',
      [userId || null, action, details, ipAddress, userAgent]
    );
  } catch (err) {
    console.error('Audit logging failed:', err);
  }
};

module.exports = { logAction };