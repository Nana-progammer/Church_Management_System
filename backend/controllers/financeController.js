const db = require('../config/db');
const { logAction } = require('../utils/auditLogger');

// Get all financial transactions (Finance full ledger; Admin read-only summary)
const getFinances = async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT id, contributor, category, amount, currency, method, status, campaign_title, notes, created_at AS date FROM finances ORDER BY created_at DESC'
    );
    const formatted = rows.map(r => ({
      ...r,
      amount: parseFloat(r.amount),
      date: r.date ? new Date(r.date).toISOString().split('T')[0] : 'Today'
    }));
    res.status(200).json(formatted);
  } catch (err) {
    res.status(500).json({ error: 'Database error fetching finances' });
  }
};

// Process Payment / Record Inflow + Optional SMS Receipt
const addFinance = async (req, res) => {
  try {
    const { contributor, user_id, phone, category, amount, currency, method, campaign_title, notes } = req.body;

    if (!amount || parseFloat(amount) <= 0) {
      return res.status(400).json({ error: 'Valid payment amount is required.' });
    }

    const paymentStatus =
      method === 'Mobile Money'
        ? 'Completed (MoMo Verified)'
        : method === 'Cheque'
          ? 'Pending Clearance'
          : 'Completed';

    const curr = currency || 'GH₵';
    const numAmount = parseFloat(amount);

    const [result] = await db.execute(
      'INSERT INTO finances (contributor, category, amount, currency, method, status, campaign_title, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())',
      [contributor || 'Anonymous Member', category, numAmount, curr, method, paymentStatus, campaign_title || 'General Treasury', notes || '']
    );

    if (phone) {
      await db.execute(
        `INSERT INTO sms_logs (recipient_phone, recipient_user_id, sms_category, message_body, delivery_status, sent_by)
         VALUES (?, ?, 'Receipt', ?, 'Sent', ?)`,
        [
          phone,
          user_id || null,
          `Receipt confirmed: ${curr} ${numAmount.toFixed(2)} received for ${category || 'Giving'} (${campaign_title || 'General Treasury'}). Thank you!`,
          req.user.id
        ]
      );
    }

    await logAction(req.user.id, 'FINANCE_INFLOW', `Recorded ${curr} ${numAmount.toFixed(2)} (${category}) from ${contributor || 'Anonymous'}`, req);

    res.status(201).json({
      id: result.insertId,
      contributor: contributor || 'Anonymous Member',
      category,
      amount: numAmount,
      currency: curr,
      method,
      status: paymentStatus,
      campaign_title: campaign_title || 'General Treasury',
      notes,
      date: new Date().toISOString().split('T')[0]
    });
  } catch (err) {
    res.status(500).json({ error: 'Database error processing payment' });
  }
};

// Campaigns
const getCampaigns = async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM campaigns ORDER BY created_at DESC');
    res.status(200).json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Database error fetching campaigns' });
  }
};

const addCampaign = async (req, res) => {
  try {
    const { title, target, deadline } = req.body;
    const [result] = await db.execute(
      'INSERT INTO campaigns (title, target, deadline, created_at) VALUES (?, ?, ?, NOW())',
      [title, target, deadline]
    );
    res.status(201).json({ id: result.insertId, title, target: parseFloat(target), deadline });
  } catch (err) {
    res.status(500).json({ error: 'Database error creating campaign' });
  }
};

// Bank vs Petty Cash + Pledges + Welfare + Partners + Expenses Overview
const getFinanceOverview = async (req, res) => {
  try {
    const [accounts] = await db.execute('SELECT account_name, current_balance FROM account_balances');
    const [pledges] = await db.execute(`
      SELECT p.*, u.name AS member_name, u.member_code,
             (p.total_pledged - p.amount_paid) AS remaining_balance
      FROM pledges p
      JOIN users u ON p.user_id = u.id
      ORDER BY p.created_at DESC
    `);
    const [welfareClaims] = await db.execute(`
      SELECT wc.*, u.name AS member_name
      FROM welfare_claims wc
      JOIN users u ON wc.user_id = u.id
      ORDER BY wc.created_at DESC
    `);
    const [partners] = await db.execute('SELECT * FROM partners ORDER BY created_at DESC');
    const [expenses] = await db.execute(`
      SELECT e.*, d.name AS department_name
      FROM expenses e
      LEFT JOIN departments d ON e.department_id = d.id
      ORDER BY e.expense_date DESC, e.id DESC
    `);

    res.status(200).json({
      accounts,
      pledges,
      welfareClaims,
      partners,
      expenses
    });
  } catch (err) {
    console.error('Finance overview error:', err);
    res.status(500).json({ error: 'Failed to load extended finance modules' });
  }
};

