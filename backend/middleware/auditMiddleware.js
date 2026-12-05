const db = require('../config/db');

const logActivity = (actionDescription) => {
  return async (req, res, next) => {
    next();

    try {
      const userId = req.user?.id || null;
      const userEmail = req.user?.email || 'System/Admin';
      const endpoint = req.originalUrl || req.url;
      const ipAddress = req.ip || req.connection.remoteAddress;

      await db.execute(
        'INSERT INTO audit_logs (user_id, user_email, action, endpoint, ip_address) VALUES (?, ?, ?, ?, ?)',
        [userId, userEmail, actionDescription, endpoint, ipAddress]
      );
    } catch (err) {
      console.error('Audit Log Error:', err.message);
    }
  };
};

module.exports = { logActivity };