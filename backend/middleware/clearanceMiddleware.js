const db = require('../config/db');

const checkClearance = (allowedClearances) => {
  return (req, res, next) => {
    if (!req.user || !req.user.clearance) {
      return res.status(401).json({ error: 'Unauthorized: No clearance profile found' });
    }

    const userClearance = req.user.clearance;
    const requiredList = Array.isArray(allowedClearances) ? allowedClearances : [allowedClearances];

    // Strict explicit role matching based on the 4-Role Access Matrix
    if (requiredList.includes(userClearance)) {
      return next();
    }

    return res.status(403).json({
      error: `Access denied: Requires ${requiredList.join(' or ')} clearance`
    });
  };
};

// Ensures Department Leaders are strictly scoped to their assigned_department_id
const requireDepartmentScope = async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Admins can inspect any department when passing ?departmentId=X, or fall back to the first department
  if (req.user.clearance === 'Admin') {
    let deptId = req.query.departmentId || req.body?.department_id || req.user.assigned_department_id || null;
    if (!deptId) {
      try {
        const [depts] = await db.execute('SELECT id FROM departments ORDER BY id ASC LIMIT 1');
        if (depts.length > 0) deptId = depts[0].id;
      } catch (e) {}
    }
    req.scopedDepartmentId = deptId ? Number(deptId) : null;
    return next();
  }

  // Leaders must have an assigned_department_id in their token or user record
  if (req.user.clearance === 'Leader') {
    let leaderDeptId = req.user.assigned_department_id;
    if (!leaderDeptId && req.user.id) {
      try {
        const [uRows] = await db.execute(
          'SELECT assigned_department_id FROM users WHERE id = ? LIMIT 1',
          [req.user.id]
        );
        leaderDeptId = uRows[0]?.assigned_department_id || null;
      } catch (e) {}
    }

    if (!leaderDeptId) {
      return res.status(403).json({
        error: 'Access denied: No department assigned to your Leader account. Contact Admin.'
      });
    }
    req.scopedDepartmentId = Number(leaderDeptId);
    return next();
  }

  return res.status(403).json({ error: 'Access denied: Department Leader clearance required' });
};

module.exports = { checkClearance, requireDepartmentScope };