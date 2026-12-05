import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

const API_BASE = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;
const LOGO_URL = '/cop-logo.jpg';
const WALLPAPER_URL = '/bible-fellowship-bg.jpg';

export default function LeaderDashboard() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const userName = localStorage.getItem('userName') || 'Department Leader';
  const storedDeptName = localStorage.getItem('departmentName') || 'Assigned Ministry';

  const [activeTab, setActiveTab] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [roster, setRoster] = useState([]);
  const [kidsList, setKidsList] = useState([]);
  const [duesList, setDuesList] = useState([]);

  const [rosterSearch, setRosterSearch] = useState('');
  const [ageFilter, setAgeFilter] = useState('All');
  const [sessionIdInput, setSessionIdInput] = useState('');
  const [pickupCodeInput, setPickupCodeInput] = useState('');

  // Role assignment form
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [shiftSchedule, setShiftSchedule] = useState('');

  // Internal department dues form
  const [dueMemberId, setDueMemberId] = useState('');
  const [dueAmount, setDueAmount] = useState('');
  const [duePeriod, setDuePeriod] = useState('');
  const [dueNotes, setDueNotes] = useState('');

  // Scoped department SMS form
  const [smsMessage, setSmsMessage] = useState('');

  // Dynamic ministry notes & weekly action items
  const [ministryNotes, setMinistryNotes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('leader_ministry_notes') || '[]');
    } catch {
      return [];
    }
  });
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  const [statusBanner, setStatusBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [loading, setLoading] = useState(true);

  const authHeaders = useCallback(() => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  }), [token]);

  const fetchAllLeaderData = useCallback(async () => {
    if (!token) {
      navigate('/login', { replace: true });
      return;
    }
    setLoading(true);
    setErrorBanner('');

    try {
      const [dashRes, rosterRes, kidsRes, duesRes] = await Promise.all([
        fetch(`${API_BASE}/leader/dashboard`, { headers: authHeaders() }),
        fetch(`${API_BASE}/leader/roster`, { headers: authHeaders() }),
        fetch(`${API_BASE}/leader/kids`, { headers: authHeaders() }),
        fetch(`${API_BASE}/leader/dues`, { headers: authHeaders() })
      ]);

      const dashData = await dashRes.json().catch(() => ({}));
      if (!dashRes.ok) {
        throw new Error(dashData.error || 'Failed to load leader dashboard');
      }

      setDashboard(dashData);
      if (rosterRes.ok) setRoster(await rosterRes.json());
      if (kidsRes.ok) setKidsList(await kidsRes.json());
      if (duesRes.ok) setDuesList(await duesRes.json());
    } catch (err) {
      setErrorBanner(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, navigate, authHeaders]);

  useEffect(() => {
    fetchAllLeaderData();
  }, [fetchAllLeaderData]);

  useEffect(() => {
    localStorage.setItem('leader_ministry_notes', JSON.stringify(ministryNotes));
  }, [ministryNotes]);

  const notify = (msg) => {
    setErrorBanner('');
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(''), 4000);
  };

  const showErr = (msg) => {
    setStatusBanner('');
    setErrorBanner(msg);
    setTimeout(() => setErrorBanner(''), 4500);
  };

  const handleAssignRole = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/leader/roster/role`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          user_id: Number(selectedMemberId),
          role_title: roleTitle,
          shift_schedule: shiftSchedule
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to assign role');
      setRoleTitle('');
      setShiftSchedule('');
      notify(`${data.message}`);
      fetchAllLeaderData();
    } catch (err) {
      showErr(err.message);
    }
  };

  const handleMarkAttendance = async (targetUserId, bracket = 'Adult', isKids = false) => {
    if (!sessionIdInput) {
      showErr('Enter an active Attendance Session ID first (e.g., 1).');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/leader/attendance`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          session_id: Number(sessionIdInput),
          user_id: targetUserId,
          age_bracket: bracket,
          is_kids_checkin: isKids
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Attendance failed');
      notify(`${data.message}`);
    } catch (err) {
      showErr(err.message);
    }
  };

  const handleVerifyPickup = async (childId, childName) => {
    try {
      const res = await fetch(`${API_BASE}/leader/kids/pickup`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          child_user_id: childId,
          pickup_code: pickupCodeInput.trim() || undefined
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not verify pickup');
      notify(data.message || `Safe pickup verified for ${childName}!`);
      setPickupCodeInput('');
    } catch (err) {
      showErr(err.message);
    }
  };

  const handleRecordDue = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/leader/dues`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          user_id: Number(dueMemberId),
          amount: parseFloat(dueAmount),
          period_label: duePeriod,
          notes: dueNotes
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record due');
      setDueAmount('');
      setDuePeriod('');
      setDueNotes('');
      notify('Internal department due recorded!');
      fetchAllLeaderData();
    } catch (err) {
      showErr(err.message);
    }
  };

  const handleSendDeptSms = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/leader/sms`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ message_body: smsMessage })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send SMS');
      setSmsMessage('');
      notify(`${data.message}`);
    } catch (err) {
      showErr(err.message);
    }
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteBody.trim()) return;
    const entry = {
      id: Date.now(),
      title: noteTitle.trim(),
      body: noteBody.trim(),
      createdAt: new Date().toLocaleDateString()
    };
    setMinistryNotes(prev => [entry, ...prev]);
    setNoteTitle('');
    setNoteBody('');
    notify('Ministry note saved!');
  };

  const handleDeleteNote = (id) => {
    setMinistryNotes(prev => prev.filter(n => n.id !== id));
    notify('Ministry note removed.');
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login', { replace: true });
  };

  const filteredRoster = roster.filter(m => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(m.name || '').toLowerCase().includes(q) ||
      String(m.member_code || '').toLowerCase().includes(q) ||
      String(m.internal_role || '').toLowerCase().includes(q)
    );
  });

  const filteredKids = ageFilter === 'All'
    ? kidsList
    : kidsList.filter(k => k.age_bracket === ageFilter);

  const deptName = dashboard?.department?.name || storedDeptName;
  const kpis = dashboard?.kpis || {
    activeGroupSize: 0,
    lastServiceTurnoutPct: 0,
    upcomingBirthdaysCount: 0,
    consecutiveAbsenteesCount: 0,
    internalDuesCollected: 0
  };

  const navTabs = [
    { id: 'overview', label: '📊 Overview & Alerts' },
    { id: 'roster', label: '👥 Roster & Roles' },
    { id: 'kids', label: "🧸 Children's Check-In" },
    { id: 'dues', label: '💳 Department Dues' },
    { id: 'sms', label: '📲 Team SMS' },
    { id: 'notes', label: '📝 Ministry Notes' }
  ];

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        {/* Top Header */}
        <header style={styles.header}>
          <div style={styles.brandHeaderLeft}>
            <img src={LOGO_URL} alt="The Church of Pentecost Logo" style={styles.logo} />
            <div>
              <div style={styles.churchTitle}>THE CHURCH OF PENTECOST, AOWC</div>
              <span style={styles.pill}>🧭 Department Leader Portal • {deptName}</span>
              <h1 style={styles.heading}>Welcome, {userName} 👋</h1>
              <p style={styles.subtext}>
                Scoped to {deptName} — roster, attendance, safe check-ins, internal dues, SMS &amp; notes.
              </p>
            </div>
          </div>
          <button type="button" onClick={handleLogout} style={styles.logoutBtn}>
            Sign Out
          </button>
        </header>

        {statusBanner && <div style={styles.successBox}>✅ {statusBanner}</div>}
        {errorBanner && <div style={styles.errorBox}>⚠️ {errorBanner}</div>}

        {/* Navigation Tabs */}
        <nav style={styles.tabRow}>
          {navTabs.map(tab => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  ...styles.tabBtn,
                  backgroundImage: isSelected
                    ? 'linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%)'
                    : 'linear-gradient(180deg, rgba(255, 255, 255, 0.72) 0%, rgba(239, 246, 255, 0.52) 100%)',
                  borderWidth: isSelected ? '1.5px' : '1px',
                  borderStyle: 'solid',
                  borderColor: isSelected ? '#facc15' : 'rgba(255, 255, 255, 0.85)',
                  color: isSelected ? '#ffffff' : '#0f172a',
                  fontWeight: isSelected ? 800 : 700
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {loading ? (
          <div style={styles.glassCard}>Loading scoped ministry workspace... ⚡</div>
        ) : (
          <>
            {/* KPI Strip */}
            <section style={styles.kpiGrid}>
              <div style={{ ...styles.kpiCard, borderTopWidth: '4px', borderTopStyle: 'solid', borderTopColor: '#1d4ed8' }}>
                <div style={styles.kpiLabel}>Active Unit Size</div>
                <div style={{ ...styles.kpiValue, color: '#1e3a8a' }}>{kpis.activeGroupSize}</div>
              </div>
              <div style={{ ...styles.kpiCard, borderTopWidth: '4px', borderTopStyle: 'solid', borderTopColor: '#eab308' }}>
                <div style={styles.kpiLabel}>Last Service Turnout</div>
                <div style={{ ...styles.kpiValue, color: '#a16207' }}>{kpis.lastServiceTurnoutPct}%</div>
              </div>
              <div style={{ ...styles.kpiCard, borderTopWidth: '4px', borderTopStyle: 'solid', borderTopColor: '#16a34a' }}>
                <div style={styles.kpiLabel}>Upcoming Birthdays (30d)</div>
                <div style={{ ...styles.kpiValue, color: '#15803d' }}>{kpis.upcomingBirthdaysCount} 🎂</div>
              </div>
              <div style={{ ...styles.kpiCard, borderTopWidth: '4px', borderTopStyle: 'solid', borderTopColor: '#1d4ed8' }}>
                <div style={styles.kpiLabel}>3x Consecutive Absentees</div>
                <div style={{ ...styles.kpiValue, color: kpis.consecutiveAbsenteesCount > 0 ? '#b91c1c' : '#15803d' }}>
                  {kpis.consecutiveAbsenteesCount}
                </div>
              </div>
              <div style={{ ...styles.kpiCard, borderTopWidth: '4px', borderTopStyle: 'solid', borderTopColor: '#16a34a' }}>
                <div style={styles.kpiLabel}>Internal Unit Dues</div>
                <div style={{ ...styles.kpiValue, color: '#15803d' }}>GH₵ {Number(kpis.internalDuesCollected).toFixed(2)}</div>
              </div>
            </section>

            {/* Session ID Helper Bar for Attendance */}
            <div style={styles.sessionBar}>
              <span style={{ color: '#1e3a8a', fontSize: '13px', fontWeight: 800 }}>
                🎟️ Active Attendance Session ID:
              </span>
              <input
                type="number"
                placeholder="Session ID (e.g. 1)"
                value={sessionIdInput}
                onChange={e => setSessionIdInput(e.target.value)}
                style={styles.smallInput}
              />
              <span style={{ color: '#334155', fontSize: '12px', fontWeight: 600 }}>
                Enter the session ID generated in Admin QR Check-In to mark present members/kids.
              </span>
            </div>

            {/* TAB 1: OVERVIEW & ALERTS */}
            {activeTab === 'overview' && (
              <div style={styles.twoCol}>
                <div style={styles.glassCard}>
                  <h3 style={styles.cardTitle}>🚨 Consecutive Absence Follow-Up (3+ Missed)</h3>
                  {dashboard?.consecutiveAbsentees?.length > 0 ? (
                    <ul style={styles.list}>
                      {dashboard.consecutiveAbsentees.map(person => (
                        <li key={person.id} style={styles.listItem}>
                          <div>
                            <strong>{person.name}</strong>{' '}
                            <span style={styles.muted}>({person.member_code || `ID #${person.id}`})</span>
                          </div>
                          <span style={styles.muted}>{person.phone || 'No phone'}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p style={styles.muted}>No team members have missed 3 consecutive services 🎉</p>
                  )}
                </div>

                <div style={styles.glassCard}>
                  <h3 style={styles.cardTitle}>🎂 Upcoming Unit Birthdays</h3>
                  {dashboard?.upcomingBirthdays?.length > 0 ? (
                    <ul style={styles.list}>
                      {dashboard.upcomingBirthdays.map(b => (
                        <li key={b.id} style={styles.listItem}>
                          <strong>{b.name}</strong>
                          <span style={styles.yellowBadge}>{b.birthday_label}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p style={styles.muted}>No upcoming birthdays in this unit over the next 30 days.</p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: SCOPED ROSTER & GROUP ROLES */}
            {activeTab === 'roster' && (
              <div style={styles.twoCol}>
                <div style={styles.glassCard}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                    <h3 style={{ ...styles.cardTitle, margin: 0 }}>👥 Department Roster ({filteredRoster.length})</h3>
                    <input
                      type="text"
                      placeholder="Search member or role..."
                      value={rosterSearch}
                      onChange={e => setRosterSearch(e.target.value)}
                      style={{ ...styles.input, padding: '7px 12px', fontSize: '12px', width: '190px' }}
                    />
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={styles.table}>
                      <thead>
                        <tr>
                          <th style={styles.th}>Member</th>
                          <th style={styles.th}>Group Role / Shift</th>
                          <th style={styles.th}>Phone</th>
                          <th style={styles.th}>Attendance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredRoster.map(m => (
                          <tr key={m.id}>
                            <td style={styles.td}>
                              <div><strong>{m.name}</strong></div>
                              <div style={styles.muted}>{m.member_code || 'Member'}</div>
                            </td>
                            <td style={styles.td}>
                              {m.internal_role ? (
                                <span style={styles.blueBadge}>
                                  {m.internal_role} {m.shift_schedule ? `• ${m.shift_schedule}` : ''}
                                </span>
                              ) : (
                                <span style={styles.muted}>Unassigned</span>
                              )}
                            </td>
                            <td style={styles.td}>{m.phone || '—'}</td>
                            <td style={styles.td}>
                              <button
                                type="button"
                                onClick={() => handleMarkAttendance(m.id, 'Adult', false)}
                                style={styles.miniBtn}
                              >
                                + Present
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div style={styles.glassCard}>
                  <h3 style={styles.cardTitle}>🛠️ Assign Group Duty / Shift</h3>
                  <form onSubmit={handleAssignRole} style={styles.formStack}>
                    <label style={styles.label}>Select Unit Member</label>
                    <select
                      value={selectedMemberId}
                      onChange={e => setSelectedMemberId(e.target.value)}
                      required
                      style={styles.input}
                    >
                      <option value="">Choose member...</option>
                      {roster.map(m => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>

                    <label style={styles.label}>Role / Duty Title</label>
                    <input
                      type="text"
                      placeholder="e.g., Head Usher, Camera 1, Alto Lead"
                      value={roleTitle}
                      onChange={e => setRoleTitle(e.target.value)}
                      required
                      style={styles.input}
                    />

                    <label style={styles.label}>Shift / Schedule (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g., 1st Service • Sundays"
                      value={shiftSchedule}
                      onChange={e => setShiftSchedule(e.target.value)}
                      style={styles.input}
                    />

                    <button type="submit" style={styles.primaryBtn}>Save Group Role ✨</button>
                  </form>
                </div>
              </div>
            )}

            {/* TAB 3: CHILDREN'S MINISTRY AGE BRACKETS & SAFE PICKUP */}
            {activeTab === 'kids' && (
              <div style={styles.glassCard}>
                <div style={styles.kidsTopRow}>
                  <h3 style={{ ...styles.cardTitle, margin: 0 }}>🧸 Children&apos;s Ministry Age-Bracket Check-In</h3>
                  <div style={styles.filterGroup}>
                    {['All', '0-2', '3-5', '6-12', '13-17'].map(bracket => {
                      const activeChip = ageFilter === bracket;
                      return (
                        <button
                          key={bracket}
                          type="button"
                          onClick={() => setAgeFilter(bracket)}
                          style={{
                            ...styles.chipBtn,
                            backgroundImage: activeChip
                              ? 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)'
                              : 'none',
                            backgroundColor: activeChip ? '#15803d' : 'rgba(255, 255, 255, 0.72)',
                            borderWidth: '1px',
                            borderStyle: 'solid',
                            borderColor: activeChip ? '#facc15' : 'rgba(59, 130, 246, 0.3)',
                            color: activeChip ? '#ffffff' : '#0f172a',
                            fontWeight: activeChip ? 800 : 700
                          }}
                        >
                          {bracket === 'All' ? 'All Ages' : `${bracket} yrs`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '14px', maxWidth: '420px' }}>
                  <input
                    type="text"
                    placeholder="Pickup verification code (optional)..."
                    value={pickupCodeInput}
                    onChange={e => setPickupCodeInput(e.target.value)}
                    style={{ ...styles.input, flex: 1, minWidth: '200px' }}
                  />
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Child</th>
                        <th style={styles.th}>Age Bracket</th>
                        <th style={styles.th}>Linked Parent / Guardian</th>
                        <th style={styles.th}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredKids.map(child => (
                        <tr key={child.id}>
                          <td style={styles.td}>
                            <strong>{child.name}</strong>{' '}
                            <span style={styles.muted}>({child.age ?? '?'} yrs)</span>
                          </td>
                          <td style={styles.td}>
                            <span style={styles.greenBadge}>{child.age_bracket || 'Unassigned'}</span>
                          </td>
                          <td style={styles.td}>
                            {child.guardian_name ? (
                              <div>
                                <div>{child.guardian_name} ({child.relationship_role})</div>
                                <div style={styles.muted}>{child.guardian_phone || 'No contact'}</div>
                              </div>
                            ) : (
                              <span style={styles.muted}>Link household in Admin</span>
                            )}
                          </td>
                          <td style={styles.td}>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                onClick={() => handleMarkAttendance(child.id, child.age_bracket || '6-12', true)}
                                style={styles.miniBtn}
                              >
                                Check In
                              </button>
                              <button
                                type="button"
                                onClick={() => handleVerifyPickup(child.id, child.name)}
                                style={styles.yellowMiniBtn}
                              >
                                Verify Pickup
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 4: INTERNAL DEPARTMENT DUES */}
            {activeTab === 'dues' && (
              <div style={styles.twoCol}>
                <div style={styles.glassCard}>
                  <h3 style={styles.cardTitle}>💳 Record Internal Department Dues</h3>
                  <form onSubmit={handleRecordDue} style={styles.formStack}>
                    <select
                      value={dueMemberId}
                      onChange={e => setDueMemberId(e.target.value)}
                      required
                      style={styles.input}
                    >
                      <option value="">Select unit member...</option>
                      {roster.map(m => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Amount (GH₵)"
                      value={dueAmount}
                      onChange={e => setDueAmount(e.target.value)}
                      required
                      style={styles.input}
                    />
                    <input
                      type="text"
                      placeholder="Period (e.g., November 2026)"
                      value={duePeriod}
                      onChange={e => setDuePeriod(e.target.value)}
                      style={styles.input}
                    />
                    <input
                      type="text"
                      placeholder="Notes (optional)"
                      value={dueNotes}
                      onChange={e => setDueNotes(e.target.value)}
                      style={styles.input}
                    />
                    <button type="submit" style={styles.primaryBtn}>Record Unit Due</button>
                  </form>
                </div>

                <div style={styles.glassCard}>
                  <h3 style={styles.cardTitle}>🧾 Recent Unit Dues Ledger ({duesList.length})</h3>
                  {duesList.length > 0 ? (
                    <ul style={styles.list}>
                      {duesList.slice(0, 12).map(d => (
                        <li key={d.id} style={styles.listItem}>
                          <span><strong>{d.member_name}</strong> • {d.period_label || d.payment_date}</span>
                          <span style={{ color: '#15803d', fontWeight: 800 }}>
                            GH₵ {Number(d.amount).toFixed(2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p style={styles.muted}>No unit dues recorded yet.</p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: TARGETED DEPARTMENT SMS */}
            {activeTab === 'sms' && (
              <div style={styles.glassCard}>
                <h3 style={styles.cardTitle}>📲 Send SMS to {deptName}</h3>
                <p style={styles.muted}>
                  Dispatches a targeted SMS solely to active members in {deptName}.
                </p>
                <form onSubmit={handleSendDeptSms} style={{ ...styles.formStack, marginTop: '12px', maxWidth: '640px' }}>
                  <textarea
                    rows={5}
                    placeholder={`Write a reminder or rehearsal update for ${deptName}...`}
                    value={smsMessage}
                    onChange={e => setSmsMessage(e.target.value)}
                    required
                    style={{ ...styles.input, resize: 'vertical' }}
                  />
                  <button type="submit" style={styles.yellowBtn}>Broadcast Unit SMS 🚀</button>
                </form>
              </div>
            )}

            {/* TAB 6: DYNAMIC MINISTRY NOTES & ACTION ITEMS */}
            {activeTab === 'notes' && (
              <div style={styles.twoCol}>
                <div style={styles.glassCard}>
                  <h3 style={styles.cardTitle}>📝 Add Ministry Note / Action Plan</h3>
                  <form onSubmit={handleAddNote} style={styles.formStack}>
                    <input
                      type="text"
                      placeholder="Topic or meeting title..."
                      value={noteTitle}
                      onChange={e => setNoteTitle(e.target.value)}
                      required
                      style={styles.input}
                    />
                    <textarea
                      rows={4}
                      placeholder="Write rehearsal plans, follow-up notes, or ministry goals..."
                      value={noteBody}
                      onChange={e => setNoteBody(e.target.value)}
                      required
                      style={{ ...styles.input, resize: 'vertical' }}
                    />
                    <button type="submit" style={styles.primaryBtn}>Save Ministry Note</button>
                  </form>
                </div>

                <div style={styles.glassCard}>
                  <h3 style={styles.cardTitle}>📌 Saved Ministry Notes ({ministryNotes.length})</h3>
                  {ministryNotes.length > 0 ? (
                    <ul style={styles.list}>
                      {ministryNotes.map(n => (
                        <li key={n.id} style={{ ...styles.listItem, alignItems: 'flex-start', gap: '12px' }}>
                          <div>
                            <strong>{n.title}</strong>
                            <div style={styles.muted}>{n.createdAt}</div>
                            <p style={{ margin: '6px 0 0', fontSize: '13px', color: '#0f172a' }}>{n.body}</p>
                          </div>
                          <button type="button" onClick={() => handleDeleteNote(n.id)} style={styles.deleteMiniBtn}>
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p style={styles.muted}>No ministry notes added yet.</p>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const glassSurface = {
  backgroundImage: 'linear-gradient(155deg, rgba(255, 255, 255, 0.56) 0%, rgba(239, 246, 255, 0.42) 100%)',
  backdropFilter: 'blur(18px)',
  WebkitBackdropFilter: 'blur(18px)',
  borderWidth: '1.5px',
  borderStyle: 'solid',
  borderColor: 'rgba(255, 255, 255, 0.88)',
  boxShadow: 'inset 0 1px 2px rgba(255, 255, 255, 0.9), 0 12px 28px rgba(15, 23, 42, 0.1)'
};

const styles = {
  page: {
    minHeight: '100vh',
    backgroundColor: '#eff6ff',
    backgroundImage: `linear-gradient(145deg, rgba(255, 255, 255, 0.42) 0%, rgba(219, 234, 254, 0.36) 55%, rgba(220, 252, 231, 0.34) 100%), url('${WALLPAPER_URL}')`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundAttachment: 'fixed',
    color: '#0f172a',
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    padding: '26px 20px'
  },
  container: {
    maxWidth: '1180px',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '18px'
  },
  header: {
    ...glassSurface,
    borderRadius: '22px',
    borderTopWidth: '4px',
    borderTopStyle: 'solid',
    borderTopColor: '#facc15',
    padding: '20px 24px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '16px',
    flexWrap: 'wrap'
  },
  brandHeaderLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    flexWrap: 'wrap'
  },
  logo: {
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    objectFit: 'cover',
    borderWidth: '2.5px',
    borderStyle: 'solid',
    borderColor: '#facc15',
    boxShadow: '0 6px 16px rgba(29, 78, 216, 0.2)'
  },
  churchTitle: {
    fontSize: '13px',
    fontWeight: 900,
    color: '#1e3a8a',
    letterSpacing: '0.04em',
    marginBottom: '4px'
  },
  pill: {
    display: 'inline-block',
    padding: '4px 12px',
    borderRadius: '999px',
    backgroundColor: 'rgba(220, 252, 231, 0.88)',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#86efac',
    color: '#14532d',
    fontSize: '11px',
    fontWeight: 800,
    marginBottom: '6px'
  },
  heading: {
    margin: '0 0 4px 0',
    fontSize: '24px',
    fontWeight: 800,
    color: '#0f172a'
  },
  subtext: {
    margin: 0,
    color: '#334155',
    fontSize: '13px',
    fontWeight: 500
  },
  logoutBtn: {
    padding: '10px 18px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#fecaca',
    backgroundColor: 'rgba(254, 242, 242, 0.88)',
    color: '#dc2626',
    cursor: 'pointer',
    fontWeight: 800,
    fontSize: '12px'
  },
  tabRow: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap'
  },
  tabBtn: {
    padding: '10px 18px',
    borderRadius: '999px',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    cursor: 'pointer',
    fontSize: '12px'
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
    gap: '14px'
  },
  kpiCard: {
    ...glassSurface,
    padding: '18px',
    borderRadius: '18px'
  },
  kpiLabel: {
    color: '#334155',
    fontSize: '11px',
    fontWeight: 800,
    textTransform: 'uppercase',
    marginBottom: '6px'
  },
  kpiValue: {
    fontSize: '22px',
    fontWeight: 900
  },
  sessionBar: {
    ...glassSurface,
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flexWrap: 'wrap',
    padding: '12px 18px',
    borderRadius: '16px',
    borderWidth: '1.5px',
    borderStyle: 'solid',
    borderColor: 'rgba(250, 204, 21, 0.85)'
  },
  smallInput: {
    padding: '8px 12px',
    borderRadius: '12px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'rgba(59, 130, 246, 0.35)',
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    color: '#0f172a',
    fontWeight: 700,
    width: '145px'
  },
  twoCol: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
    gap: '18px'
  },
  glassCard: {
    ...glassSurface,
    padding: '22px',
    borderRadius: '20px'
  },
  cardTitle: {
    margin: '0 0 14px 0',
    fontSize: '16px',
    fontWeight: 800,
    color: '#0f172a'
  },
  list: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  listItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '11px 14px',
    borderRadius: '14px',
    backgroundColor: 'rgba(255, 255, 255, 0.48)',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'rgba(255, 255, 255, 0.72)',
    fontSize: '13px'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px'
  },
  th: {
    textAlign: 'left',
    padding: '10px 8px',
    color: '#1e3a8a',
    fontWeight: 800,
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: 'rgba(59, 130, 246, 0.25)'
  },
  td: {
    padding: '10px 8px',
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: 'rgba(255, 255, 255, 0.55)'
  },
  formStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  label: {
    fontSize: '12px',
    color: '#1e3a8a',
    fontWeight: 800
  },
  input: {
    padding: '11px 14px',
    borderRadius: '12px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'rgba(59, 130, 246, 0.35)',
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    color: '#0f172a',
    fontSize: '13px',
    fontWeight: 600,
    boxSizing: 'border-box'
  },
  primaryBtn: {
    padding: '11px 18px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#facc15',
    backgroundImage: 'linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%)',
    color: '#ffffff',
    fontWeight: 800,
    fontSize: '13px',
    cursor: 'pointer'
  },
  yellowBtn: {
    padding: '11px 18px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#eab308',
    backgroundImage: 'linear-gradient(180deg, #fde047 0%, #facc15 100%)',
    color: '#0f172a',
    fontWeight: 800,
    fontSize: '13px',
    cursor: 'pointer'
  },
  miniBtn: {
    padding: '6px 12px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#4ade80',
    backgroundColor: 'rgba(220, 252, 231, 0.9)',
    color: '#14532d',
    fontSize: '12px',
    fontWeight: 800,
    cursor: 'pointer'
  },
  yellowMiniBtn: {
    padding: '6px 12px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#eab308',
    backgroundColor: 'rgba(254, 249, 195, 0.92)',
    color: '#854d0e',
    fontSize: '12px',
    fontWeight: 800,
    cursor: 'pointer'
  },
  deleteMiniBtn: {
    padding: '5px 10px',
    borderRadius: '999px',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#fca5a5',
    backgroundColor: 'rgba(254, 226, 226, 0.88)',
    color: '#b91c1c',
    fontSize: '11px',
    fontWeight: 700,
    cursor: 'pointer'
  },
  kidsTopRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    marginBottom: '14px'
  },
  filterGroup: {
    display: 'flex',
    gap: '6px',
    flexWrap: 'wrap'
  },
  chipBtn: {
    padding: '6px 12px',
    borderRadius: '999px',
    fontSize: '12px',
    cursor: 'pointer'
  },
  blueBadge: {
    padding: '4px 10px',
    borderRadius: '999px',
    backgroundColor: 'rgba(219, 234, 254, 0.9)',
    color: '#1e40af',
    fontSize: '11px',
    fontWeight: 800
  },
  greenBadge: {
    padding: '4px 10px',
    borderRadius: '999px',
    backgroundColor: 'rgba(220, 252, 231, 0.9)',
    color: '#15803d',
    fontSize: '11px',
    fontWeight: 800
  },
  yellowBadge: {
    padding: '4px 10px',
    borderRadius: '999px',
    backgroundColor: '#facc15',
    color: '#0f172a',
    fontSize: '11px',
    fontWeight: 800
  },
  muted: {
    color: '#475569',
    fontSize: '12px'
  },
  successBox: {
    padding: '12px 16px',
    borderRadius: '14px',
    backgroundColor: 'rgba(220, 252, 231, 0.9)',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#4ade80',
    color: '#14532d',
    fontSize: '13px',
    fontWeight: 700
  },
  errorBox: {
    padding: '12px 16px',
    borderRadius: '14px',
    backgroundColor: 'rgba(254, 226, 226, 0.9)',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: '#fca5a5',
    color: '#b91c1c',
    fontSize: '13px',
    fontWeight: 700
  }
};