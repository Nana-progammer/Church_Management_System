const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  // Safely extract token after "Bearer "
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, decodedUser) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token.' });
    }
    req.user = decodedUser;
    next();
  });
};

const verify2FA = (req, res, next) => {
  if (req.user && req.user.is2FAVerified) {
    next();
  } else {
    res.status(403).json({ error: '2FA verification required.' });
  }
};

module.exports = { verifyToken, verify2FA };