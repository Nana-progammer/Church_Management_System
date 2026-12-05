import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const API_BASE = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;
const WALLPAPER_URL = '/pos.jpg';

const INCOME_CATEGORIES = [
  'Tithes',
  'General Offering',
  'Thanksgiving Offering',
  'Pledges',
  'Welfare & Dues',
  'Building Fund',
  'Other Income'
];

const EXPENSE_CATEGORIES = [
  'Electricity Bill',
  'Water Bill',
  'Maintenance & Repairs',
  'Welfare & Charity',
  'Evangelism & Programs',
  'Sound & Media',
  'Other Expense'
];

function downloadCsvFile(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    const wrapped = str.replace(/"/g, '""');
    return `"${wrapped}"`;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map(r => r.map(escapeCell).join(','))
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function downloadExcelSheet(filename, sheetTitle, headers, rows) {
  const tableHtml = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:x="urn:schemas-microsoft-com:office:excel"
          xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8" /></head>
      <body>
        <h3>${sheetTitle}</h3>
        <table border="1">
          <thead>
            <tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${rows
              .map(r => `<tr>${r.map(cell => `<td>${cell ?? ''}</td>`).join('')}</tr>`)
              .join('')}
          </tbody>
        </table>
      </body>
    </html>
  `;
  const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.xls') ? filename : `${filename}.xls`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function FinanceDashboard() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('overview');
  const [currentUser, setCurrentUser] = useState({ name: 'Finance Officer', clearance: 'Finance' });

  const [transactions, setTransactions] = useState([]);
  const [members, setMembers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [selectedTxModal, setSelectedTxModal] = useState(null);
  const [revertTargetTx, setRevertTargetTx] = useState(null);
  const [revertReason, setRevertReason] = useState('');

  const [txForm, setTxForm] = useState({
    txType: 'Income',
    category: 'Tithes',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    memberName: '',
    method: 'Cash',
    notes: ''
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState('');

  const notify = (msg) => {
    setErrorMsg('');
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4500);
  };

  const showError = (msg) => {
    setSuccessMsg('');
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(''), 4500);
  };

  const logFinanceAudit = async (action, details) => {
    const token = localStorage.getItem('token');
    try {
      await fetch(`${API_BASE}/audit-logs`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, details })
      });
    } catch (e) {}
  };

  const fetchFinanceData = useCallback(async ({ showFeedback = false } = {}) => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [ledgerRes, membersRes] = await Promise.all([
        fetch(`${API_BASE}/finances-ledger`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/members`, { headers }).catch(() => ({ ok: false }))
      ]);

      if (ledgerRes.ok) {
        const raw = await ledgerRes.json();
        const normalized = Array.isArray(raw)
          ? raw.map((item, idx) => {
              const cat = item.category || 'General Offering';
              const isExpense =
                item.type === 'Expense' ||
                item.txType === 'Expense' ||
                EXPENSE_CATEGORIES.some(ec => ec.toLowerCase() === String(cat).toLowerCase());
              return {
                id: item.id || idx + 1,
                type: isExpense ? 'Expense' : 'Income',
                category: cat,
                amount: Number(item.amount || 0),
                date: item.date || (item.created_at ? String(item.created_at).slice(0, 10) : new Date().toISOString().slice(0, 10)),
                memberName: item.contributor || item.member_name || item.memberName || 'General Church',
                method: item.method || item.payment_method || 'Cash',
                notes: item.notes || item.description || '',
                isReversal: Boolean(item.isReversal),
                reverted: Boolean(item.reverted),
                revertedOfId: item.revertedOfId || null
              };
            })
          : [];
        setTransactions(normalized);
      }

      if (membersRes.ok) {
        setMembers(await membersRes.json());
      }

      const nowTime = new Date().toLocaleTimeString();
      setLastSyncedAt(nowTime);
      if (showFeedback) {
        notify(`Finance records synced at ${nowTime}.`);
      }
    } catch (err) {
      showError('Could not load finance records.');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    const storedName = localStorage.getItem('userName');
    const storedClearance = localStorage.getItem('userClearance') || localStorage.getItem('clearance');
    if (storedName) {
      setCurrentUser({ name: storedName, clearance: storedClearance || 'Finance' });
    }
    fetchFinanceData({ showFeedback: false });
  }, [navigate, fetchFinanceData]);

  const handleTxTypeChange = (nextType) => {
    setTxForm(prev => ({
      ...prev,
      txType: nextType,
      category: nextType === 'Income' ? 'Tithes' : 'Electricity Bill'
    }));
  };

  const handleAddTransaction = async (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(txForm.amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      showError('Please enter a valid amount greater than zero.');
      return;
    }

    setSaving(true);
    const token = localStorage.getItem('token');
    const newRecord = {
      id: Date.now(),
      type: txForm.txType,
      category: txForm.category,
      amount: numericAmount,
      date: txForm.date,
      memberName: txForm.memberName.trim() || 'General Church',
      method: txForm.method,
      notes: txForm.notes.trim(),
      isReversal: false,
      reverted: false
    };

    try {
      const res = await fetch(`${API_BASE}/finances`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: txForm.txType,
          category: txForm.category,
          amount: numericAmount,
          date: txForm.date,
          contributor: newRecord.memberName,
          method: txForm.method,
          notes: txForm.notes.trim()
        })
      });

      if (res.ok) {
        const created = await res.json().catch(() => ({}));
        setTransactions(prev => [{ ...newRecord, id: created.id || newRecord.id }, ...prev]);
      } else {
        setTransactions(prev => [newRecord, ...prev]);
      }

      notify(`${txForm.category} (${txForm.txType}) of GH₵ ${numericAmount.toFixed(2)} added and totals updated.`);
      setTxForm(prev => ({
        ...prev,
        amount: '',
        memberName: '',
        notes: ''
      }));
      setActiveTab('overview');
    } catch (err) {
      setTransactions(prev => [newRecord, ...prev]);
      notify(`${txForm.category} of GH₵ ${numericAmount.toFixed(2)} recorded.`);
      setTxForm(prev => ({ ...prev, amount: '', memberName: '', notes: '' }));
      setActiveTab('overview');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRevert = async (e) => {
    e.preventDefault();
    if (!revertTargetTx) return;
    const token = localStorage.getItem('token');
    const reasonText = revertReason.trim() || 'Entry correction requested by Finance Officer';

    const reversalType = revertTargetTx.type === 'Income' ? 'Expense' : 'Income';
    const reversalRecord = {
      id: Date.now(),
      type: reversalType,
      category: `${revertTargetTx.category} (Reversal)`,
      amount: Number(revertTargetTx.amount || 0),
      date: new Date().toISOString().slice(0, 10),
      memberName: revertTargetTx.memberName,
      method: revertTargetTx.method,
      notes: `Reverts #${revertTargetTx.id} (${revertTargetTx.category} of GH₵ ${Number(revertTargetTx.amount).toFixed(2)}): ${reasonText}`,
      isReversal: true,
      reverted: false,
      revertedOfId: revertTargetTx.id
    };

    try {
      await fetch(`${API_BASE}/finances/${revertTargetTx.id}/revert`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reasonText })
      }).catch(() => {});

      await logFinanceAudit(
        'REVERTED_FINANCE_TRANSACTION',
        `Reverted ${revertTargetTx.category} (GH₵ ${Number(revertTargetTx.amount).toFixed(2)}) for ${revertTargetTx.memberName} — Reason: ${reasonText}`
      );

      setTransactions(prev => [
        reversalRecord,
        ...prev.map(t => (t.id === revertTargetTx.id ? { ...t, reverted: true } : t))
      ]);

      notify(`Reverted ${revertTargetTx.category} (GH₵ ${Number(revertTargetTx.amount).toFixed(2)}). Totals, charts & Admin Audits updated.`);
      setRevertTargetTx(null);
      setRevertReason('');
    } catch (err) {
      showError('Could not complete transaction reversal.');
    }
  };

  const totalIncome = transactions
    .filter(t => t.type === 'Income')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const totalExpenses = transactions
    .filter(t => t.type === 'Expense')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const netBalance = totalIncome - totalExpenses;

  const tithesTotal = transactions
    .filter(t => t.type === 'Income' && t.category === 'Tithes')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const offeringsTotal = transactions
    .filter(t => t.type === 'Income' && t.category.toLowerCase().includes('offering'))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const pledgesTotal = transactions
    .filter(t => t.type === 'Income' && t.category.toLowerCase().includes('pledge'))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const reversalsCount = transactions.filter(t => t.isReversal).length;

  const categoryTotalsMap = transactions.reduce((acc, tx) => {
    const key = tx.category || 'Uncategorized';
    if (!acc[key]) {
      acc[key] = { category: key, type: tx.type, total: 0 };
    }
    acc[key].total += Number(tx.amount || 0);
    return acc;
  }, {});

  const categorySummaryList = Object.values(categoryTotalsMap);

  const contributorMap = transactions
    .filter(t => t.type === 'Income' && !t.isReversal && t.memberName && t.memberName !== 'General Church')
    .reduce((acc, tx) => {
      acc[tx.memberName] = (acc[tx.memberName] || 0) + Number(tx.amount || 0);
      return acc;
    }, {});

  const topContributors = Object.entries(contributorMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const currentYear = new Date().getFullYear();
  const monthlyIncomeData = Array(12).fill(0);
  const monthlyExpenseData = Array(12).fill(0);

  transactions.forEach(tx => {
    const d = new Date(tx.date);
    if (!Number.isNaN(d.getTime()) && d.getFullYear() === currentYear) {
      const mIdx = d.getMonth();
      if (tx.type === 'Income') monthlyIncomeData[mIdx] += Number(tx.amount || 0);
      else monthlyExpenseData[mIdx] += Number(tx.amount || 0);
    }
  });

  const incomeCategoriesWithValues = categorySummaryList.filter(c => c.type === 'Income' && c.total > 0);

  const visibleTransactions = transactions.filter(tx => {
    if (activeTab === 'giving' && !(tx.type === 'Income' && (tx.category.toLowerCase().includes('tith') || tx.category.toLowerCase().includes('offering')))) {
      return false;
    }
    if (activeTab === 'pledges-welfare' && !(tx.type === 'Income' && (tx.category.toLowerCase().includes('pledge') || tx.category.toLowerCase().includes('welfare') || tx.category.toLowerCase().includes('building') || tx.category.toLowerCase().includes('other')))) {
      return false;
    }
    if (activeTab === 'expenses' && tx.type !== 'Expense') return false;
    if (activeTab === 'reversals' && !tx.isReversal) return false;
    if (categoryFilter !== 'All' && tx.category !== categoryFilter) return false;

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const match =
        tx.category?.toLowerCase().includes(q) ||
        tx.memberName?.toLowerCase().includes(q) ||
        tx.method?.toLowerCase().includes(q) ||
        tx.notes?.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const exportHeaders = ['Date', 'Type', 'Category', 'Amount (GH₵)', 'Member / Contributor', 'Payment Method', 'Status', 'Notes'];
  const exportRows = visibleTransactions.map(tx => [
    tx.date,
    tx.type,
    tx.category,
    Number(tx.amount || 0).toFixed(2),
    tx.memberName,
    tx.method,
    tx.isReversal ? 'Reversal Entry' : tx.reverted ? 'Reverted' : 'Active',
    tx.notes
  ]);

  if (loading) {
    return <div style={styles.loader}>Loading Church Finance Workspace...</div>;
  }

  return (
    <div style={styles.container}>
      {/* Soft Blurred Wallpaper Layer */}
      <div style={styles.wallpaperBlurLayer} aria-hidden="true" />
      <div style={styles.wallpaperTintLayer} aria-hidden="true" />

      <style>{`
        .fin-glass-btn {
          transition: transform 0.18s ease, box-shadow 0.18s ease;
        }
        .fin-glass-btn:hover {
          transform: translateY(-1px);
          box-shadow: inset 0 1.5px 2px rgba(255, 255, 255, 0.85), 0 10px 22px rgba(29, 78, 216, 0.16);
        }
      `}</style>

      {/* Left Glass Navigation */}
      <aside style={styles.sidebar}>
        <div style={styles.brand}>
          <img src="/cop-logo.jpg" alt="COP Logo" style={styles.brandLogo} />
          <div>
            <h2 style={styles.brandText}>THE CHURCH OF PENTECOST, AOWC</h2>
            <span style={styles.yellowTag}>FINANCE PORTAL</span>
          </div>
        </div>

        <nav style={styles.navGroup}>
          <div style={styles.navLabel}>FINANCE WORKSPACES</div>
          {[
            { id: 'overview', label: '📊 Finance Overview' },
            { id: 'record', label: '➕ Record Transaction' },
            { id: 'giving', label: '🙏 Tithes & Offerings' },
            { id: 'pledges-welfare', label: '🤝 Pledges & Welfare' },
            { id: 'expenses', label: `🧾 Expenses (${transactions.filter(t => t.type === 'Expense' && !t.isReversal).length})` },
            { id: 'reversals', label: `↩️ Reversals (${reversalsCount})` },
            { id: 'reports', label: '📑 Reports & Exports' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className="fin-glass-btn"
              style={activeTab === tab.id ? styles.navActive : styles.navBtn}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div style={styles.sidebarFooter}>
          <button
            type="button"
            onClick={() => {
              localStorage.clear();
              navigate('/login');
            }}
            className="fin-glass-btn"
            style={styles.logoutBtn}
          >
            🚪 Log Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main style={styles.mainContent}>
        <header style={styles.header}>
          <div>
            <div style={styles.churchBannerLabel}>THE CHURCH OF PENTECOST, AOWC</div>
            <h1 style={styles.pageTitle}>Finance Dashboard</h1>
            <p style={styles.subText}>
              {currentUser.name} ({currentUser.clearance})
              {lastSyncedAt ? ` • Last synced: ${lastSyncedAt}` : ''}
            </p>
          </div>

          <div style={styles.headerActions}>
            <button type="button" onClick={() => setActiveTab('record')} style={styles.yellowBtn}>
              + Record Transaction
            </button>
            <button
              type="button"
              onClick={() => downloadExcelSheet('church-finance-ledger', 'Church Finance Statement', exportHeaders, exportRows)}
              style={styles.greenBtn}
            >
              📊 Excel
            </button>
            <button
              type="button"
              onClick={() => downloadCsvFile('church-finance-ledger', exportHeaders, exportRows)}
              style={styles.blueOutlineBtn}
            >
              📄 CSV
            </button>
            <button type="button" onClick={() => window.print()} style={styles.blueBtn}>
              🖨️ Print PDF
            </button>
            <button type="button" onClick={() => fetchFinanceData({ showFeedback: true })} style={styles.syncBtn}>
              🔄 Sync
            </button>
          </div>
        </header>

        {successMsg && <div style={styles.successBox}>✅ {successMsg}</div>}
        {errorMsg && <div style={styles.errorBox}>⚠️ {errorMsg}</div>}

        {/* WORKSPACE 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div style={styles.stackSection}>
            <div style={styles.kpiGrid}>
              <div style={{ ...styles.kpiCard, borderTop: '4px solid #16a34a' }}>
                <span style={styles.kpiLabel}>TOTAL INCOME</span>
                <p style={{ ...styles.kpiValue, color: '#15803d' }}>GH₵ {totalIncome.toFixed(2)}</p>
                <span style={styles.kpiSub}>
                  Tithes: GH₵ {tithesTotal.toFixed(2)} • Offerings: GH₵ {offeringsTotal.toFixed(2)}
                </span>
              </div>

              <div style={{ ...styles.kpiCard, borderTop: '4px solid #dc2626' }}>
                <span style={styles.kpiLabel}>TOTAL EXPENSES</span>
                <p style={{ ...styles.kpiValue, color: '#dc2626' }}>GH₵ {totalExpenses.toFixed(2)}</p>
                <span style={styles.kpiSub}>All recorded church expenses</span>
              </div>

              <div style={{ ...styles.kpiCard, borderTop: '4px solid #1d4ed8' }}>
                <span style={styles.kpiLabel}>NET BALANCE</span>
                <p style={{ ...styles.kpiValue, color: netBalance >= 0 ? '#1d4ed8' : '#dc2626' }}>
                  GH₵ {netBalance.toFixed(2)}
                </p>
                <span style={styles.kpiSub}>Total Income minus Total Expenses</span>
              </div>

              <div style={{ ...styles.kpiCard, borderTop: '4px solid #eab308' }}>
                <span style={styles.kpiLabel}>TOTAL PLEDGES</span>
                <p style={{ ...styles.kpiValue, color: '#a16207' }}>GH₵ {pledgesTotal.toFixed(2)}</p>
                <span style={styles.kpiSub}>{transactions.length} total ledger entries</span>
              </div>
            </div>

            <div style={styles.chartGrid}>
              <div style={styles.panelCard}>
                <h3 style={styles.cardTitle}>Income vs. Expenses ({currentYear})</h3>
                <p style={styles.subText}>Updates automatically when you add tithes, offerings, expenses, or reversals.</p>
                <div style={{ height: '240px', marginTop: '12px' }}>
                  <Bar
                    data={{
                      labels: months,
                      datasets: [
                        {
                          label: 'Income (GH₵)',
                          data: monthlyIncomeData,
                          backgroundColor: '#16a34a',
                          borderRadius: 6
                        },
                        {
                          label: 'Expenses (GH₵)',
                          data: monthlyExpenseData,
                          backgroundColor: '#ef4444',
                          borderRadius: 6
                        }
                      ]
                    }}
                    options={{ responsive: true, maintainAspectRatio: false }}
                  />
                </div>
              </div>

              <div style={styles.panelCard}>
                <h3 style={styles.cardTitle}>Income by Category</h3>
                <p style={styles.subText}>Breakdown of tithes, offerings, pledges, and other inflows.</p>
                <div style={{ height: '240px', marginTop: '12px' }}>
                  {incomeCategoriesWithValues.length > 0 ? (
                    <Doughnut
                      data={{
                        labels: incomeCategoriesWithValues.map(c => c.category),
                        datasets: [{
                          data: incomeCategoriesWithValues.map(c => c.total),
                          backgroundColor: ['#1d4ed8', '#facc15', '#16a34a', '#2563eb', '#eab308', '#0ea5e9', '#22c55e']
                        }]
                      }}
                      options={{ responsive: true, maintainAspectRatio: false }}
                    />
                  ) : (
                    <div style={styles.emptyChartBox}>
                      No income recorded yet. Click <strong>+ Record Transaction</strong> to add tithes or offerings.
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div style={styles.chartGrid}>
              <div style={styles.panelCard}>
                <h3 style={styles.cardTitle}>Category Breakdown</h3>
                <div style={styles.listStack}>
                  {categorySummaryList.length > 0 ? categorySummaryList.map(item => (
                    <div key={item.category} style={styles.listRow}>
                      <div>
                        <strong>{item.category}</strong>{' '}
                        <span style={item.type === 'Income' ? styles.incomeBadge : styles.expenseBadge}>
                          {item.type}
                        </span>
                      </div>
                      <strong>GH₵ {Number(item.total).toFixed(2)}</strong>
                    </div>
                  )) : (
                    <p style={styles.subText}>No transactions recorded yet.</p>
                  )}
                </div>
              </div>

              <div style={styles.panelCard}>
                <h3 style={styles.cardTitle}>Top Contributors</h3>
                <div style={styles.listStack}>
                  {topContributors.length > 0 ? topContributors.map(([person, sum], idx) => (
                    <div key={person} style={styles.listRow}>
                      <div>
                        <span style={styles.rankPill}>#{idx + 1}</span> <strong>{person}</strong>
                      </div>
                      <strong style={{ color: '#15803d' }}>GH₵ {Number(sum).toFixed(2)}</strong>
                    </div>
                  )) : (
                    <p style={styles.subText}>Member-linked giving will appear here once recorded.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* WORKSPACE 2: RECORD TRANSACTION */}
        {activeTab === 'record' && (
          <div style={styles.panelCard}>
            <h3 style={styles.cardTitle}>Record New Financial Transaction</h3>
            <p style={styles.subText}>
              Choose whether money is coming in (Tithes, Offerings, Pledges) or going out (Expenses). Totals and charts update immediately.
            </p>

            <form onSubmit={handleAddTransaction} style={styles.formBox}>
              <div style={styles.twoCol}>
                <div>
                  <label style={styles.label}>Transaction Type *</label>
                  <select
                    value={txForm.txType}
                    onChange={e => handleTxTypeChange(e.target.value)}
                    style={styles.input}
                  >
                    <option value="Income">Income (Money In)</option>
                    <option value="Expense">Expense (Money Out)</option>
                  </select>
                </div>

                <div>
                  <label style={styles.label}>Date *</label>
                  <input
                    type="date"
                    value={txForm.date}
                    onChange={e => setTxForm({ ...txForm, date: e.target.value })}
                    style={styles.input}
                    required
                  />
                </div>
              </div>

              <div style={styles.twoCol}>
                <div>
                  <label style={styles.label}>Category *</label>
                  <select
                    value={txForm.category}
                    onChange={e => setTxForm({ ...txForm, category: e.target.value })}
                    style={styles.input}
                  >
                    {(txForm.txType === 'Income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={styles.label}>Amount (GH₵) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    value={txForm.amount}
                    onChange={e => setTxForm({ ...txForm, amount: e.target.value })}
                    style={styles.input}
                    required
                  />
                </div>
              </div>

              <div style={styles.twoCol}>
                <div>
                  <label style={styles.label}>Member / Payee (Optional)</label>
                  <input
                    list="finance-member-options"
                    type="text"
                    placeholder="Type or pick member name"
                    value={txForm.memberName}
                    onChange={e => setTxForm({ ...txForm, memberName: e.target.value })}
                    style={styles.input}
                  />
                  <datalist id="finance-member-options">
                    {members.map(m => <option key={m.id} value={m.name} />)}
                  </datalist>
                </div>

                <div>
                  <label style={styles.label}>Payment Method</label>
                  <select
                    value={txForm.method}
                    onChange={e => setTxForm({ ...txForm, method: e.target.value })}
                    style={styles.input}
                  >
                    <option value="Cash">Cash</option>
                    <option value="Mobile Money">Mobile Money</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={styles.label}>Notes / Description (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="Add service details, receipt number, or note..."
                  value={txForm.notes}
                  onChange={e => setTxForm({ ...txForm, notes: e.target.value })}
                  style={styles.input}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button type="submit" disabled={saving} style={styles.blueBtn}>
                  {saving ? 'Saving...' : 'Save Transaction'}
                </button>
                <button type="button" onClick={() => setActiveTab('overview')} style={styles.blueOutlineBtn}>
                  Back to Overview
                </button>
              </div>
            </form>
          </div>
        )}

        {/* DEDICATED WORKSPACES: TITHES & OFFERINGS, PLEDGES & WELFARE, EXPENSES, REVERSALS & REPORTS/EXPORTS */}
        {['giving', 'pledges-welfare', 'expenses', 'reversals', 'reports'].includes(activeTab) && (
          <div style={styles.panelCard}>
            <div style={styles.rowBetween}>
              <div>
                <h3 style={styles.cardTitle}>
                  {activeTab === 'giving' && 'Tithes & Offerings'}
                  {activeTab === 'pledges-welfare' && 'Pledges, Welfare & Special Funds'}
                  {activeTab === 'expenses' && 'Church Expenses'}
                  {activeTab === 'reversals' && 'Reverted / Corrected Transactions'}
                  {activeTab === 'reports' && 'Financial Reports & Exports'}
                </h3>
                <p style={styles.subText}>
                  Click any transaction row to view full details, or click <strong>Revert</strong> if an entry was recorded in error.
                </p>
              </div>

              <div style={styles.headerActions}>
                <button
                  type="button"
                  onClick={() => downloadExcelSheet(`finance-${activeTab}`, `Finance ${activeTab} Statement`, exportHeaders, exportRows)}
                  style={styles.greenBtn}
                >
                  📊 Download Excel
                </button>
                <button
                  type="button"
                  onClick={() => downloadCsvFile(`finance-${activeTab}`, exportHeaders, exportRows)}
                  style={styles.blueOutlineBtn}
                >
                  📄 Download CSV
                </button>
                <button type="button" onClick={() => window.print()} style={styles.blueBtn}>
                  🖨️ Print PDF
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
              <input
                type="text"
                placeholder="Search by category, member, method, or notes..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{ ...styles.input, maxWidth: '300px' }}
              />
              <select
                value={categoryFilter}
                onChange={e => setCategoryFilter(e.target.value)}
                style={{ ...styles.input, maxWidth: '220px' }}
              >
                <option value="All">All Categories</option>
                {[...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES].map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Category</th>
                    <th style={styles.th}>Amount (GH₵)</th>
                    <th style={styles.th}>Member / Payee</th>
                    <th style={styles.th}>Method</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleTransactions.map(tx => (
                    <tr
                      key={tx.id}
                      onClick={() => setSelectedTxModal(tx)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td style={styles.td}>{tx.date}</td>
                      <td style={styles.td}>
                        <strong>{tx.category}</strong>
                      </td>
                      <td style={{ ...styles.td, fontWeight: 800, color: tx.type === 'Income' ? '#15803d' : '#dc2626' }}>
                        GH₵ {Number(tx.amount || 0).toFixed(2)}
                      </td>
                      <td style={styles.td}>{tx.memberName}</td>
                      <td style={styles.td}>{tx.method}</td>
                      <td style={styles.td}>
                        {tx.isReversal ? (
                          <span style={styles.revertBadge}>Reversal</span>
                        ) : tx.reverted ? (
                          <span style={styles.revertBadge}>Reverted</span>
                        ) : (
                          <span style={tx.type === 'Income' ? styles.incomeBadge : styles.expenseBadge}>
                            {tx.type}
                          </span>
                        )}
                      </td>
                      <td style={styles.td} onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => setSelectedTxModal(tx)}
                            style={styles.blueOutlineBtn}
                          >
                            Details
                          </button>
                          {!tx.isReversal && !tx.reverted && (
                            <button
                              type="button"
                              onClick={() => {
                                setRevertTargetTx(tx);
                                setRevertReason('');
                              }}
                              style={styles.revertBtn}
                            >
                              ↩ Revert
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {visibleTransactions.length === 0 && (
                    <tr>
                      <td colSpan="7" style={{ ...styles.td, textAlign: 'center', color: '#475569' }}>
                        No financial records match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* POP-UP 1: DETAILED TRANSACTION EXPLANATION MODAL */}
      {selectedTxModal && (
        <div style={styles.modalOverlay} onClick={() => setSelectedTxModal(null)}>
          <div style={styles.modalCard} onClick={e => e.stopPropagation()}>
            <div style={styles.rowBetween}>
              <h3 style={{ ...styles.cardTitle, margin: 0 }}>Transaction Details</h3>
              <button type="button" onClick={() => setSelectedTxModal(null)} style={styles.closeBtn}>✕</button>
            </div>

            <div style={styles.detailBox}>
              <p style={styles.detailParagraph}>
                <strong>Summary Explanation:</strong>{' '}
                {selectedTxModal.isReversal
                  ? 'This entry reverses an earlier mistake so church totals and graphs remain accurate.'
                  : selectedTxModal.type === 'Income'
                  ? `Recorded ${selectedTxModal.category} inflow of GH₵ ${Number(selectedTxModal.amount).toFixed(2)} received via ${selectedTxModal.method} from ${selectedTxModal.memberName} on ${selectedTxModal.date}.`
                  : `Recorded ${selectedTxModal.category} expense of GH₵ ${Number(selectedTxModal.amount).toFixed(2)} paid via ${selectedTxModal.method} (${selectedTxModal.memberName}) on ${selectedTxModal.date}.`}
              </p>

              <div style={styles.twoCol}>
                <div><strong>Reference ID:</strong> #{selectedTxModal.id}</div>
                <div><strong>Date:</strong> {selectedTxModal.date}</div>
                <div><strong>Type:</strong> {selectedTxModal.type}</div>
                <div><strong>Category:</strong> {selectedTxModal.category}</div>
                <div><strong>Amount:</strong> GH₵ {Number(selectedTxModal.amount || 0).toFixed(2)}</div>
                <div><strong>Member / Payee:</strong> {selectedTxModal.memberName}</div>
                <div><strong>Payment Method:</strong> {selectedTxModal.method}</div>
                <div>
                  <strong>Status:</strong>{' '}
                  {selectedTxModal.isReversal ? 'Reversal Entry' : selectedTxModal.reverted ? 'Reverted' : 'Active'}
                </div>
              </div>

              <div style={{ marginTop: '10px' }}>
                <strong>Notes:</strong> {selectedTxModal.notes || 'No extra notes recorded.'}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '14px', gap: '10px' }}>
              {!selectedTxModal.isReversal && !selectedTxModal.reverted && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedTxModal;
                    setSelectedTxModal(null);
                    setRevertTargetTx(target);
                    setRevertReason('');
                  }}
                  style={styles.revertBtn}
                >
                  ↩ Revert This Transaction
                </button>
              )}
              <button type="button" onClick={() => setSelectedTxModal(null)} style={styles.blueBtn}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP 2: REVERT / REVERSE TRANSACTION MODAL */}
      {revertTargetTx && (
        <div style={styles.modalOverlay} onClick={() => setRevertTargetTx(null)}>
          <div style={styles.modalCard} onClick={e => e.stopPropagation()}>
            <div style={styles.rowBetween}>
              <h3 style={{ ...styles.cardTitle, margin: 0 }}>Revert Mistaken Transaction</h3>
              <button type="button" onClick={() => setRevertTargetTx(null)} style={styles.closeBtn}>✕</button>
            </div>

            <p style={styles.subText}>
              You are reverting <strong>{revertTargetTx.category}</strong> of{' '}
              <strong>GH₵ {Number(revertTargetTx.amount).toFixed(2)}</strong> ({revertTargetTx.memberName}).
              This updates totals, graphs, and Admin Audits &amp; Control while keeping a full record of the correction.
            </p>

            <form onSubmit={handleConfirmRevert} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
              <label style={styles.label}>Reason for Reversal *</label>
              <textarea
                rows={3}
                required
                placeholder="e.g. Entered wrong amount or wrong member name"
                value={revertReason}
                onChange={e => setRevertReason(e.target.value)}
                style={styles.input}
              />

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button type="submit" style={styles.blueBtn}>Confirm Reversal</button>
                <button type="button" onClick={() => setRevertTargetTx(null)} style={styles.blueOutlineBtn}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const glassSurface = {
  backgroundImage: 'linear-gradient(155deg, rgba(255, 255, 255, 0.42) 0%, rgba(239, 246, 255, 0.28) 100%)',
  backdropFilter: 'blur(22px)',
  WebkitBackdropFilter: 'blur(22px)',
  borderWidth: '1.5px',
  borderStyle: 'solid',
  borderColor: 'rgba(255, 255, 255, 0.86)',
  boxShadow: 'inset 0 1.5px 2px rgba(255, 255, 255, 0.9), 0 14px 32px rgba(15, 23, 42, 0.1)'
};

const styles = {
  container: {
    position: 'relative',
    display: 'flex',
    minHeight: '100vh',
    backgroundColor: '#eff6ff',
    color: '#0f172a',
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    overflowX: 'hidden'
  },
  wallpaperBlurLayer: {
    position: 'fixed',
    inset: '-14px',
    backgroundImage: `url('${WALLPAPER_URL}')`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    filter: 'blur(6px)',
    transform: 'scale(1.04)',
    zIndex: 0,
    pointerEvents: 'none'
  },
  wallpaperTintLayer: {
    position: 'fixed',
    inset: 0,
    backgroundImage: 'linear-gradient(145deg, rgba(255, 255, 255, 0.56) 0%, rgba(219, 234, 254, 0.48) 55%, rgba(220, 252, 231, 0.46) 100%)',
    zIndex: 0,
    pointerEvents: 'none'
  },
  sidebar: {
    ...glassSurface,
    position: 'relative',
    zIndex: 1,
    width: '274px',
    margin: '14px 0 14px 14px',
    padding: '18px 12px',
    borderRadius: '26px',
    borderTopWidth: '4px',
    borderTopStyle: 'solid',
    borderTopColor: 'rgba(250, 204, 21, 0.92)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between'
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    paddingBottom: '12px',
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: 'rgba(255, 255, 255, 0.65)'
  },
  brandLogo: {
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    objectFit: 'cover',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: '#facc15'
  },
  brandText: {
    margin: 0,
    fontSize: '12px',
    fontWeight: 900,
    color: '#0f172a',
    letterSpacing: '0.02em'
  },
  yellowTag: {
    display: 'inline-block',
    marginTop: '3px',
    padding: '2px 9px',
    borderRadius: '999px',
    backgroundColor: 'rgba(250, 204, 21, 0.9)',
    color: '#0f172a',
    fontSize: '10px',
    fontWeight: 800
  },
  navGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    marginTop: '14px',
    flex: 1
  },
  navLabel: {
    fontSize: '10px',
    fontWeight: 800,
    color: '#1e3a8a',
    letterSpacing: '0.06em',
    padding: '4px 10px'
  },
  navBtn: {
    padding: '9px 14px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.58) 0%, rgba(224, 242, 254, 0.38) 100%)',
    backdropFilter: 'blur(12px)',
    color: '#0f172a',
    fontSize: '12px',
    fontWeight: 700,
    textAlign: 'left',
    cursor: 'pointer'
  },
  navActive: {
    padding: '9px 14px',
    borderRadius: '999px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: '#facc15',
    backgroundImage: 'linear-gradient(180deg, rgba(56, 189, 248, 0.9) 0%, rgba(29, 78, 216, 0.95) 100%)',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: 800,
    textAlign: 'left',
    cursor: 'pointer',
    boxShadow: '0 8px 20px rgba(29, 78, 216, 0.25)'
  },
  sidebarFooter: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    paddingTop: '10px',
    borderTopWidth: '1px',
    borderTopStyle: 'solid',
    borderTopColor: 'rgba(255, 255, 255, 0.65)'
  },
  blueOutlineBtn: {
    padding: '8px 14px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'rgba(147, 197, 253, 0.9)',
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
    color: '#1d4ed8',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer'
  },
  revertBtn: {
    padding: '6px 12px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#eab308',
    backgroundColor: 'rgba(254, 249, 195, 0.92)',
    color: '#854d0e',
    fontSize: '11px',
    fontWeight: 800,
    cursor: 'pointer'
  },
  logoutBtn: {
    padding: '8px 14px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#fecaca',
    backgroundColor: 'rgba(254, 242, 242, 0.72)',
    color: '#dc2626',
    fontSize: '12px',
    fontWeight: 700,
    textAlign: 'left',
    cursor: 'pointer'
  },
  mainContent: {
    position: 'relative',
    zIndex: 1,
    flex: 1,
    padding: '22px 26px',
    overflowY: 'auto'
  },
  header: {
    ...glassSurface,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    padding: '16px 22px',
    borderRadius: '22px',
    borderTopWidth: '4px',
    borderTopStyle: 'solid',
    borderTopColor: 'rgba(250, 204, 21, 0.92)',
    marginBottom: '16px'
  },
  churchBannerLabel: {
    fontSize: '11px',
    fontWeight: 900,
    color: '#1e3a8a',
    letterSpacing: '0.04em',
    marginBottom: '2px'
  },
  pageTitle: {
    margin: 0,
    fontSize: '22px',
    fontWeight: 800,
    color: '#0f172a'
  },
  subText: {
    margin: '4px 0 0',
    fontSize: '13px',
    color: '#334155'
  },
  headerActions: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
    alignItems: 'center'
  },
  yellowBtn: {
    padding: '9px 14px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#eab308',
    backgroundImage: 'linear-gradient(180deg, rgba(253, 224, 71, 0.92) 0%, rgba(250, 204, 21, 0.95) 100%)',
    color: '#0f172a',
    fontSize: '12px',
    fontWeight: 800,
    cursor: 'pointer'
  },
  greenBtn: {
    padding: '9px 14px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#4ade80',
    backgroundColor: 'rgba(220, 252, 231, 0.85)',
    color: '#15803d',
    fontSize: '12px',
    fontWeight: 800,
    cursor: 'pointer'
  },
  blueBtn: {
    padding: '9px 16px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'rgba(255, 255, 255, 0.6)',
    backgroundImage: 'linear-gradient(180deg, rgba(56, 189, 248, 0.9) 0%, rgba(29, 78, 216, 0.95) 100%)',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer'
  },
  syncBtn: {
    padding: '9px 14px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#4ade80',
    backgroundColor: 'rgba(220, 252, 231, 0.78)',
    color: '#14532d',
    fontSize: '12px',
    fontWeight: 800,
    cursor: 'pointer'
  },
  successBox: {
    backgroundColor: 'rgba(220, 252, 231, 0.88)',
    backdropFilter: 'blur(12px)',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#4ade80',
    color: '#14532d',
    padding: '12px 16px',
    borderRadius: '14px',
    fontSize: '13px',
    fontWeight: 700,
    marginBottom: '16px'
  },
  errorBox: {
    backgroundColor: 'rgba(254, 226, 226, 0.88)',
    backdropFilter: 'blur(12px)',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#f87171',
    color: '#991b1b',
    padding: '12px 16px',
    borderRadius: '14px',
    fontSize: '13px',
    fontWeight: 700,
    marginBottom: '16px'
  },
  stackSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px'
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
    gap: '14px'
  },
  kpiCard: {
    ...glassSurface,
    padding: '16px',
    borderRadius: '18px'
  },
  kpiLabel: {
    fontSize: '11px',
    fontWeight: 800,
    color: '#334155'
  },
  kpiValue: {
    margin: '6px 0 4px',
    fontSize: '23px',
    fontWeight: 900
  },
  kpiSub: {
    fontSize: '11px',
    color: '#475569'
  },
  chartGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '16px'
  },
  panelCard: {
    ...glassSurface,
    padding: '20px',
    borderRadius: '22px'
  },
  cardTitle: {
    margin: 0,
    fontSize: '16px',
    fontWeight: 800,
    color: '#0f172a'
  },
  emptyChartBox: {
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    color: '#475569',
    fontSize: '13px',
    padding: '16px',
    borderWidth: '1px',
    borderStyle: 'dashed',
    borderColor: 'rgba(59, 130, 246, 0.45)',
    borderRadius: '14px'
  },
  listStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    marginTop: '12px'
  },
  listRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 14px',
    borderRadius: '14px',
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    fontSize: '13px'
  },
  rankPill: {
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: '999px',
    backgroundColor: 'rgba(219, 234, 254, 0.9)',
    color: '#1d4ed8',
    fontSize: '11px',
    fontWeight: 800,
    marginRight: '6px'
  },
  incomeBadge: {
    padding: '3px 9px',
    borderRadius: '999px',
    backgroundColor: 'rgba(220, 252, 231, 0.9)',
    color: '#15803d',
    fontSize: '11px',
    fontWeight: 800
  },
  expenseBadge: {
    padding: '3px 9px',
    borderRadius: '999px',
    backgroundColor: 'rgba(254, 226, 226, 0.9)',
    color: '#dc2626',
    fontSize: '11px',
    fontWeight: 800
  },
  revertBadge: {
    padding: '3px 9px',
    borderRadius: '999px',
    backgroundColor: 'rgba(254, 240, 138, 0.92)',
    color: '#854d0e',
    fontSize: '11px',
    fontWeight: 800
  },
  formBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    maxWidth: '640px',
    marginTop: '14px'
  },
  twoCol: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
    gap: '12px'
  },
  label: {
    display: 'block',
    fontSize: '12px',
    fontWeight: 800,
    color: '#1e3a8a',
    marginBottom: '5px'
  },
  input: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: '12px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'rgba(255, 255, 255, 0.9)',
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    backdropFilter: 'blur(10px)',
    color: '#0f172a',
    fontSize: '13px',
    boxSizing: 'border-box'
  },
  rowBetween: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    marginBottom: '12px'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
    backdropFilter: 'blur(12px)'
  },
  th: {
    textAlign: 'left',
    padding: '10px 12px',
    backgroundColor: 'rgba(219, 234, 254, 0.85)',
    color: '#1e3a8a',
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: '#93c5fd'
  },
  td: {
    padding: '10px 12px',
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: 'rgba(255, 255, 255, 0.75)'
  },
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    backdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    zIndex: 1000
  },
  modalCard: {
    width: '100%',
    maxWidth: '540px',
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    backdropFilter: 'blur(22px)',
    borderRadius: '22px',
    padding: '22px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: '#facc15',
    boxShadow: '0 20px 50px rgba(15, 23, 42, 0.25)'
  },
  closeBtn: {
    border: 'none',
    backgroundColor: 'rgba(219, 234, 254, 0.88)',
    color: '#1e3a8a',
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    cursor: 'pointer',
    fontWeight: 800
  },
  detailBox: {
    marginTop: '12px',
    padding: '14px',
    borderRadius: '14px',
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'rgba(255, 255, 255, 0.9)',
    fontSize: '13px'
  },
  detailParagraph: {
    margin: '0 0 12px',
    paddingBottom: '10px',
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: 'rgba(37, 99, 235, 0.2)',
    color: '#0f172a',
    lineHeight: 1.45
  },
  loader: {
    minHeight: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
    fontSize: '17px',
    fontWeight: 800
  }
};