const recordPledgePayment = async (req, res) => {
  try {
    const { pledge_id, amount, payment_method = 'Cash', phone } = req.body;
    const payAmount = parseFloat(amount);
    if (!pledge_id || !payAmount || payAmount <= 0) {
      return res.status(400).json({ error: 'Valid pledge ID and payment amount are required' });
    }

    const [pledgeRows] = await db.execute('SELECT * FROM pledges WHERE id = ?', [pledge_id]);
    if (pledgeRows.length === 0) return res.status(404).json({ error: 'Pledge not found' });

    const pledge = pledgeRows[0];
    const newPaid = Number(pledge.amount_paid) + payAmount;
    const newStatus = newPaid >= Number(pledge.total_pledged) ? 'Completed' : 'Active';

    await db.execute(
      `INSERT INTO pledge_payments (pledge_id, amount, payment_date, payment_method, sms_receipt_sent, recorded_by)
       VALUES (?, ?, CURDATE(), ?, ?, ?)`,
      [pledge_id, payAmount, payment_method, phone ? 1 : 0, req.user.id]
    );

    await db.execute(
      'UPDATE pledges SET amount_paid = ?, status = ? WHERE id = ?',
      [newPaid, newStatus, pledge_id]
    );

    if (phone) {
      const remaining = Math.max(0, Number(pledge.total_pledged) - newPaid);
      await db.execute(
        `INSERT INTO sms_logs (recipient_phone, recipient_user_id, sms_category, message_body, delivery_status, sent_by)
         VALUES (?, ?, 'Receipt', ?, 'Sent', ?)`,
        [
          phone,
          pledge.user_id,
          `Pledge payment received: GH₵ ${payAmount.toFixed(2)} toward "${pledge.title}". Remaining balance: GH₵ ${remaining.toFixed(2)}.`,
          req.user.id
        ]
      );
    }

    await logAction(req.user.id, 'PLEDGE_PAYMENT', `Recorded GH₵ ${payAmount.toFixed(2)} on pledge #${pledge_id}`, req);

    res.status(200).json({
      message: 'Pledge payment recorded',
      amount_paid: newPaid,
      remaining_balance: Math.max(0, Number(pledge.total_pledged) - newPaid),
      status: newStatus
    });
  } catch (err) {
    console.error('Pledge payment error:', err);
    res.status(500).json({ error: 'Failed to record pledge payment' });
  }
};

const createExpense = async (req, res) => {
  try {
    const {
      title,
      category = 'Other',
      department_id = null,
      funding_source = 'Petty Cash',
      amount,
      expense_date,
      receipt_url = null,
      notes = null,
      approveImmediately = false
    } = req.body;

    const expAmount = parseFloat(amount);
    if (!title || !expAmount || expAmount <= 0) {
      return res.status(400).json({ error: 'Expense title and positive amount are required' });
    }

    const status = approveImmediately ? 'Approved' : 'Pending';

    const [result] = await db.execute(
      `INSERT INTO expenses
        (title, category, department_id, funding_source, amount, expense_date, receipt_url, approval_status, notes, requested_by, approved_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        category,
        department_id,
        funding_source,
        expAmount,
        expense_date || new Date().toISOString().split('T')[0],
        receipt_url,
        status,
        notes,
        req.user.id,
        approveImmediately ? req.user.id : null
      ]
    );

    if (approveImmediately) {
      await db.execute(
        'UPDATE account_balances SET current_balance = current_balance - ? WHERE account_name = ?',
        [expAmount, funding_source]
      );
    }

    await logAction(req.user.id, 'EXPENSE_CREATED', `Logged expense "${title}" (GH₵ ${expAmount.toFixed(2)}, ${status})`, req);

    res.status(201).json({ id: result.insertId, title, amount: expAmount, approval_status: status });
  } catch (err) {
    console.error('Expense create error:', err);
    res.status(500).json({ error: 'Failed to create expense' });
  }
};

module.exports = {
  getFinances,
  addFinance,
  getCampaigns,
  addCampaign,
  getFinanceOverview,
  recordPledgePayment,
  createExpense
};