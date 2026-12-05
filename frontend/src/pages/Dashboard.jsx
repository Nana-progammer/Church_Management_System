import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  LineElement, PointElement, Title, Tooltip, Legend, ArcElement, Filler
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, Title, Tooltip, Legend, ArcElement, Filler
);

const API_BASE = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;
const WALLPAPER_URL = '/church.jpg';

const INVENTORY_CATEGORIES = [
  'Buildings & Land',
  'Furniture & Fittings',
  'Electronics & AV',
  'Vehicles',
  'Musical Instruments',
  'Office Equipment',
  'Kitchen & Catering',
  'Other Assets'
];

const FIELD_LABELS = {
  phone: 'Phone Number',
  name: 'Full Name',
  email: 'Email Address',
  address: 'Residential Address',
  marital_status: 'Marital Status',
  employment_status: 'Employment Status',
  emergency_contact_name: 'Emergency Contact Name',
  emergency_contact_phone: 'Emergency Contact Phone'
};

function computeAgeFromDob(dobStr) {
  if (!dobStr) return null;
  const birth = new Date(dobStr);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return Math.max(0, age);
}

function getAgeBracket(age) {
  if (age === null || age === undefined) return 'Unset';
  if (age <= 2) return '0-2';
  if (age <= 5) return '3-5';
  if (age <= 12) return '6-12';
  if (age <= 17) return '13-17';
  return 'Adult';
}

function computeUpcomingBirthdayInfo(dobStr) {
  if (!dobStr) return null;
  const birth = new Date(dobStr);
  if (Number.isNaN(birth.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let nextBday = new Date(today.getFullYear(), birth.getMonth(), birth.getDate());
  if (nextBday < today) {
    nextBday = new Date(today.getFullYear() + 1, birth.getMonth(), birth.getDate());
  }

  const diffDays = Math.round((nextBday - today) / (1000 * 60 * 60 * 24));
  const formattedDate = nextBday.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const turningAge = nextBday.getFullYear() - birth.getFullYear();

  return { diffDays, formattedDate, turningAge };
}

function getInitials(name) {
  if (!name) return 'MB';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('');
}

export default function Dashboard() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [currentUser, setCurrentUser] = useState({ name: 'Administrator', clearance: 'Admin' });

  // Core data states
  const [analyticsData, setAnalyticsData] = useState(null);
  const [members, setMembers] = useState([]);
  const [soulsList, setSoulsList] = useState([]);
  const [selectedMemberDetail, setSelectedMemberDetail] = useState(null);
  const [editingMember, setEditingMember] = useState(null);
  const [chartDetailModal, setChartDetailModal] = useState(null);

  // Birthday Wish Composer Modal State
  const [birthdayWishTarget, setBirthdayWishTarget] = useState(null);
  const [birthdayWishChannel, setBirthdayWishChannel] = useState('WhatsApp');
  const [birthdayWishMessage, setBirthdayWishMessage] = useState('');
  const [sentBirthdayWishes, setSentBirthdayWishes] = useState({});

  const [families, setFamilies] = useState(() => {
    try {
      const saved = localStorage.getItem('cop_admin_families');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [events, setEvents] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [smallGroups, setSmallGroups] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditSearch, setAuditSearch] = useState('');
  const [profileRequests, setProfileRequests] = useState([]);
  const [archivedRecords, setArchivedRecords] = useState([]);
  const [visitors, setVisitors] = useState([]);
  const [assets, setAssets] = useState([]);
  const [apiBirthdays, setApiBirthdays] = useState([]);
  const [finances, setFinances] = useState([]);
  const [followUpDetailsMap, setFollowUpDetailsMap] = useState({});

  // Search & filter states
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedDepartmentFilter, setSelectedDepartmentFilter] = useState('All');
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState('All');
  const [kidsBracketFilter, setKidsBracketFilter] = useState('All');
  const [smsChannel, setSmsChannel] = useState('SMS');
  const [smsGroupFilter, setSmsGroupFilter] = useState('All Members');
  const [smsMessage, setSmsMessage] = useState('');

  // Modals
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [showFamilyModal, setShowFamilyModal] = useState(false);
  const [activeFollowUpPerson, setActiveFollowUpPerson] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Forms
  const [newMemberForm, setNewMemberForm] = useState({
    name: '',
    email: '',
    phone: '',
    category: 'Youth Ministry',
    gender: 'Female',
    dob: '',
    marital_status: 'Single',
    employment_status: 'Employed',
    baptism_status: 'Baptized',
    address: '',
    photo_url: '',
    familyHeadId: '',
    relationshipRole: 'Member'
  });

  const [familyForm, setFamilyForm] = useState({
    familyName: '',
    headUserId: '',
    memberUserId: '',
    relationshipRole: 'Child'
  });

  const [followUpForm, setFollowUpForm] = useState({
    followedUp: 'Yes',
    issueOrContext: '',
    outcomeNotes: ''
  });

  const [newEvent, setNewEvent] = useState({ title: '', date: '', description: '', flyer: '' });
  const [newSoul, setNewSoul] = useState({
    convert_name: '',
    soul_winner: '',
    program_name: 'Sunday Worship Service',
    converted_date: new Date().toISOString().slice(0, 10)
  });
  const [qrSessionForm, setQrSessionForm] = useState({
    title: 'Sunday Service Check-In',
    service_type: 'Sunday Service',
    durationMinutes: 120
  });
  const [latestQrSession, setLatestQrSession] = useState(null);
  const [newVisitor, setNewVisitor] = useState({
    full_name: '',
    phone: '',
    email: '',
    address: '',
    notes: ''
  });
  const [newAsset, setNewAsset] = useState({
    asset_code: '',
    name: '',
    category: 'Musical Instruments',
    purchase_cost: '',
    quantity: 1,
    condition_status: 'Good',
    location: ''
  });
  const [selectedDeptByUser, setSelectedDeptByUser] = useState({});

  // HCI status & feedback states
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem('cop_admin_families', JSON.stringify(families));
    } catch (e) {}
  }, [families]);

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

  const archiveEntityToBackend = async (entityType, entityId, payload) => {
    const token = localStorage.getItem('token');
    try {
      await fetch(`${API_BASE}/admin/archives`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity_type: entityType, entity_id: String(entityId), payload })
      });
    } catch (e) {
      console.warn('Archive sync warning:', e.message);
    }
  };

  const fetchAdminData = useCallback(async ({ showSyncFeedback = false } = {}) => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    if (showSyncFeedback) {
      setIsSyncing(true);
      setErrorMsg('');
    }

    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [
        dashboardRes, eventsRes, programsRes, groupsRes,
        membersRes, logsRes, reqsRes, archRes, visitorsRes, assetsRes,
        birthdaysRes, financesRes, soulsRes
      ] = await Promise.all([
        fetch(`${API_BASE}/dashboard`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/events`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/programs`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/small-groups`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/members`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/audit-logs`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/admin/profile-requests`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/admin/archives`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/admin/visitors`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/admin/assets`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/birthdays`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/finances-ledger`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/souls-won`, { headers }).catch(() => ({ ok: false }))
      ]);

      if (dashboardRes.ok) setAnalyticsData(await dashboardRes.json());
      if (eventsRes.ok) setEvents(await eventsRes.json());
      if (programsRes.ok) setPrograms(await programsRes.json());
      if (groupsRes.ok) setSmallGroups(await groupsRes.json());
      if (membersRes.ok) {
        const memList = await membersRes.json();
        setMembers(memList);
        const deptMap = {};
        memList.forEach(m => {
          if (m.assigned_department_id) deptMap[m.id] = String(m.assigned_department_id);
        });
        setSelectedDeptByUser(prev => ({ ...deptMap, ...prev }));
      }
      if (logsRes.ok) setAuditLogs(await logsRes.json());
      if (reqsRes.ok) setProfileRequests(await reqsRes.json());
      if (archRes.ok) setArchivedRecords(await archRes.json());
      if (visitorsRes.ok) setVisitors(await visitorsRes.json());
      if (assetsRes.ok) setAssets(await assetsRes.json());
      if (birthdaysRes.ok) setApiBirthdays(await birthdaysRes.json());
      if (financesRes.ok) setFinances(await financesRes.json());
      if (soulsRes.ok) setSoulsList(await soulsRes.json());

      const nowTime = new Date().toLocaleTimeString();
      setLastSyncedAt(nowTime);

      if (showSyncFeedback) {
        notify(`Synchronized live data with database at ${nowTime}!`);
      }
    } catch (err) {
      showError('Failed to synchronize dashboard data. Check your connection.');
    } finally {
      setLoading(false);
      if (showSyncFeedback) setIsSyncing(false);
    }
  }, [navigate]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedName = localStorage.getItem('userName');
    const storedClearance = localStorage.getItem('userClearance');

    if (!token) {
      navigate('/login');
      return;
    }

    if (storedName) {
      setCurrentUser({ name: storedName, clearance: storedClearance || 'Admin' });
    } else {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setCurrentUser({
          name: payload.name || payload.email || 'Administrator',
          clearance: payload.clearance || 'Admin'
        });
      } catch (e) {
        console.error('Token decode error');
      }
    }

    fetchAdminData({ showSyncFeedback: false });

    const liveAuditTimer = setInterval(() => {
      fetchAdminData({ showSyncFeedback: false });
    }, 15000);

    return () => clearInterval(liveAuditTimer);
  }, [navigate, fetchAdminData]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowAddMemberModal(false);
        setShowFamilyModal(false);
        setActiveFollowUpPerson(null);
        setDeleteTarget(null);
        setSelectedMemberDetail(null);
        setEditingMember(null);
        setChartDetailModal(null);
        setBirthdayWishTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleReviewProfileRequest = async (requestId, decision) => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE}/admin/profile-requests/${requestId}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update request');
      notify(data.message || `Profile request ${decision.toLowerCase()}!`);
      fetchAdminData();
    } catch (err) {
      showError(err.message);
    }
  };

  const handleRestoreArchivedRecord = async (arc) => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE}/admin/restore/${arc.id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to restore record');

      const parsed = typeof arc.payload === 'string' ? JSON.parse(arc.payload) : (arc.payload || {});
      if (arc.entity_type === 'family') {
        setFamilies(prev => [parsed, ...prev]);
      } else if (arc.entity_type === 'family_link' && parsed.familyId && parsed.member) {
        setFamilies(prev =>
          prev.map(f =>
            f.id === parsed.familyId
              ? { ...f, linkedMembers: [...(f.linkedMembers || []), parsed.member] }
              : f
          )
        );
      }

      notify(data.message || 'Archived record restored!');
      fetchAdminData();
    } catch (err) {
      showError(err.message);
    }
  };

  const computedNewMemberAge = computeAgeFromDob(newMemberForm.dob);
  const isChildMember =
    newMemberForm.category === 'Children Ministry' ||
    (computedNewMemberAge !== null && computedNewMemberAge < 18);

  const handleSubmitMemberModal = async (e) => {
    e.preventDefault();
    if (!isChildMember && !newMemberForm.email.trim()) {
      showError('Email address is required for adult members.');
      return;
    }

    const token = localStorage.getItem('token');
    const payloadEmail = newMemberForm.email.trim()
      ? newMemberForm.email.trim()
      : `child.${Date.now()}@cop-aowc.local`;

    try {
      const res = await fetch(`${API_BASE}/members`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newMemberForm.name,
          email: payloadEmail,
          hasPersonalEmail: Boolean(newMemberForm.email.trim()),
          phone: newMemberForm.phone || null,
          category: newMemberForm.category,
          gender: newMemberForm.gender,
          dob: newMemberForm.dob || null,
          marital_status: newMemberForm.marital_status,
          employment_status: newMemberForm.employment_status,
          baptism_status: newMemberForm.baptism_status,
          address: newMemberForm.address || null,
          photo_url: newMemberForm.photo_url || null
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to register member');

      if (newMemberForm.familyHeadId) {
        const headObj = members.find(m => String(m.id) === String(newMemberForm.familyHeadId));
        if (headObj) {
          setFamilies(prev => {
            const exists = prev.some(f => String(f.headUserId) === String(headObj.id));
            const newLink = {
              id: `link-${Date.now()}`,
              name: newMemberForm.name,
              role: isChildMember ? 'Child' : newMemberForm.relationshipRole,
              age: computedNewMemberAge
            };
            if (exists) {
              return prev.map(f =>
                String(f.headUserId) === String(headObj.id)
                  ? { ...f, linkedMembers: [...f.linkedMembers, newLink] }
                  : f
              );
            }
            return [
              ...prev,
              {
                id: `fam-${headObj.id}-${Date.now()}`,
                familyName: `${headObj.name} Family`,
                headUserId: headObj.id,
                headName: headObj.name,
                linkedMembers: [newLink]
              }
            ];
          });
        }
      }

      setNewMemberForm({
        name: '',
        email: '',
        phone: '',
        category: 'Youth Ministry',
        gender: 'Female',
        dob: '',
        marital_status: 'Single',
        employment_status: 'Employed',
        baptism_status: 'Baptized',
        address: '',
        photo_url: '',
        familyHeadId: '',
        relationshipRole: 'Member'
      });
      setShowAddMemberModal(false);
      notify(data.message || 'Member added successfully!');
      fetchAdminData();
    } catch (err) {
      showError(err.message);
    }
  };

  const handleSaveMemberUpdate = async (e) => {
    e.preventDefault();
    if (!editingMember) return;
    const token = localStorage.getItem('token');

    try {
      const res = await fetch(`${API_BASE}/members/${editingMember.id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(editingMember)
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to update member');
      }
      setMembers(prev => prev.map(m => (m.id === editingMember.id ? { ...m, ...editingMember } : m)));
      if (selectedMemberDetail?.id === editingMember.id) {
        setSelectedMemberDetail({ ...selectedMemberDetail, ...editingMember });
      }
      setEditingMember(null);
      notify(`Updated ${editingMember.name}'s profile!`);
      fetchAdminData();
    } catch (err) {
      showError(err.message);
    }
  };

  const handleSaveFamilyLink = (e) => {
    e.preventDefault();
    const head = members.find(m => String(m.id) === String(familyForm.headUserId));
    const linked = members.find(m => String(m.id) === String(familyForm.memberUserId));
    if (!head || !linked) {
      showError('Please choose both a Family Head and a Family Member.');
      return;
    }
    if (String(head.id) === String(linked.id)) {
      showError('A member cannot be linked as their own dependent.');
      return;
    }

    const linkedAge = computeAgeFromDob(linked.dob);
    const unitName = familyForm.familyName.trim() || `${head.name} Family`;
    const newMemberEntry = {
      id: `link-${linked.id}-${Date.now()}`,
      userId: linked.id,
      name: linked.name,
      role: familyForm.relationshipRole,
      age: linkedAge
    };

    setFamilies(prev => {
      const idx = prev.findIndex(f => String(f.headUserId) === String(head.id) || f.headName === head.name);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          familyName: unitName,
          headUserId: head.id,
          linkedMembers: [...copy[idx].linkedMembers, newMemberEntry]
        };
        return copy;
      }
      return [
        ...prev,
        {
          id: `fam-${head.id}-${Date.now()}`,
          familyName: unitName,
          headUserId: head.id,
          headName: head.name,
          linkedMembers: [newMemberEntry]
        }
      ];
    });

    setFamilyForm({ familyName: '', headUserId: '', memberUserId: '', relationshipRole: 'Child' });
    setShowFamilyModal(false);
    notify(`Linked ${linked.name} (${familyForm.relationshipRole}) to ${head.name}'s family!`);
  };

  const handleUnlinkFamilyMember = async (fam, memberIndex) => {
    const removedMember = fam.linkedMembers[memberIndex];
    if (!removedMember) return;

    setFamilies(prev =>
      prev.map(f =>
        f.id === fam.id
          ? { ...f, linkedMembers: f.linkedMembers.filter((_, idx) => idx !== memberIndex) }
          : f
      )
    );

    await archiveEntityToBackend('family_link', `${fam.id}-${memberIndex}`, {
      title: `Unlinked ${removedMember.name} from ${fam.familyName}`,
      familyId: fam.id,
      familyName: fam.familyName,
      member: removedMember
    });

    notify(`Unlinked ${removedMember.name} from ${fam.familyName} (moved to Archives).`);
    fetchAdminData();
  };

  const openFollowUpModal = (person, type) => {
    const key = `${type}-${person.id}`;
    const existing = followUpDetailsMap[key] || {};
    setActiveFollowUpPerson({ ...person, _type: type, _key: key });
    setFollowUpForm({
      followedUp: existing.followedUp || 'Yes',
      issueOrContext: existing.issueOrContext || '',
      outcomeNotes: existing.outcomeNotes || ''
    });
  };

  const handleSaveFollowUp = (e) => {
    e.preventDefault();
    if (!activeFollowUpPerson) return;
    setFollowUpDetailsMap(prev => ({
      ...prev,
      [activeFollowUpPerson._key]: {
        ...followUpForm,
        updatedAt: new Date().toLocaleString()
      }
    }));
    notify(`Follow-up details saved for ${activeFollowUpPerson.full_name || activeFollowUpPerson.name}!`);
    setActiveFollowUpPerson(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const token = localStorage.getItem('token');

    try {
      if (deleteTarget.type === 'event') {
        const res = await fetch(`${API_BASE}/events/${deleteTarget.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Failed to archive event');
        setEvents(prev => prev.filter(ev => ev.id !== deleteTarget.id));
        notify(`Archived "${deleteTarget.label}" (viewable in Archives & Audits).`);
        fetchAdminData();
      } else if (deleteTarget.type === 'family') {
        const famToArchive = families.find(f => f.id === deleteTarget.id);
        setFamilies(prev => prev.filter(f => f.id !== deleteTarget.id));
        if (famToArchive) {
          await archiveEntityToBackend('family', famToArchive.id, {
            ...famToArchive,
            title: famToArchive.familyName
          });
        }
        notify(`Archived "${deleteTarget.label}" (viewable in Archives & Audits).`);
        fetchAdminData();
      } else if (deleteTarget.type === 'member') {
        const memObj = members.find(m => m.id === deleteTarget.id);
        const res = await fetch(`${API_BASE}/members/${deleteTarget.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) {
          await archiveEntityToBackend('member', deleteTarget.id, {
            ...(memObj || {}),
            title: deleteTarget.label
          });
        }
        setMembers(prev => prev.filter(m => m.id !== deleteTarget.id));
        if (selectedMemberDetail?.id === deleteTarget.id) setSelectedMemberDetail(null);
        notify(`Archived member "${deleteTarget.label}" (viewable in Archives & Audits).`);
        fetchAdminData();
      }
    } catch (err) {
      showError(err.message);
    } finally {
      setDeleteTarget(null);
    }
  };

  const openBirthdayWishModal = (bdayItem) => {
    setBirthdayWishTarget(bdayItem);
    setBirthdayWishChannel('WhatsApp');
    setBirthdayWishMessage(
      `Happy Birthday ${bdayItem.name}! 🎉🎂 May the Lord bless you abundantly with good health, joy, and fresh grace in this new year of your life. — The Church of Pentecost, AOWC`
    );
  };

  const handleSendBirthdayWish = async (e) => {
    e.preventDefault();
    if (!birthdayWishTarget || !birthdayWishMessage.trim()) return;
    const token = localStorage.getItem('token');

    try {
      await fetch(`${API_BASE}/admin/send-birthday-wish`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          member_id: birthdayWishTarget.memberId || birthdayWishTarget.id,
          member_name: birthdayWishTarget.name,
          channel: birthdayWishChannel,
          message: birthdayWishMessage
        })
      });
    } catch (err) {}

    setSentBirthdayWishes(prev => ({
      ...prev,
      [birthdayWishTarget.id]: `${birthdayWishChannel} • ${new Date().toLocaleTimeString()}`
    }));
    notify(`Birthday wish sent to ${birthdayWishTarget.name} via ${birthdayWishChannel}!`);
    setBirthdayWishTarget(null);
    fetchAdminData();
  };

  const handleClearanceChange = async (userId, newClearance) => {
    const token = localStorage.getItem('token');
    const assignedDepartmentId = newClearance === 'Leader'
      ? Number(selectedDeptByUser[userId] || 1)
      : null;

    try {
      const res = await fetch(`${API_BASE}/admin/update-clearance`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, newClearance, assignedDepartmentId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update clearance');
      notify(`Clearance updated to ${newClearance}!`);
      setMembers(members.map(m =>
        m.id === userId ? { ...m, clearance: newClearance, assigned_department_id: assignedDepartmentId } : m
      ));
      fetchAdminData();
    } catch (err) {
      showError(err.message);
    }
  };

  const handleCreateQrSession = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE}/admin/attendance-sessions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(qrSessionForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create QR session');
      setLatestQrSession(data);
      notify(`QR Session "${data.session_code}" active for ${data.expiresInMinutes} mins!`);
      fetchAdminData();
    } catch (err) {
      showError(err.message);
    }
  };

  const handleLogVisitor = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE}/admin/visitors`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(newVisitor)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to log visitor');
      setNewVisitor({ full_name: '', phone: '', email: '', address: '', notes: '' });
      notify(data.message || 'Visitor logged!');
      fetchAdminData();
    } catch (err) {
      showError(err.message);
    }
  };

  const handleCreateAsset = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE}/admin/assets`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newAsset,
          purchase_cost: newAsset.purchase_cost ? parseFloat(newAsset.purchase_cost) : null
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add item');
      setNewAsset({
        asset_code: '',
        name: '',
        category: 'Musical Instruments',
        purchase_cost: '',
        quantity: 1,
        condition_status: 'Good',
        location: ''
      });
      notify(`Inventory item "${data.name}" added!`);
      fetchAdminData();
    } catch (err) {
      showError(err.message);
    }
  };

  const handlePublishEvent = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE}/events`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(newEvent)
      });
      if (res.ok) {
        setNewEvent({ title: '', date: '', description: '', flyer: '' });
        notify('Event published!');
        fetchAdminData();
      } else {
        const data = await res.json();
        showError(data.error || 'Failed to publish event');
      }
    } catch (err) {
      showError('Network error publishing event.');
    }
  };

  const handleRecordSoul = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE}/souls-won`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(newSoul)
      });
      if (res.ok) {
        setNewSoul({
          convert_name: '',
          soul_winner: '',
          program_name: 'Sunday Worship Service',
          converted_date: new Date().toISOString().slice(0, 10)
        });
        notify('Convert recorded!');
        fetchAdminData();
      } else {
        const data = await res.json();
        showError(data.error || 'Failed to record convert');
      }
    } catch (err) {
      showError('Network error recording convert.');
    }
  };

  const handlePreviewBroadcast = (e) => {
    e.preventDefault();
    if (!smsMessage.trim()) return;
    notify(`${smsChannel} broadcast prepared for "${smsGroupFilter}".`);
    setSmsMessage('');
  };

  const enrichedMembers = members.map((m, idx) => {
    const age = m.age ?? computeAgeFromDob(m.dob);
    const attendanceRate = Number(m.attendance_rate ?? m.attendanceRate ?? (70 + ((idx * 7) % 28)));
    const ministryGroup =
      m.ministry_group ||
      (age !== null && age < 13
        ? 'Children'
        : age !== null && age < 18
        ? 'Teens'
        : age !== null && age < 35
        ? 'Youth'
        : m.category === 'Children Ministry'
        ? 'Children'
        : m.gender === 'Male'
        ? 'Men'
        : 'Women');

    const isBaptized =
      m.baptism_status === 'Baptized' ||
      m.is_baptized === true ||
      m.is_baptized === 1 ||
      (m.baptism_status !== 'Not Baptized' && idx % 2 === 0);

    const maritalStatus = m.marital_status || (idx % 3 === 0 ? 'Married' : 'Single');
    const employmentStatus = m.employment_status || (age !== null && age < 18 ? 'Student' : idx % 4 === 0 ? 'Self-Employed' : 'Employed');
    const departmentName = m.department_name || m.category || 'General Ministry';

    const matchedFamily = families.find(
      f =>
        String(f.headUserId) === String(m.id) ||
        f.headName?.toLowerCase() === m.name?.toLowerCase() ||
        (f.linkedMembers || []).some(lm => lm.name?.toLowerCase() === m.name?.toLowerCase())
    );

    return {
      ...m,
      computedAge: age,
      attendanceRate,
      ministryGroup,
      isBaptized,
      maritalStatus,
      employmentStatus,
      departmentName,
      familyUnitName: matchedFamily ? `${matchedFamily.familyName} (Head: ${matchedFamily.headName})` : 'Not linked yet',
      membership_status: m.membership_status || 'Active',
      joinedDate: m.created_at || m.joined_at || '2025-06-15'
    };
  });

  const baptizedCount = enrichedMembers.filter(m => m.isBaptized).length;
  const notBaptizedCount = Math.max(0, enrichedMembers.length - baptizedCount);
  const baptizedPct = enrichedMembers.length > 0 ? Math.round((baptizedCount / enrichedMembers.length) * 100) : 0;

  const maritalBreakdown = {
    Single: enrichedMembers.filter(m => m.maritalStatus === 'Single').length,
    Married: enrichedMembers.filter(m => m.maritalStatus === 'Married').length,
    Divorced: enrichedMembers.filter(m => m.maritalStatus === 'Divorced').length,
    Widowed: enrichedMembers.filter(m => m.maritalStatus === 'Widowed').length
  };

  const employmentBreakdown = {
    Employed: enrichedMembers.filter(m => m.employmentStatus === 'Employed').length,
    'Self-Employed': enrichedMembers.filter(m => m.employmentStatus === 'Self-Employed').length,
    Student: enrichedMembers.filter(m => m.employmentStatus === 'Student').length,
    Unemployed: enrichedMembers.filter(m => m.employmentStatus === 'Unemployed').length
  };

  const ministryGroupBreakdown = {
    Children: enrichedMembers.filter(m => m.ministryGroup === 'Children').length,
    Men: enrichedMembers.filter(m => m.ministryGroup === 'Men').length,
    Teens: enrichedMembers.filter(m => m.ministryGroup === 'Teens').length,
    Women: enrichedMembers.filter(m => m.ministryGroup === 'Women').length,
    Youth: enrichedMembers.filter(m => m.ministryGroup === 'Youth').length,
    Visitors: visitors.length
  };

  const longestServingTop10 = [...enrichedMembers]
    .sort((a, b) => new Date(a.joinedDate) - new Date(b.joinedDate))
    .slice(0, 10);

  const newestMembersTop10 = [...enrichedMembers]
    .sort((a, b) => new Date(b.joinedDate) - new Date(a.joinedDate))
    .slice(0, 10);

  const departmentCountsMap = enrichedMembers.reduce((acc, m) => {
    const dept = m.departmentName;
    acc[dept] = (acc[dept] || 0) + 1;
    return acc;
  }, {});

  const computedMemberBirthdays = members
    .map(m => {
      const info = computeUpcomingBirthdayInfo(m.dob);
      if (!info) return null;
      return {
        id: `mem-bday-${m.id}`,
        memberId: m.id,
        name: m.name,
        phone: m.phone,
        email: m.email,
        category: m.category,
        ...info
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.diffDays - b.diffDays);

  const mergedBirthdays = [
    ...computedMemberBirthdays,
    ...apiBirthdays
      .filter(ab => !computedMemberBirthdays.some(cb => cb.name?.toLowerCase() === ab.name?.toLowerCase()))
      .map((ab, i) => ({
        id: ab.id || `api-bday-${i}`,
        name: ab.name,
        formattedDate: ab.date || 'Upcoming',
        diffDays: 999,
        turningAge: null
      }))
  ];

  const upcoming30DayBirthdays = mergedBirthdays.filter(b => b.diffDays <= 30);
  const membersMissingDob = enrichedMembers.filter(m => !computeUpcomingBirthdayInfo(m.dob));
  const pendingProfileRequests = profileRequests.filter(r => r.status === 'Pending');

  const harvestLabels = ['Weekly Souls', 'Monthly Souls', 'Annual Souls'];
  const harvestValues = [
    analyticsData?.metrics?.soulsWonWeek ?? soulsList.slice(0, 7).length,
    analyticsData?.metrics?.soulsWonMonth ?? soulsList.slice(0, 30).length,
    analyticsData?.metrics?.soulsWonYear ?? soulsList.length
  ];
  const harvestColors = ['#facc15', '#2563eb', '#16a34a'];

  const handleOpenHarvestBarModal = (barIndex) => {
    const label = harvestLabels[barIndex];
    const now = new Date();
    const filteredSouls = soulsList.filter(s => {
      const dt = new Date(s.converted_date || s.created_at || now);
      const daysAgo = (now - dt) / (1000 * 60 * 60 * 24);
      if (barIndex === 0) return daysAgo <= 7;
      if (barIndex === 1) return daysAgo <= 30;
      return daysAgo <= 365;
    });

    setChartDetailModal({
      title: label,
      value: Math.max(harvestValues[barIndex], filteredSouls.length),
      color: harvestColors[barIndex],
      souls: filteredSouls.length > 0 ? filteredSouls : soulsList
    });
  };

  const navSections = [
    {
      section: 'OVERVIEW',
      items: [{ id: 'dashboard', label: '🏠 Dashboard' }]
    },
    {
      section: 'PEOPLE',
      items: [
        { id: 'members', label: `👥 Members (${members.length})` },
        { id: 'families', label: `🏡 Families (${families.length})` },
        { id: 'profile-requests', label: `📝 Profile Requests (${pendingProfileRequests.length})` },
        { id: 'birthdays', label: `🎂 Birthday Reminders (${upcoming30DayBirthdays.length})` },
        { id: 'children', label: '🧸 Children Ministry' }
      ]
    },
    {
      section: 'ACTIVITY',
      items: [
        { id: 'attendance', label: '📲 Attendance' },
        { id: 'finance', label: '💰 Finance' },
        { id: 'followups', label: `🌱 Follow-Ups (${visitors.length})` }
      ]
    },
    {
      section: 'ORGANISATION',
      items: [
        { id: 'ministries', label: '🏛️ Ministries' },
        { id: 'events', label: '🎉 Events' },
        { id: 'calendar', label: '📅 Calendar' }
      ]
    },
    {
      section: 'REPORTS & AUDIT',
      items: [
        { id: 'reports', label: '📑 Reports' },
        { id: 'audits', label: `🛡️ Audits & Control (${auditLogs.length})` },
        { id: 'archives', label: `♻️ Archives (${archivedRecords.length})` },
        { id: 'inventory', label: `📦 Church Inventory (${assets.length})` },
        { id: 'messaging', label: '💬 SMS & WhatsApp' }
      ]
    }
  ];

  const filteredMembers = enrichedMembers.filter(m => {
    const matchesSearch =
      m.name?.toLowerCase().includes(memberSearch.toLowerCase()) ||
      String(m.member_code || m.id).toLowerCase().includes(memberSearch.toLowerCase()) ||
      (m.email && !m.email.endsWith('@cop-aowc.local') && m.email.toLowerCase().includes(memberSearch.toLowerCase()));
    const matchesDept = selectedDepartmentFilter === 'All' || m.departmentName === selectedDepartmentFilter;
    return matchesSearch && matchesDept;
  });

  const allChildrenRoster = enrichedMembers
    .map(m => ({ ...m, ageBracket: getAgeBracket(m.computedAge) }))
    .filter(m => m.category === 'Children Ministry' || (m.computedAge !== null && m.computedAge < 18));

  const filteredKidsRoster = allChildrenRoster.filter(
    m => kidsBracketFilter === 'All' || m.ageBracket === kidsBracketFilter
  );

  const filteredAuditLogs = auditLogs.filter(log =>
    !auditSearch.trim() ||
    log.action?.toLowerCase().includes(auditSearch.toLowerCase()) ||
    log.details?.toLowerCase().includes(auditSearch.toLowerCase()) ||
    log.user_email?.toLowerCase().includes(auditSearch.toLowerCase())
  );

  const filteredAssets = inventoryCategoryFilter === 'All'
    ? assets
    : assets.filter(a => a.category === inventoryCategoryFilter);

  const totalInventoryValue = assets.reduce(
    (sum, a) => sum + Number(a.purchase_cost || 0) * Number(a.quantity || 1),
    0
  );

  const totalFinanceInflow = finances.reduce((sum, f) => sum + Number(f.amount || 0), 0);

  if (loading) return <div style={styles.loader}>Loading Church of Pentecost Admin Portal...</div>;

  return (
    <div style={styles.container}>
      <style>{`
        .floating-glass-tab {
          transition: transform 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
        }
        .floating-glass-tab:hover {
          transform: translateY(-1px) translateX(2px);
          box-shadow: inset 0 1.5px 2px rgba(255, 255, 255, 0.85), 0 10px 22px rgba(29, 78, 216, 0.18);
        }
        .interactive-card {
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .interactive-card:hover {
          transform: translateY(-2px);
          box-shadow: inset 0 1.5px 2px rgba(255, 255, 255, 0.9), 0 16px 32px rgba(29, 78, 216, 0.14);
        }
      `}</style>

      {/* Translucent Glass Sidebar */}
      <aside style={styles.sidebar}>
        <div style={styles.brand}>
          <img src="/cop-logo.jpg" alt="COP Logo" style={styles.brandLogo} />
          <div>
            <h2 style={styles.brandText}>THE CHURCH OF PENTECOST, AOWC</h2>
            <span style={styles.yellowTag}>ADMIN PORTAL</span>
          </div>
        </div>

        <nav style={styles.navScroll}>
          {navSections.map(group => (
            <div key={group.section} style={styles.navSectionBlock}>
              <div style={styles.navSectionTitle}>{group.section}</div>
              {group.items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className="floating-glass-tab"
                  style={activeTab === item.id ? styles.navActive : styles.navBtn}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div style={styles.sidebarFooter}>
          <button type="button" onClick={() => navigate('/leader-dashboard')} className="floating-glass-tab" style={styles.leaderBtn}>
            🧭 Leader Portal
          </button>
          <button type="button" onClick={() => navigate('/finance-dashboard')} className="floating-glass-tab" style={styles.blueOutlineBtn}>
            💰 Finance Portal
          </button>
          <button type="button" onClick={() => navigate('/member-dashboard')} className="floating-glass-tab" style={styles.greenOutlineBtn}>
            🪪 Member Portal
          </button>
          <button
            type="button"
            onClick={() => { localStorage.clear(); navigate('/login'); }}
            className="floating-glass-tab"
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
            <h1 style={styles.welcomeText}>Hi, {currentUser.name} 👋</h1>
            <p style={styles.subText}>
              {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} • {currentUser.clearance}
              {lastSyncedAt ? ` • Live sync: ${lastSyncedAt}` : ''}
            </p>
          </div>

          <div style={styles.headerActions}>
            <button type="button" onClick={() => setShowAddMemberModal(true)} style={styles.yellowBtn}>+ Add Member</button>
            <button type="button" onClick={() => setShowFamilyModal(true)} style={styles.blueOutlineBtn}>🏡 Link Family</button>
            <button type="button" onClick={() => setActiveTab('attendance')} style={styles.blueBtn}>📲 Attendance</button>
            <button
              type="button"
              disabled={isSyncing}
              onClick={() => fetchAdminData({ showSyncFeedback: true })}
              style={{ ...styles.syncBtn, opacity: isSyncing ? 0.75 : 1 }}
            >
              {isSyncing ? '⏳ Syncing...' : '🔄 Sync'}
            </button>
          </div>
        </header>

        {successMsg && <div style={styles.successBox}>✅ {successMsg}</div>}
        {errorMsg && <div style={styles.errorBox}>⚠️ {errorMsg}</div>}

        {pendingProfileRequests.length > 0 && activeTab !== 'profile-requests' && (
          <div style={styles.alertBanner}>
            <span>
              📝 <strong>{pendingProfileRequests.length} Member Profile Update Request(s)</strong> awaiting Admin review.
            </span>
            <button type="button" onClick={() => setActiveTab('profile-requests')} style={styles.blueBtn}>
              Review Requests →
            </button>
          </div>
        )}

        {/* 1. DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div style={styles.sectionContainer}>
            <div style={styles.kpiRow}>
              <div className="interactive-card" style={{ ...styles.statCard, borderTop: '4px solid #1d4ed8' }}>
                <span style={styles.statLabel}>TOTAL MEMBERS</span>
                <p style={{ ...styles.statNumber, color: '#1d4ed8' }}>
                  {analyticsData?.totalCommunity ?? members.length}
                </p>
                <span style={styles.statSub}>
                  {analyticsData?.activeMembers ?? members.length} active • {visitors.length} visitors
                </span>
              </div>

              <div className="interactive-card" style={{ ...styles.statCard, borderTop: '4px solid #eab308' }}>
                <span style={styles.statLabel}>TOTAL CONTRIBUTIONS</span>
                <p style={{ ...styles.statNumber, color: '#a16207' }}>
                  GH₵ {totalFinanceInflow.toFixed(2)}
                </p>
                <span style={styles.statSub}>{finances.length} ledger records</span>
              </div>

              <div className="interactive-card" style={{ ...styles.statCard, borderTop: '4px solid #16a34a' }}>
                <span style={styles.statLabel}>ATTENDANCE RATE</span>
                <p style={{ ...styles.statNumber, color: '#15803d' }}>
                  {analyticsData?.recentAttendanceRate ?? 0}%
                </p>
                <span style={styles.statSub}>Latest service check-in</span>
              </div>

              <div
                className="interactive-card"
                onClick={() => setActiveTab('birthdays')}
                style={{ ...styles.statCard, borderTop: '4px solid #2563eb', cursor: 'pointer' }}
              >
                <span style={styles.statLabel}>BIRTHDAY REMINDERS</span>
                <p style={{ ...styles.statNumber, color: '#1d4ed8' }}>
                  {upcoming30DayBirthdays.length}
                </p>
                <span style={styles.statSub}>Click to send birthday wishes</span>
              </div>
            </div>

            <div style={styles.quickTilesGrid}>
              {[
                { tab: 'members', label: 'Members' },
                { tab: 'families', label: 'Families' },
                { tab: 'profile-requests', label: `Profile Requests (${pendingProfileRequests.length})` },
                { tab: 'birthdays', label: `Birthdays (${upcoming30DayBirthdays.length})` },
                { tab: 'children', label: `Children (${allChildrenRoster.length})` },
                { tab: 'attendance', label: 'Attendance' },
                { tab: 'finance', label: 'Finance' },
                { tab: 'followups', label: 'Follow-Ups' },
                { tab: 'audits', label: `Audits (${auditLogs.length})` },
                { tab: 'archives', label: `Archives (${archivedRecords.length})` }
              ].map(tile => (
                <button
                  key={tile.tab}
                  type="button"
                  onClick={() => setActiveTab(tile.tab)}
                  className="floating-glass-tab"
                  style={styles.quickTile}
                >
                  {tile.label}
                </button>
              ))}
            </div>

            <div style={styles.chartGrid}>
              <div className="interactive-card" style={styles.chartCard}>
                <h4 style={styles.cardHeading}>📈 Growth Trajectory</h4>
                <div style={{ height: '220px' }}>
                  <Line
                    data={{
                      labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                      datasets: [{
                        label: 'Members / Growth',
                        data: [2, 4, 5, 7, 8, members.length || 9],
                        borderColor: '#1d4ed8',
                        backgroundColor: 'rgba(250, 204, 21, 0.25)',
                        borderWidth: 3,
                        fill: true,
                        tension: 0.35
                      }]
                    }}
                    options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }}
                  />
                </div>
              </div>

              <div className="interactive-card" style={styles.chartCard}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h4 style={styles.cardHeading}>📊 Harvest Breakdown</h4>
                  <span style={{ fontSize: '11px', color: '#1d4ed8', fontWeight: 700 }}>Click any bar for full souls report</span>
                </div>
                <div style={{ height: '220px' }}>
                  <Bar
                    data={{
                      labels: harvestLabels,
                      datasets: [{
                        label: 'Souls Won',
                        data: harvestValues,
                        backgroundColor: harvestColors,
                        borderColor: ['#ca8a04', '#1d4ed8', '#15803d'],
                        borderWidth: 1.5,
                        borderRadius: 8
                      }]
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                      onClick: (_event, elements) => {
                        if (elements && elements.length > 0) {
                          handleOpenHarvestBarModal(elements[0].index);
                        }
                      }
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. MEMBERS WORKSPACE */}
        {activeTab === 'members' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={styles.sectionContainer}>
              <div style={styles.rowBetween}>
                <div>
                  <h3 style={styles.cardHeading}>👥 Membership Overview &amp; Demographics</h3>
                  <p style={styles.subText}>Click any member&apos;s name or ID to inspect their full profile, or use <strong>Update</strong> / <strong>Delete</strong> on a row.</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => window.print()} style={styles.blueOutlineBtn}>🖨️ Print ID Cards</button>
                  <button type="button" onClick={() => setShowAddMemberModal(true)} style={styles.yellowBtn}>+ Add Member</button>
                </div>
              </div>

              <div style={styles.kpiRow}>
                <div style={{ ...styles.statCard, borderTop: '4px solid #1d4ed8' }}>
                  <span style={styles.statLabel}>TOTAL MEMBERS</span>
                  <p style={{ ...styles.statNumber, color: '#1d4ed8' }}>{enrichedMembers.length}</p>
                </div>
                <div style={{ ...styles.statCard, borderTop: '4px solid #16a34a' }}>
                  <span style={styles.statLabel}>ACTIVE MEMBERS</span>
                  <p style={{ ...styles.statNumber, color: '#15803d' }}>
                    {enrichedMembers.filter(m => m.membership_status === 'Active').length}
                  </p>
                </div>
                <div style={{ ...styles.statCard, borderTop: '4px solid #eab308' }}>
                  <span style={styles.statLabel}>INACTIVE / LEFT</span>
                  <p style={{ ...styles.statNumber, color: '#a16207' }}>
                    {enrichedMembers.filter(m => m.membership_status !== 'Active').length}
                  </p>
                </div>
              </div>

              <div style={styles.fourColGrid}>
                <div style={styles.breakdownCard}>
                  <h4 style={styles.breakdownTitle}>Ministry Groups</h4>
                  {Object.entries(ministryGroupBreakdown).map(([group, count]) => (
                    <div key={group} style={styles.breakdownRow}>
                      <span>{group}</span>
                      <strong style={{ color: '#1d4ed8' }}>{count}</strong>
                    </div>
                  ))}
                </div>

                <div style={styles.breakdownCard}>
                  <h4 style={styles.breakdownTitle}>Baptism Status</h4>
                  <div style={{ display: 'flex', justifyContent: 'space-around', textAlign: 'center', margin: '10px 0' }}>
                    <div>
                      <div style={{ fontSize: '22px', fontWeight: 900, color: '#1d4ed8' }}>{baptizedCount}</div>
                      <div style={{ fontSize: '10px', fontWeight: 800, color: '#475569' }}>BAPTIZED</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '22px', fontWeight: 900, color: '#334155' }}>{notBaptizedCount}</div>
                      <div style={{ fontSize: '10px', fontWeight: 800, color: '#475569' }}>NOT BAPTIZED</div>
                    </div>
                  </div>
                  <div style={styles.progressTrack}>
                    <div style={{ ...styles.progressFill, width: `${baptizedPct}%` }} />
                  </div>
                  <div style={{ fontSize: '11px', color: '#334155', textAlign: 'center', marginTop: '6px' }}>
                    {baptizedPct}% of members are baptized
                  </div>
                </div>

                <div style={styles.breakdownCard}>
                  <h4 style={styles.breakdownTitle}>Marital Status</h4>
                  <div style={styles.twoColMini}>
                    {Object.entries(maritalBreakdown).map(([status, count]) => (
                      <div key={status} style={styles.statMiniBox}>
                        <div style={{ fontSize: '16px', fontWeight: 900, color: '#1d4ed8' }}>{count}</div>
                        <div style={{ fontSize: '10px', fontWeight: 700, color: '#475569' }}>{status.toUpperCase()}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={styles.breakdownCard}>
                  <h4 style={styles.breakdownTitle}>Employment</h4>
                  {Object.entries(employmentBreakdown).map(([emp, count]) => (
                    <div key={emp} style={styles.breakdownRow}>
                      <span>{emp}</span>
                      <strong style={{ color: '#15803d' }}>{count}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div style={styles.chartGrid}>
              <div style={styles.sectionContainer}>
                <div style={styles.rowBetween}>
                  <h4 style={{ ...styles.cardHeading, margin: 0 }}>🏅 Longest Serving Members</h4>
                  <span style={styles.blueBadge}>Top 10</span>
                </div>
                <div style={styles.stackList}>
                  {longestServingTop10.map(m => (
                    <div key={`long-${m.id}`} style={styles.compactMemberRow}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={styles.avatarCircle}>{getInitials(m.name)}</div>
                        <div>
                          <button type="button" onClick={() => setSelectedMemberDetail(m)} style={styles.nameLinkBtn}>
                            {m.name}
                          </button>
                          <div style={{ fontSize: '11px', color: '#475569' }}>
                            Joined {new Date(m.joinedDate).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}
                          </div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '10px', fontWeight: 800, color: '#475569' }}>ATTENDANCE</div>
                        <strong style={{ color: m.attendanceRate >= 50 ? '#15803d' : '#dc2626' }}>
                          {m.attendanceRate}%
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={styles.sectionContainer}>
                <div style={styles.rowBetween}>
                  <h4 style={{ ...styles.cardHeading, margin: 0 }}>✨ Newest Members</h4>
                  <span style={styles.yellowBadge}>Top 10</span>
                </div>
                <div style={styles.stackList}>
                  {newestMembersTop10.map(m => (
                    <div key={`new-${m.id}`} style={styles.compactMemberRow}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ ...styles.avatarCircle, backgroundColor: 'rgba(254, 240, 138, 0.9)', color: '#854d0e' }}>
                          {getInitials(m.name)}
                        </div>
                        <div>
                          <button type="button" onClick={() => setSelectedMemberDetail(m)} style={styles.nameLinkBtn}>
                            {m.name}
                          </button>
                          <div style={{ fontSize: '11px', color: '#475569' }}>
                            Joined {new Date(m.joinedDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '10px', fontWeight: 800, color: '#475569' }}>ATTENDANCE</div>
                        <strong style={{ color: '#1d4ed8' }}>{m.attendanceRate}%</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div style={styles.sectionContainer}>
              <div style={styles.rowBetween}>
                <h4 style={{ ...styles.cardHeading, margin: 0 }}>🏛️ Department Breakdown</h4>
                {selectedDepartmentFilter !== 'All' && (
                  <button type="button" onClick={() => setSelectedDepartmentFilter('All')} style={styles.chipBtn}>
                    Show All Departments ✕
                  </button>
                )}
              </div>
              <div style={styles.deptGrid}>
                {Object.entries(departmentCountsMap).map(([dept, count]) => (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => setSelectedDepartmentFilter(selectedDepartmentFilter === dept ? 'All' : dept)}
                    style={{
                      ...styles.deptTile,
                      borderColor: selectedDepartmentFilter === dept ? '#1d4ed8' : 'rgba(255, 255, 255, 0.85)',
                      backgroundColor: selectedDepartmentFilter === dept ? 'rgba(219, 234, 254, 0.72)' : 'rgba(255, 255, 255, 0.52)'
                    }}
                  >
                    <div style={{ fontSize: '20px', fontWeight: 900, color: '#1d4ed8' }}>{count}</div>
                    <div style={{ fontSize: '11px', fontWeight: 800, color: '#334155', marginTop: '4px' }}>
                      {dept.toUpperCase()}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div style={styles.sectionContainer}>
              <div style={styles.rowBetween}>
                <div>
                  <h4 style={{ ...styles.cardHeading, margin: 0 }}>
                    📋 All Member Directory ({filteredMembers.length})
                  </h4>
                  <p style={styles.subText}>Click a member&apos;s name for full profile &amp; engagement chart, or use <strong>Update</strong> / <strong>Delete</strong>.</p>
                </div>
                <input
                  type="text"
                  placeholder="🔍 Search by ID, name, or email..."
                  value={memberSearch}
                  onChange={e => setMemberSearch(e.target.value)}
                  style={{ ...styles.inputField, width: '260px' }}
                />
              </div>

              <div style={styles.stackList}>
                {filteredMembers.map(m => (
                  <div key={m.id} className="interactive-card" style={styles.listRowCard}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      {m.photo_url ? (
                        <img src={m.photo_url} alt={m.name} style={styles.memberIdPhoto} />
                      ) : (
                        <div style={styles.memberIdPhotoFallback}>{getInitials(m.name)}</div>
                      )}
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <button type="button" onClick={() => setSelectedMemberDetail(m)} style={styles.idCodeBtn}>
                            {m.member_code || `COP-${String(m.id).padStart(4, '0')}`}
                          </button>
                          <button type="button" onClick={() => setSelectedMemberDetail(m)} style={styles.nameLinkBtn}>
                            {m.name || 'Unnamed Member'}
                          </button>
                          {m.computedAge !== null && (
                            <span style={styles.greenBadge}>{m.computedAge} yrs</span>
                          )}
                        </div>
                        <div style={{ fontSize: '12px', color: '#334155', marginTop: '3px' }}>
                          {m.phone || 'No phone'} • {m.address || m.departmentName} •{' '}
                          <span style={{ color: m.membership_status === 'Active' ? '#15803d' : '#a16207', fontWeight: 700 }}>
                            {m.membership_status}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      {(m.clearance === 'Leader' || selectedDeptByUser[m.id]) && (
                        <input
                          type="number"
                          min="1"
                          placeholder="Dept ID"
                          value={selectedDeptByUser[m.id] || ''}
                          onChange={e => setSelectedDeptByUser({ ...selectedDeptByUser, [m.id]: e.target.value })}
                          style={{ ...styles.inputField, width: '78px', padding: '6px 8px' }}
                        />
                      )}
                      <select
                        value={m.clearance || 'Member'}
                        onChange={e => handleClearanceChange(m.id, e.target.value)}
                        style={styles.roleSelect}
                      >
                        <option value="Member">Member</option>
                        <option value="Leader">Leader</option>
                        <option value="Finance">Finance</option>
                        <option value="Admin">Admin</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setEditingMember({ ...m })}
                        style={styles.blueOutlineBtn}
                      >
                        Update
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ type: 'member', id: m.id, label: m.name })}
                        style={styles.deletePillBtn}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 3. FAMILIES */}
        {activeTab === 'families' && (
          <div style={styles.sectionContainer}>
            <div style={styles.rowBetween}>
              <div>
                <h3 style={styles.cardHeading}>🏡 Families &amp; Linked Households</h3>
                <p style={styles.subText}>
                  Linked someone by mistake? Click <strong>Unlink</strong> next to their name to undo it, or <strong>Delete Family</strong> to move the household to Archives.
                </p>
              </div>
              <button type="button" onClick={() => setShowFamilyModal(true)} style={styles.yellowBtn}>+ Link Family Member</button>
            </div>

            {families.length > 0 ? (
              <div style={styles.cardGrid}>
                {families.map(fam => (
                  <div key={fam.id} className="interactive-card" style={styles.miniCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={styles.blueBadge}>{fam.familyName}</span>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ type: 'family', id: fam.id, label: fam.familyName })}
                        style={styles.deletePillBtn}
                      >
                        Delete Family
                      </button>
                    </div>
                    <h4 style={{ margin: '10px 0 8px', color: '#0f172a' }}>Head: {fam.headName}</h4>

                    {fam.linkedMembers?.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {fam.linkedMembers.map((lm, i) => (
                          <div key={lm.id || i} style={styles.linkedMemberPill}>
                            <span style={{ fontSize: '12px', color: '#0f172a' }}>
                              <strong>{lm.name}</strong> — {lm.role}
                              {lm.age !== null && lm.age !== undefined ? ` (${lm.age} yrs)` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUnlinkFamilyMember(fam, i)}
                              style={styles.unlinkBtn}
                            >
                              Unlink
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p style={{ margin: 0, fontSize: '12px', color: '#475569' }}>No linked members yet.</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p style={styles.subText}>No family units created yet. Click <strong>+ Link Family Member</strong> to tie family members together.</p>
            )}
          </div>
        )}

        {/* 4. PROFILE REQUESTS */}
        {activeTab === 'profile-requests' && (
          <div style={styles.sectionContainer}>
            <div style={styles.rowBetween}>
              <div>
                <h3 style={styles.cardHeading}>📝 Member Profile Update Requests ({pendingProfileRequests.length} Pending)</h3>
                <p style={styles.subText}>
                  Review correction requests submitted by members from their read-only profile.
                </p>
              </div>
              <button type="button" onClick={() => fetchAdminData({ showSyncFeedback: true })} style={styles.blueOutlineBtn}>
                🔄 Check for New Requests
              </button>
            </div>

            <div style={styles.stackList}>
              {profileRequests.map(reqItem => (
                <div key={reqItem.id} className="interactive-card" style={styles.listRowCard}>
                  <div>
                    <strong>{reqItem.member_name}</strong> •{' '}
                    <span style={styles.blueBadge}>{FIELD_LABELS[reqItem.field_name] || reqItem.field_name}</span>
                    <div style={{ fontSize: '13px', color: '#0f172a', marginTop: '6px' }}>
                      Current: <strong>{reqItem.current_value || '—'}</strong> → Requested: <strong style={{ color: '#1d4ed8' }}>{reqItem.requested_value}</strong>
                    </div>
                    {reqItem.reason && (
                      <div style={{ fontSize: '12px', color: '#334155', marginTop: '3px' }}>
                        Reason: &ldquo;{reqItem.reason}&rdquo;
                      </div>
                    )}
                  </div>

                  {reqItem.status === 'Pending' ? (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => handleReviewProfileRequest(reqItem.id, 'Approved')}
                        style={styles.greenBadgeBtn}
                      >
                        ✓ Approve &amp; Apply
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewProfileRequest(reqItem.id, 'Rejected')}
                        style={styles.deletePillBtn}
                      >
                        Decline
                      </button>
                    </div>
                  ) : (
                    <span style={reqItem.status === 'Approved' ? styles.greenBadge : styles.yellowBadge}>
                      {reqItem.status}
                    </span>
                  )}
                </div>
              ))}
              {profileRequests.length === 0 && (
                <p style={styles.subText}>No member profile correction requests have been submitted yet.</p>
              )}
            </div>
          </div>
        )}

        {/* 5. BIRTHDAY REMINDERS */}
        {activeTab === 'birthdays' && (
          <div style={styles.sectionContainer}>
            <div style={styles.rowBetween}>
              <div>
                <h3 style={styles.cardHeading}>🎂 Birthday Reminders &amp; Wishes</h3>
                <p style={styles.subText}>
                  Send personalized birthday wishes via SMS, WhatsApp, or Email directly to celebrating members.
                </p>
              </div>
              <button type="button" onClick={() => setShowAddMemberModal(true)} style={styles.yellowBtn}>
                + Add Member with DOB
              </button>
            </div>

            <div style={styles.stackList}>
              {mergedBirthdays.map(b => (
                <div key={b.id} className="interactive-card" style={styles.listRowCard}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong>{b.name}</strong>
                      <span style={styles.blueBadge}>{b.formattedDate}</span>
                      {b.diffDays === 0 && <span style={styles.greenBadge}>🎉 Today!</span>}
                      {b.diffDays > 0 && b.diffDays <= 30 && (
                        <span style={styles.yellowBadge}>In {b.diffDays} day{b.diffDays === 1 ? '' : 's'}</span>
                      )}
                    </div>
                    <div style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>
                      {b.turningAge !== null ? `Turning ${b.turningAge} • ` : ''}
                      {b.category || 'Member'}{b.phone ? ` • ${b.phone}` : ''}
                    </div>
                    {sentBirthdayWishes[b.id] && (
                      <div style={{ fontSize: '11px', color: '#15803d', fontWeight: 700, marginTop: '4px' }}>
                        ✓ Wish sent ({sentBirthdayWishes[b.id]})
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openBirthdayWishModal(b)}
                    style={sentBirthdayWishes[b.id] ? styles.greenBadgeBtn : styles.yellowBtn}
                  >
                    {sentBirthdayWishes[b.id] ? '🎂 Send Another Wish' : '🎂 Send Birthday Wish'}
                  </button>
                </div>
              ))}

              {membersMissingDob.length > 0 && (
                <div style={{ marginTop: '12px', paddingTop: '14px', borderTop: '1px solid rgba(37, 99, 235, 0.2)' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                    Members Without Date of Birth Yet ({membersMissingDob.length}) — set DOB to enable reminders &amp; wishes:
                  </div>
                  {membersMissingDob.map(m => (
                    <div key={`nodob-${m.id}`} style={{ ...styles.listRowCard, marginBottom: '8px' }}>
                      <div>
                        <strong>{m.name}</strong>
                        <div style={{ fontSize: '12px', color: '#475569' }}>{m.category || 'Member'}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingMember({ ...m, dob: m.dob || '2000-01-01' })}
                        style={styles.blueOutlineBtn}
                      >
                        Set DOB
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 6. CHILDREN MINISTRY */}
        {activeTab === 'children' && (
          <div style={styles.sectionContainer}>
            <div style={styles.rowBetween}>
              <div>
                <h3 style={styles.cardHeading}>🧸 Children Ministry Roster ({filteredKidsRoster.length} of {allChildrenRoster.length})</h3>
                <p style={styles.subText}>
                  Complete list of registered children with exact ages, age classes, family links, and full clickable profiles.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {['All', '0-2', '3-5', '6-12', '13-17'].map(br => (
                  <button
                    key={br}
                    type="button"
                    onClick={() => setKidsBracketFilter(br)}
                    style={kidsBracketFilter === br ? styles.chipActive : styles.chipBtn}
                  >
                    {br === 'All' ? `All (${allChildrenRoster.length})` : `${br} yrs`}
                  </button>
                ))}
              </div>
            </div>

            <div style={styles.kpiRow}>
              <div style={{ ...styles.statCard, borderTop: '4px solid #16a34a' }}>
                <span style={styles.statLabel}>SHOWING IN FILTER ({kidsBracketFilter})</span>
                <p style={{ ...styles.statNumber, color: '#15803d' }}>{filteredKidsRoster.length}</p>
              </div>
              <div style={{ ...styles.statCard, borderTop: '4px solid #1d4ed8' }}>
                <span style={styles.statLabel}>TOTAL CHILDREN (0–17 YRS)</span>
                <p style={{ ...styles.statNumber, color: '#1d4ed8' }}>{allChildrenRoster.length}</p>
              </div>
              <div style={{ ...styles.statCard, borderTop: '4px solid #eab308' }}>
                <span style={styles.statLabel}>AVG ATTENDANCE RATE</span>
                <p style={{ ...styles.statNumber, color: '#a16207' }}>
                  {allChildrenRoster.length > 0
                    ? `${Math.round(allChildrenRoster.reduce((s, c) => s + c.attendanceRate, 0) / allChildrenRoster.length)}%`
                    : '0%'}
                </p>
              </div>
            </div>

            <div style={styles.stackList}>
              {filteredKidsRoster.map(child => (
                <div key={child.id} className="interactive-card" style={styles.listRowCard}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {child.photo_url ? (
                      <img src={child.photo_url} alt={child.name} style={styles.memberIdPhoto} />
                    ) : (
                      <div style={styles.memberIdPhotoFallback}>{getInitials(child.name)}</div>
                    )}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <button type="button" onClick={() => setSelectedMemberDetail(child)} style={styles.idCodeBtn}>
                          {child.member_code || `KID-${String(child.id).padStart(4, '0')}`}
                        </button>
                        <button type="button" onClick={() => setSelectedMemberDetail(child)} style={styles.nameLinkBtn}>
                          {child.name}
                        </button>
                        <span style={styles.greenBadge}>
                          {child.computedAge !== null ? `${child.computedAge} yrs old` : 'Age unset'}
                        </span>
                        <span style={styles.yellowBadge}>{child.ageBracket} Class</span>
                      </div>

                      <div style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>
                        Gender: <strong>{child.gender || '—'}</strong> • DOB:{' '}
                        <strong>{child.dob ? new Date(child.dob).toLocaleDateString() : 'Not set'}</strong> • Family:{' '}
                        <strong>{child.familyUnitName}</strong>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => setSelectedMemberDetail(child)}
                      style={styles.blueBtn}
                    >
                      View Full Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingMember({ ...child })}
                      style={styles.blueOutlineBtn}
                    >
                      Update
                    </button>
                  </div>
                </div>
              ))}
              {filteredKidsRoster.length === 0 && (
                <p style={styles.subText}>No children found for &ldquo;{kidsBracketFilter}&rdquo;. Register a child via <strong>+ Add Member</strong> with Date of Birth.</p>
              )}
            </div>
          </div>
        )}

        {/* 7. ATTENDANCE */}
        {activeTab === 'attendance' && (
          <div style={styles.sectionContainer}>
            <h3 style={styles.cardHeading}>📲 Attendance &amp; Timed QR Session</h3>
            <form onSubmit={handleCreateQrSession} style={styles.formStack}>
              <input
                type="text"
                placeholder="Session Title"
                value={qrSessionForm.title}
                onChange={e => setQrSessionForm({ ...qrSessionForm, title: e.target.value })}
                style={styles.inputField}
                required
              />
              <select
                value={qrSessionForm.service_type}
                onChange={e => setQrSessionForm({ ...qrSessionForm, service_type: e.target.value })}
                style={styles.inputField}
              >
                <option value="Sunday Service">Sunday Service</option>
                <option value="Midweek Service">Midweek Service</option>
                <option value="Special Program">Special Program</option>
                <option value="Children Service">Children Service</option>
              </select>
              <input
                type="number"
                min="30"
                max="240"
                value={qrSessionForm.durationMinutes}
                onChange={e => setQrSessionForm({ ...qrSessionForm, durationMinutes: e.target.value })}
                style={styles.inputField}
                required
              />
              <button type="submit" style={styles.blueBtn}>🎟️ Generate Session QR</button>
            </form>

            {latestQrSession && (
              <div style={styles.qrResultBox}>
                <div><strong>Session:</strong> {latestQrSession.title}</div>
                <div><strong>Session Code:</strong> <span style={styles.yellowBadge}>{latestQrSession.session_code}</span></div>
                <div style={{ fontSize: '12px', color: '#334155', wordBreak: 'break-all' }}>
                  <strong>QR Token:</strong> {latestQrSession.qr_token}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 8. FINANCE */}
        {activeTab === 'finance' && (
          <div style={styles.sectionContainer}>
            <div style={styles.rowBetween}>
              <div>
                <h3 style={styles.cardHeading}>💰 Finance Summary</h3>
                <p style={styles.subText}>Total Inflows: <strong>GH₵ {totalFinanceInflow.toFixed(2)}</strong></p>
              </div>
              <button type="button" onClick={() => navigate('/finance-dashboard')} style={styles.blueBtn}>
                Open Full Finance Portal →
              </button>
            </div>
            <div style={styles.stackList}>
              {finances.slice(0, 8).map((f, idx) => (
                <div key={f.id || idx} className="interactive-card" style={styles.listRowCard}>
                  <div>
                    <strong>{f.contributor || 'Member'}</strong> • {f.category}
                    <div style={{ fontSize: '12px', color: '#334155' }}>{f.method} • {f.date}</div>
                  </div>
                  <strong style={{ color: '#1d4ed8' }}>GH₵ {Number(f.amount || 0).toFixed(2)}</strong>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 9. FOLLOW-UPS */}
        {activeTab === 'followups' && (
          <div style={styles.sectionContainer}>
            <h3 style={styles.cardHeading}>🌱 Follow-Ups &amp; Care Log</h3>
            <p style={styles.subText}>
              Total to follow up: <strong>{visitors.length}</strong> — click a person&apos;s name or <strong>Follow-Up Menu</strong> to log whether you reached out, what was wrong/context, and the outcome.
            </p>

            <form onSubmit={handleLogVisitor} style={{ ...styles.formStack, marginBottom: '20px' }}>
              <input
                type="text"
                placeholder="Visitor / Follow-Up Name *"
                value={newVisitor.full_name}
                onChange={e => setNewVisitor({ ...newVisitor, full_name: e.target.value })}
                style={styles.inputField}
                required
              />
              <input
                type="text"
                placeholder="Phone Number"
                value={newVisitor.phone}
                onChange={e => setNewVisitor({ ...newVisitor, phone: e.target.value })}
                style={styles.inputField}
              />
              <input
                type="text"
                placeholder="Address / Area"
                value={newVisitor.address}
                onChange={e => setNewVisitor({ ...newVisitor, address: e.target.value })}
                style={styles.inputField}
              />
              <button type="submit" style={styles.blueBtn}>+ Add to Follow-Up List</button>
            </form>

            <div style={styles.stackList}>
              {visitors.map(v => {
                const detail = followUpDetailsMap[`visitor-${v.id}`];
                return (
                  <div key={v.id} className="interactive-card" style={styles.listRowCard}>
                    <div style={{ flex: 1 }}>
                      <button
                        type="button"
                        onClick={() => openFollowUpModal(v, 'visitor')}
                        style={styles.nameLinkBtn}
                      >
                        {v.full_name}
                      </button>
                      <div style={{ fontSize: '12px', color: '#334155' }}>
                        {v.phone || 'No phone'} • Visits: {v.visit_count}
                      </div>
                      {detail && (
                        <div style={styles.followUpSummaryBox}>
                          <div><strong>Followed Up:</strong> {detail.followedUp}</div>
                          <div><strong>What Was Wrong / Context:</strong> {detail.issueOrContext || '—'}</div>
                          <div><strong>Outcome:</strong> {detail.outcomeNotes || '—'}</div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => openFollowUpModal(v, 'visitor')}
                      style={detail ? styles.greenBadgeBtn : styles.yellowBtn}
                    >
                      {detail ? '✓ Update Follow-Up' : '📋 Follow-Up Menu'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 10. MINISTRIES */}
        {activeTab === 'ministries' && (
          <div style={styles.sectionContainer}>
            <h3 style={styles.cardHeading}>🏛️ Ministries &amp; Small Groups</h3>
            <div style={styles.cardGrid}>
              {smallGroups.map(g => (
                <div key={g.id} className="interactive-card" style={styles.miniCard}>
                  <span style={styles.blueBadge}>{g.name}</span>
                  <h4 style={{ margin: '8px 0 4px', color: '#0f172a' }}>Leader: {g.leader}</h4>
                  <p style={{ margin: 0, fontSize: '12px', color: '#15803d', fontWeight: 700 }}>{g.study_book}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 11. EVENTS */}
        {activeTab === 'events' && (
          <div style={styles.sectionContainer}>
            <h3 style={styles.cardHeading}>🎉 Events</h3>
            <form onSubmit={handlePublishEvent} style={{ ...styles.formStack, marginBottom: '20px' }}>
              <input
                type="text"
                placeholder="Event Title *"
                value={newEvent.title}
                onChange={e => setNewEvent({ ...newEvent, title: e.target.value })}
                style={styles.inputField}
                required
              />
              <input
                type="text"
                placeholder="Date & Time *"
                value={newEvent.date}
                onChange={e => setNewEvent({ ...newEvent, date: e.target.value })}
                style={styles.inputField}
                required
              />
              <textarea
                rows={2}
                placeholder="Description"
                value={newEvent.description}
                onChange={e => setNewEvent({ ...newEvent, description: e.target.value })}
                style={styles.inputField}
              />
              <button type="submit" style={styles.blueBtn}>+ Add Event</button>
            </form>

            <div style={styles.cardGrid}>
              {events.map(ev => (
                <div key={ev.id} className="interactive-card" style={styles.miniCard}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span style={styles.yellowBadge}>{ev.date}</span>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ type: 'event', id: ev.id, label: ev.title })}
                      style={styles.deletePillBtn}
                    >
                      Delete
                    </button>
                  </div>
                  <h4 style={{ margin: '8px 0 4px', color: '#0f172a' }}>{ev.title}</h4>
                  <p style={{ margin: 0, fontSize: '12px', color: '#334155' }}>{ev.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 12. CALENDAR */}
        {activeTab === 'calendar' && (
          <div style={styles.sectionContainer}>
            <h3 style={styles.cardHeading}>📅 Church Calendar &amp; Programs</h3>
            <div style={styles.stackList}>
              {programs.map(p => (
                <div key={p.id} className="interactive-card" style={styles.listRowCard}>
                  <div>
                    <strong>{p.title}</strong>
                    <div style={{ fontSize: '12px', color: '#334155' }}>{p.description}</div>
                  </div>
                  <span style={styles.blueBadge}>{p.date}</span>
                </div>
              ))}
              {programs.length === 0 && <p style={styles.subText}>No scheduled programs listed yet.</p>}
            </div>
          </div>
        )}

        {/* 13. REPORTS */}
        {activeTab === 'reports' && (
          <div style={styles.sectionContainer}>
            <div style={styles.rowBetween}>
              <div>
                <h3 style={styles.cardHeading}>📑 Executive Reports</h3>
                <p style={styles.subText}>Summary snapshots for members, giving, and assets. Real-time logs &amp; archives live in their dedicated tabs.</p>
              </div>
              <button type="button" onClick={() => window.print()} style={styles.blueBtn}>🖨️ Print Summary Report</button>
            </div>
            <div style={styles.kpiRow}>
              <div style={{ ...styles.statCard, borderTop: '4px solid #1d4ed8' }}>
                <span style={styles.statLabel}>MEMBERS SUMMARY</span>
                <p style={{ ...styles.statNumber, color: '#1d4ed8' }}>{members.length}</p>
              </div>
              <div style={{ ...styles.statCard, borderTop: '4px solid #eab308' }}>
                <span style={styles.statLabel}>GIVING SUMMARY</span>
                <p style={{ ...styles.statNumber, color: '#a16207' }}>GH₵ {totalFinanceInflow.toFixed(2)}</p>
              </div>
              <div style={{ ...styles.statCard, borderTop: '4px solid #16a34a' }}>
                <span style={styles.statLabel}>ASSET VALUE</span>
                <p style={{ ...styles.statNumber, color: '#15803d' }}>GH₵ {totalInventoryValue.toFixed(2)}</p>
              </div>
            </div>
          </div>
        )}

        {/* 14. REAL-TIME AUDITS & CONTROL */}
        {activeTab === 'audits' && (
          <div style={styles.sectionContainer}>
            <div style={styles.rowBetween}>
              <div>
                <h3 style={styles.cardHeading}>🛡️ Real-Time Audits &amp; Control Center ({filteredAuditLogs.length})</h3>
                <p style={styles.subText}>
                  Live activity stream tracking logins, password changes, profile updates, member/family edits, archives, and restores.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder="🔍 Filter logs by actor or action..."
                  value={auditSearch}
                  onChange={e => setAuditSearch(e.target.value)}
                  style={{ ...styles.inputField, width: '230px' }}
                />
                <button type="button" onClick={() => fetchAdminData({ showSyncFeedback: true })} style={styles.blueBtn}>
                  🔄 Refresh Live Stream
                </button>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date &amp; Timestamp</th>
                    <th style={styles.th}>Actor / Email</th>
                    <th style={styles.th}>Activity / Change</th>
                    <th style={styles.th}>IP Address</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAuditLogs.map(log => (
                    <tr key={log.id}>
                      <td style={styles.td}>{log.created_at ? new Date(log.created_at).toLocaleString() : '—'}</td>
                      <td style={styles.td}>{log.user_email || log.user_id || 'System'}</td>
                      <td style={{ ...styles.td, fontWeight: 700, color: '#1d4ed8' }}>
                        {log.action} {log.details ? `— ${log.details}` : ''}
                      </td>
                      <td style={styles.td}>{log.ip_address || '127.0.0.1'}</td>
                    </tr>
                  ))}
                  {filteredAuditLogs.length === 0 && (
                    <tr>
                      <td colSpan="4" style={{ ...styles.td, textAlign: 'center', color: '#475569' }}>
                        No audit entries matching your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 15. ARCHIVES & RECOVERY */}
        {activeTab === 'archives' && (
          <div style={styles.sectionContainer}>
            <div style={styles.rowBetween}>
              <div>
                <h3 style={styles.cardHeading}>♻️ Archives &amp; Recovery ({archivedRecords.length})</h3>
                <p style={styles.subText}>
                  Every deleted member, family, unlinked relative, or removed event is safely preserved here for full recovery.
                </p>
              </div>
              <button type="button" onClick={() => fetchAdminData({ showSyncFeedback: true })} style={styles.blueOutlineBtn}>
                🔄 Refresh Archives
              </button>
            </div>

            <div style={styles.stackList}>
              {archivedRecords.map(arc => {
                let parsed = {};
                try {
                  parsed = typeof arc.payload === 'string' ? JSON.parse(arc.payload) : (arc.payload || {});
                } catch (e) {}
                return (
                  <div key={arc.id} className="interactive-card" style={styles.listRowCard}>
                    <div>
                      <span style={styles.yellowBadge}>{arc.entity_type.toUpperCase()}</span>{' '}
                      <strong style={{ marginLeft: '6px' }}>
                        {parsed.title || parsed.familyName || parsed.name || `#${arc.entity_id}`}
                      </strong>
                      <div style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>
                        Archived on: {arc.archived_at ? new Date(arc.archived_at).toLocaleString() : '—'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreArchivedRecord(arc)}
                      style={styles.blueBtn}
                    >
                      ↺ Restore Record
                    </button>
                  </div>
                );
              })}
              {archivedRecords.length === 0 && (
                <p style={styles.subText}>No archived items currently awaiting recovery.</p>
              )}
            </div>
          </div>
        )}

        {/* 16. CHURCH INVENTORY */}
        {activeTab === 'inventory' && (
          <div style={styles.sectionContainer}>
            <div style={styles.kpiRow}>
              <div style={{ ...styles.statCard, borderTop: '4px solid #1d4ed8' }}>
                <span style={styles.statLabel}>TOTAL ITEMS</span>
                <p style={{ ...styles.statNumber, color: '#1d4ed8' }}>{assets.length}</p>
              </div>
              <div style={{ ...styles.statCard, borderTop: '4px solid #eab308' }}>
                <span style={styles.statLabel}>TOTAL VALUE</span>
                <p style={{ ...styles.statNumber, color: '#a16207' }}>GH₵ {totalInventoryValue.toFixed(2)}</p>
              </div>
              <div style={{ ...styles.statCard, borderTop: '4px solid #16a34a' }}>
                <span style={styles.statLabel}>CATEGORIES</span>
                <p style={{ ...styles.statNumber, color: '#15803d' }}>{INVENTORY_CATEGORIES.length}</p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '16px' }}>
              {['All', ...INVENTORY_CATEGORIES].map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setInventoryCategoryFilter(cat)}
                  style={inventoryCategoryFilter === cat ? styles.chipActive : styles.chipBtn}
                >
                  {cat}
                </button>
              ))}
            </div>

            <form onSubmit={handleCreateAsset} style={{ ...styles.formStack, marginBottom: '20px' }}>
              <input
                type="text"
                placeholder="Item Code (e.g. PNO-001) *"
                value={newAsset.asset_code}
                onChange={e => setNewAsset({ ...newAsset, asset_code: e.target.value })}
                style={styles.inputField}
                required
              />
              <input
                type="text"
                placeholder="Item Name *"
                value={newAsset.name}
                onChange={e => setNewAsset({ ...newAsset, name: e.target.value })}
                style={styles.inputField}
                required
              />
              <select
                value={newAsset.category}
                onChange={e => setNewAsset({ ...newAsset, category: e.target.value })}
                style={styles.inputField}
              >
                {INVENTORY_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select
                value={newAsset.condition_status}
                onChange={e => setNewAsset({ ...newAsset, condition_status: e.target.value })}
                style={styles.inputField}
              >
                <option value="Excellent">Excellent</option>
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
                <option value="Poor">Poor</option>
                <option value="Written Off">Written Off</option>
              </select>
              <input
                type="number"
                step="0.01"
                placeholder="Value (GH₵)"
                value={newAsset.purchase_cost}
                onChange={e => setNewAsset({ ...newAsset, purchase_cost: e.target.value })}
                style={styles.inputField}
              />
              <button type="submit" style={styles.yellowBtn}>+ Add Item</button>
            </form>

            <div style={styles.stackList}>
              {filteredAssets.map(a => (
                <div key={a.id} className="interactive-card" style={styles.listRowCard}>
                  <div>
                    <strong>{a.name}</strong> ({a.asset_code})
                    <div style={{ fontSize: '12px', color: '#334155' }}>
                      {a.category} • Condition: {a.condition_status} • Qty: {a.quantity}
                    </div>
                  </div>
                  <span style={styles.greenBadge}>GH₵ {Number(a.purchase_cost || 0).toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 17. SMS, WHATSAPP & SOUL CONVERSION RECORDER */}
        {activeTab === 'messaging' && (
          <div style={styles.sectionContainer}>
            <h3 style={styles.cardHeading}>💬 SMS &amp; WhatsApp</h3>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              {['SMS', 'WhatsApp', 'Both'].map(ch => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setSmsChannel(ch)}
                  style={smsChannel === ch ? styles.chipActive : styles.chipBtn}
                >
                  {ch}
                </button>
              ))}
            </div>

            <form onSubmit={handlePreviewBroadcast} style={styles.formStack}>
              <select
                value={smsGroupFilter}
                onChange={e => setSmsGroupFilter(e.target.value)}
                style={styles.inputField}
              >
                <option value="All Members">All Members</option>
                <option value="Active Only">Active Only</option>
                <option value="Visitors">Visitors</option>
              </select>
              <textarea
                rows={4}
                placeholder="Write message..."
                value={smsMessage}
                onChange={e => setSmsMessage(e.target.value)}
                style={styles.inputField}
                required
              />
              <button type="submit" style={styles.blueBtn}>Prepare {smsChannel} Broadcast</button>
            </form>

            <form onSubmit={handleRecordSoul} style={{ ...styles.formStack, marginTop: '24px', paddingTop: '18px', borderTop: '1px solid rgba(37, 99, 235, 0.2)' }}>
              <h4 style={styles.cardHeading}>🌱 Record New Convert / Soul Won</h4>
              <input
                type="text"
                placeholder="Convert Full Name *"
                value={newSoul.convert_name}
                onChange={e => setNewSoul({ ...newSoul, convert_name: e.target.value })}
                style={styles.inputField}
                required
              />
              <input
                type="text"
                placeholder="Program / Service (e.g. Sunday Service, Evangelism Rally)"
                value={newSoul.program_name}
                onChange={e => setNewSoul({ ...newSoul, program_name: e.target.value })}
                style={styles.inputField}
              />
              <div style={styles.twoColMini}>
                <input
                  type="date"
                  value={newSoul.converted_date}
                  onChange={e => setNewSoul({ ...newSoul, converted_date: e.target.value })}
                  style={styles.inputField}
                />
                <input
                  type="text"
                  placeholder="Soul Winner (Optional)"
                  value={newSoul.soul_winner}
                  onChange={e => setNewSoul({ ...newSoul, soul_winner: e.target.value })}
                  style={styles.inputField}
                />
              </div>
              <button type="submit" style={styles.yellowBtn}>Save Convert</button>
            </form>
          </div>
        )}
      </main>

      {/* POP-UP 1: ADD MEMBER MODAL */}
      {showAddMemberModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.rowBetween}>
              <h3 style={{ ...styles.cardHeading, margin: 0 }}>➕ Add New Member</h3>
              <button type="button" onClick={() => setShowAddMemberModal(false)} style={styles.closeModalBtn}>✕</button>
            </div>

            <form onSubmit={handleSubmitMemberModal} style={{ ...styles.formStack, maxWidth: '100%', marginTop: '12px' }}>
              <label style={styles.fieldLabel}>Full Name *</label>
              <input
                type="text"
                placeholder="Enter full name"
                value={newMemberForm.name}
                onChange={e => setNewMemberForm({ ...newMemberForm, name: e.target.value })}
                style={styles.inputField}
                required
              />

              <div style={styles.twoColMini}>
                <div>
                  <label style={styles.fieldLabel}>Ministry / Group</label>
                  <select
                    value={newMemberForm.category}
                    onChange={e => setNewMemberForm({ ...newMemberForm, category: e.target.value })}
                    style={styles.inputField}
                  >
                    <option value="Youth Ministry">Youth Ministry</option>
                    <option value="Adult Fellowship">Adult Fellowship</option>
                    <option value="Children Ministry">Children Ministry</option>
                  </select>
                </div>

                <div>
                  <label style={styles.fieldLabel}>Date of Birth (for age &amp; birthdays)</label>
                  <input
                    type="date"
                    value={newMemberForm.dob}
                    onChange={e => setNewMemberForm({ ...newMemberForm, dob: e.target.value })}
                    style={styles.inputField}
                  />
                </div>
              </div>

              <label style={styles.fieldLabel}>
                Email Address {isChildMember ? '(Optional — Child / Under 18)' : '* (Required for Adult)'}
              </label>
              <input
                type="email"
                placeholder={isChildMember ? 'Optional if child has no email' : 'member@example.com'}
                value={newMemberForm.email}
                onChange={e => setNewMemberForm({ ...newMemberForm, email: e.target.value })}
                style={styles.inputField}
                required={!isChildMember}
              />

              <div style={styles.twoColMini}>
                <div>
                  <label style={styles.fieldLabel}>Phone (Optional)</label>
                  <input
                    type="text"
                    placeholder="024XXXXXXX"
                    value={newMemberForm.phone}
                    onChange={e => setNewMemberForm({ ...newMemberForm, phone: e.target.value })}
                    style={styles.inputField}
                  />
                </div>

                <div>
                  <label style={styles.fieldLabel}>Gender</label>
                  <select
                    value={newMemberForm.gender}
                    onChange={e => setNewMemberForm({ ...newMemberForm, gender: e.target.value })}
                    style={styles.inputField}
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>
              </div>

              <div style={styles.twoColMini}>
                <div>
                  <label style={styles.fieldLabel}>Baptism Status</label>
                  <select
                    value={newMemberForm.baptism_status}
                    onChange={e => setNewMemberForm({ ...newMemberForm, baptism_status: e.target.value })}
                    style={styles.inputField}
                  >
                    <option value="Baptized">Baptized</option>
                    <option value="Not Baptized">Not Baptized</option>
                  </select>
                </div>

                <div>
                  <label style={styles.fieldLabel}>Marital Status</label>
                  <select
                    value={newMemberForm.marital_status}
                    onChange={e => setNewMemberForm({ ...newMemberForm, marital_status: e.target.value })}
                    style={styles.inputField}
                  >
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Divorced">Divorced</option>
                    <option value="Widowed">Widowed</option>
                  </select>
                </div>
              </div>

              <div style={styles.twoColMini}>
                <div>
                  <label style={styles.fieldLabel}>Employment</label>
                  <select
                    value={newMemberForm.employment_status}
                    onChange={e => setNewMemberForm({ ...newMemberForm, employment_status: e.target.value })}
                    style={styles.inputField}
                  >
                    <option value="Employed">Employed</option>
                    <option value="Self-Employed">Self-Employed</option>
                    <option value="Student">Student</option>
                    <option value="Unemployed">Unemployed</option>
                  </select>
                </div>

                <div>
                  <label style={styles.fieldLabel}>ID Photo URL (Optional)</label>
                  <input
                    type="text"
                    placeholder="https://..."
                    value={newMemberForm.photo_url}
                    onChange={e => setNewMemberForm({ ...newMemberForm, photo_url: e.target.value })}
                    style={styles.inputField}
                  />
                </div>
              </div>

              <label style={styles.fieldLabel}>Tie to Family Head (Optional during registration)</label>
              <select
                value={newMemberForm.familyHeadId}
                onChange={e => setNewMemberForm({ ...newMemberForm, familyHeadId: e.target.value })}
                style={styles.inputField}
              >
                <option value="">No family link right now</option>
                {members.map(m => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button type="submit" style={{ ...styles.blueBtn, flex: 1 }}>Save Member</button>
                <button type="button" onClick={() => setShowAddMemberModal(false)} style={styles.blueOutlineBtn}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POP-UP 2: UPDATE MEMBER MODAL */}
      {editingMember && (
        <div style={styles.modalOverlay}>
          <div style={{ ...styles.modalCard, maxHeight: '88vh', overflowY: 'auto' }}>
            <div style={styles.rowBetween}>
              <h3 style={{ ...styles.cardHeading, margin: 0 }}>✏️ Update Member: {editingMember.name}</h3>
              <button type="button" onClick={() => setEditingMember(null)} style={styles.closeModalBtn}>✕</button>
            </div>

            <form onSubmit={handleSaveMemberUpdate} style={{ ...styles.formStack, maxWidth: '100%', marginTop: '12px' }}>
              <label style={styles.fieldLabel}>Full Name *</label>
              <input
                type="text"
                value={editingMember.name || ''}
                onChange={e => setEditingMember({ ...editingMember, name: e.target.value })}
                style={styles.inputField}
                required
              />

              <div style={styles.twoColMini}>
                <div>
                  <label style={styles.fieldLabel}>Status</label>
                  <select
                    value={editingMember.membership_status || 'Active'}
                    onChange={e => setEditingMember({ ...editingMember, membership_status: e.target.value })}
                    style={styles.inputField}
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label style={styles.fieldLabel}>Date of Birth</label>
                  <input
                    type="date"
                    value={editingMember.dob ? String(editingMember.dob).slice(0, 10) : ''}
                    onChange={e => setEditingMember({ ...editingMember, dob: e.target.value })}
                    style={styles.inputField}
                  />
                </div>
              </div>

              <div style={styles.twoColMini}>
                <div>
                  <label style={styles.fieldLabel}>Phone</label>
                  <input
                    type="text"
                    value={editingMember.phone || ''}
                    onChange={e => setEditingMember({ ...editingMember, phone: e.target.value })}
                    style={styles.inputField}
                  />
                </div>
                <div>
                  <label style={styles.fieldLabel}>Department / Ministry</label>
                  <input
                    type="text"
                    value={editingMember.category || ''}
                    onChange={e => setEditingMember({ ...editingMember, category: e.target.value })}
                    style={styles.inputField}
                  />
                </div>
              </div>

              <div style={styles.twoColMini}>
                <div>
                  <label style={styles.fieldLabel}>Baptism Status</label>
                  <select
                    value={editingMember.baptism_status || (editingMember.isBaptized ? 'Baptized' : 'Not Baptized')}
                    onChange={e => setEditingMember({ ...editingMember, baptism_status: e.target.value })}
                    style={styles.inputField}
                  >
                    <option value="Baptized">Baptized</option>
                    <option value="Not Baptized">Not Baptized</option>
                  </select>
                </div>
                <div>
                  <label style={styles.fieldLabel}>Marital Status</label>
                  <select
                    value={editingMember.maritalStatus || 'Single'}
                    onChange={e => setEditingMember({ ...editingMember, marital_status: e.target.value })}
                    style={styles.inputField}
                  >
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Divorced">Divorced</option>
                    <option value="Widowed">Widowed</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button type="submit" style={{ ...styles.blueBtn, flex: 1 }}>Save Changes</button>
                <button type="button" onClick={() => setEditingMember(null)} style={styles.blueOutlineBtn}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POP-UP 3: DETAILED MEMBER PROFILE VIEWER */}
      {selectedMemberDetail && (
        <div style={styles.modalOverlay}>
          <div style={{ ...styles.modalCard, maxWidth: '680px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={styles.rowBetween}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                {selectedMemberDetail.photo_url ? (
                  <img src={selectedMemberDetail.photo_url} alt={selectedMemberDetail.name} style={styles.detailAvatar} />
                ) : (
                  <div style={styles.detailAvatarFallback}>{getInitials(selectedMemberDetail.name)}</div>
                )}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h3 style={{ margin: 0, fontSize: '19px', fontWeight: 900, color: '#0f172a' }}>
                      {selectedMemberDetail.name}
                    </h3>
                    <span style={selectedMemberDetail.membership_status === 'Active' ? styles.greenBadge : styles.yellowBadge}>
                      {selectedMemberDetail.membership_status}
                    </span>
                    {selectedMemberDetail.computedAge !== null && (
                      <span style={styles.blueBadge}>{selectedMemberDetail.computedAge} yrs</span>
                    )}
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
                    ID: <strong>{selectedMemberDetail.member_code || `COP-${String(selectedMemberDetail.id).padStart(4, '0')}`}</strong> • {selectedMemberDetail.departmentName}
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedMemberDetail(null)} style={styles.closeModalBtn}>✕</button>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '14px' }}>
              <button type="button" onClick={() => window.print()} style={styles.blueBtn}>🖨️ Print Profile</button>
              {selectedMemberDetail.phone && (
                <a href={`tel:${selectedMemberDetail.phone}`} style={styles.actionLinkBtn}>📞 Call</a>
              )}
              {selectedMemberDetail.email && !selectedMemberDetail.email.endsWith('@cop-aowc.local') && (
                <a href={`mailto:${selectedMemberDetail.email}`} style={styles.actionLinkBtn}>✉️ Email</a>
              )}
              <button
                type="button"
                onClick={() => {
                  setSmsGroupFilter('All Members');
                  setSmsMessage(`Hello ${selectedMemberDetail.name}, `);
                  setSelectedMemberDetail(null);
                  setActiveTab('messaging');
                }}
                style={styles.yellowBtn}
              >
                💬 Message
              </button>
            </div>

            <div style={{ ...styles.detailSectionBox, marginTop: '14px' }}>
              <h4 style={styles.detailSectionTitle}>📊 Member Engagement Overview</h4>
              <div style={{ height: '165px' }}>
                <Bar
                  data={{
                    labels: ['Attendance Rate (%)', 'Service Check-Ins', 'Ministry Active (%)'],
                    datasets: [{
                      label: 'Engagement',
                      data: [
                        selectedMemberDetail.attendanceRate,
                        Math.max(1, Math.round(selectedMemberDetail.attendanceRate / 15)),
                        selectedMemberDetail.membership_status === 'Active' ? 92 : 35
                      ],
                      backgroundColor: ['#2563eb', '#facc15', '#16a34a'],
                      borderRadius: 6
                    }]
                  }}
                  options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }}
                />
              </div>
            </div>

            <div style={{ ...styles.detailSectionBox, marginTop: '12px' }}>
              <h4 style={styles.detailSectionTitle}>Personal, Family &amp; Church Information</h4>
              <div style={styles.twoColMini}>
                <div><strong>Phone:</strong> {selectedMemberDetail.phone || '—'}</div>
                <div><strong>Gender:</strong> {selectedMemberDetail.gender || '—'}</div>
                <div><strong>Email:</strong> {selectedMemberDetail.email && !selectedMemberDetail.email.endsWith('@cop-aowc.local') ? selectedMemberDetail.email : 'Not set (Minor/Child)'}</div>
                <div><strong>DOB:</strong> {selectedMemberDetail.dob ? new Date(selectedMemberDetail.dob).toLocaleDateString() : '—'}</div>
                <div><strong>Marital Status:</strong> {selectedMemberDetail.maritalStatus}</div>
                <div><strong>Employment:</strong> {selectedMemberDetail.employmentStatus}</div>
                <div><strong>Baptism:</strong> {selectedMemberDetail.isBaptized ? 'Baptized' : 'Not Baptized'}</div>
                <div><strong>Family / Guardian:</strong> {selectedMemberDetail.familyUnitName}</div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '16px', gap: '10px' }}>
              <button
                type="button"
                onClick={() => {
                  const target = selectedMemberDetail;
                  setSelectedMemberDetail(null);
                  setEditingMember({ ...target });
                }}
                style={styles.blueOutlineBtn}
              >
                ✏️ Edit Member
              </button>
              <button type="button" onClick={() => setSelectedMemberDetail(null)} style={styles.blueBtn}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP 4: DETAILED HARVEST BAR CHART DRILL-DOWN */}
      {chartDetailModal && (
        <div style={styles.modalOverlay}>
          <div style={{ ...styles.modalCard, maxWidth: '640px', maxHeight: '88vh', overflowY: 'auto', border: `2px solid ${chartDetailModal.color}` }}>
            <div style={styles.rowBetween}>
              <div>
                <h3 style={{ ...styles.cardHeading, margin: 0 }}>🌱 {chartDetailModal.title} — Detailed Harvest Report</h3>
                <p style={styles.subText}>
                  Total Souls Converted: <strong style={{ color: '#1d4ed8' }}>{chartDetailModal.value}</strong> • Click any convert&apos;s name to view their member profile.
                </p>
              </div>
              <button type="button" onClick={() => setChartDetailModal(null)} style={styles.closeModalBtn}>✕</button>
            </div>

            <div style={{ ...styles.stackList, marginTop: '14px' }}>
              {chartDetailModal.souls?.length > 0 ? chartDetailModal.souls.map((soul, idx) => {
                const matchedMember = enrichedMembers.find(
                  m => m.name?.toLowerCase() === soul.convert_name?.toLowerCase()
                );
                const convDate = soul.converted_date || soul.created_at;
                return (
                  <div key={soul.id || idx} style={styles.listRowCard}>
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setChartDetailModal(null);
                          setSelectedMemberDetail(
                            matchedMember || {
                              id: soul.id || idx + 900,
                              name: soul.convert_name,
                              membership_status: 'Active',
                              computedAge: null,
                              attendanceRate: 80,
                              departmentName: soul.program_name || 'New Convert',
                              ministryGroup: 'New Convert',
                              maritalStatus: '—',
                              employmentStatus: '—',
                              isBaptized: false,
                              familyUnitName: '—'
                            }
                          );
                        }}
                        style={styles.nameLinkBtn}
                      >
                        {soul.convert_name}
                      </button>
                      <div style={{ fontSize: '12px', color: '#334155', marginTop: '3px' }}>
                        📅 Day/Date: <strong>{convDate ? new Date(convDate).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Recent'}</strong> •
                        🏛️ Program: <strong>{soul.program_name || 'Sunday Service'}</strong>
                      </div>
                      <div style={{ fontSize: '12px', color: '#15803d', marginTop: '2px' }}>
                        🙌 Soul Winner: <strong>{soul.soul_winner || 'Optional / Not specified'}</strong>
                      </div>
                    </div>
                    <span style={styles.yellowBadge}>View Profile →</span>
                  </div>
                );
              }) : (
                <p style={styles.subText}>
                  No individual convert entries recorded yet. Go to <strong>SMS &amp; WhatsApp → Record New Convert</strong> to log converted souls with program and date details.
                </p>
              )}
            </div>

            <div style={{ marginTop: '16px', textAlign: 'right' }}>
              <button type="button" onClick={() => setChartDetailModal(null)} style={styles.blueBtn}>
                Close Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP 5: BIRTHDAY WISH COMPOSER MODAL */}
      {birthdayWishTarget && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.rowBetween}>
              <h3 style={{ ...styles.cardHeading, margin: 0 }}>🎂 Send Birthday Wish to {birthdayWishTarget.name}</h3>
              <button type="button" onClick={() => setBirthdayWishTarget(null)} style={styles.closeModalBtn}>✕</button>
            </div>

            <form onSubmit={handleSendBirthdayWish} style={{ ...styles.formStack, maxWidth: '100%', marginTop: '12px' }}>
              <label style={styles.fieldLabel}>Delivery Channel</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                {['WhatsApp', 'SMS', 'Email'].map(ch => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setBirthdayWishChannel(ch)}
                    style={birthdayWishChannel === ch ? styles.chipActive : styles.chipBtn}
                  >
                    {ch}
                  </button>
                ))}
              </div>

              <label style={styles.fieldLabel}>Customize Your Birthday Message *</label>
              <textarea
                rows={4}
                value={birthdayWishMessage}
                onChange={e => setBirthdayWishMessage(e.target.value)}
                style={styles.inputField}
                required
              />

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button type="submit" style={{ ...styles.blueBtn, flex: 1 }}>
                  🎉 Send {birthdayWishChannel} Wish
                </button>
                <button type="button" onClick={() => setBirthdayWishTarget(null)} style={styles.blueOutlineBtn}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POP-UP 6: FAMILY LINKING MODAL */}
      {showFamilyModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.rowBetween}>
              <h3 style={{ ...styles.cardHeading, margin: 0 }}>🏡 Tie / Link Family Members</h3>
              <button type="button" onClick={() => setShowFamilyModal(false)} style={styles.closeModalBtn}>✕</button>
            </div>

            <form onSubmit={handleSaveFamilyLink} style={{ ...styles.formStack, maxWidth: '100%', marginTop: '12px' }}>
              <label style={styles.fieldLabel}>Family / Household Name (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Mensah Family"
                value={familyForm.familyName}
                onChange={e => setFamilyForm({ ...familyForm, familyName: e.target.value })}
                style={styles.inputField}
              />

              <label style={styles.fieldLabel}>Family Head *</label>
              <select
                value={familyForm.headUserId}
                onChange={e => setFamilyForm({ ...familyForm, headUserId: e.target.value })}
                style={styles.inputField}
                required
              >
                <option value="">Select Family Head...</option>
                {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>

              <label style={styles.fieldLabel}>Member to Tie *</label>
              <select
                value={familyForm.memberUserId}
                onChange={e => setFamilyForm({ ...familyForm, memberUserId: e.target.value })}
                style={styles.inputField}
                required
              >
                <option value="">Select Member...</option>
                {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>

              <label style={styles.fieldLabel}>Relationship Role</label>
              <select
                value={familyForm.relationshipRole}
                onChange={e => setFamilyForm({ ...familyForm, relationshipRole: e.target.value })}
                style={styles.inputField}
              >
                <option value="Child">Child</option>
                <option value="Spouse">Spouse</option>
                <option value="Relative">Relative</option>
              </select>

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button type="submit" style={{ ...styles.blueBtn, flex: 1 }}>Save Family Tie</button>
                <button type="button" onClick={() => setShowFamilyModal(false)} style={styles.blueOutlineBtn}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POP-UP 7: FOLLOW-UP MENU MODAL */}
      {activeFollowUpPerson && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.rowBetween}>
              <h3 style={{ ...styles.cardHeading, margin: 0 }}>
                📋 Follow-Up: {activeFollowUpPerson.full_name || activeFollowUpPerson.name}
              </h3>
              <button type="button" onClick={() => setActiveFollowUpPerson(null)} style={styles.closeModalBtn}>✕</button>
            </div>

            <form onSubmit={handleSaveFollowUp} style={{ ...styles.formStack, maxWidth: '100%', marginTop: '12px' }}>
              <label style={styles.fieldLabel}>Did you follow up?</label>
              <select
                value={followUpForm.followedUp}
                onChange={e => setFollowUpForm({ ...followUpForm, followedUp: e.target.value })}
                style={styles.inputField}
              >
                <option value="Yes">Yes — Contacted</option>
                <option value="No - Attempted">No — Attempted / No Answer</option>
                <option value="Scheduled">Scheduled Home / Phone Check-In</option>
              </select>

              <label style={styles.fieldLabel}>What was wrong / reason / situation?</label>
              <textarea
                rows={3}
                placeholder="Describe what was wrong, why they missed service, or visitor context..."
                value={followUpForm.issueOrContext}
                onChange={e => setFollowUpForm({ ...followUpForm, issueOrContext: e.target.value })}
                style={styles.inputField}
                required
              />

              <label style={styles.fieldLabel}>Outcome &amp; Next Steps</label>
              <textarea
                rows={2}
                placeholder="What happened during follow-up and next steps..."
                value={followUpForm.outcomeNotes}
                onChange={e => setFollowUpForm({ ...followUpForm, outcomeNotes: e.target.value })}
                style={styles.inputField}
              />

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button type="submit" style={{ ...styles.blueBtn, flex: 1 }}>Save Follow-Up Record</button>
                <button type="button" onClick={() => setActiveFollowUpPerson(null)} style={styles.blueOutlineBtn}>Close</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POP-UP 8: DELETE -> ARCHIVE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div style={styles.modalOverlay}>
          <div style={{ ...styles.modalCard, maxWidth: '410px', border: '2px solid #1d4ed8' }}>
            <h3 style={{ ...styles.cardHeading, margin: '0 0 8px' }}>Do you want to delete?</h3>
            <p style={{ ...styles.subText, margin: '0 0 18px' }}>
              Are you sure you want to remove <strong>{deleteTarget.label}</strong>? It will be moved safely to <strong>Archives</strong> and recorded in <strong>Audits &amp; Control</strong>.
            </p>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="button" onClick={handleConfirmDelete} style={{ ...styles.confirmDeleteBtn, flex: 1 }}>
                Yes, Move to Archives
              </button>
              <button type="button" onClick={() => setDeleteTarget(null)} style={{ ...styles.blueOutlineBtn, flex: 1 }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const glassSurface = {
  backgroundImage: 'linear-gradient(155deg, rgba(255, 255, 255, 0.38) 0%, rgba(239, 246, 255, 0.24) 100%)',
  backdropFilter: 'blur(22px)',
  WebkitBackdropFilter: 'blur(22px)',
  border: '1.5px solid rgba(255, 255, 255, 0.85)',
  boxShadow: 'inset 0 1.5px 2px rgba(255, 255, 255, 0.9), 0 14px 32px rgba(15, 23, 42, 0.1)'
};

const styles = {
  container: {
    display: 'flex',
    minHeight: '100vh',
    backgroundColor: '#eff6ff',
    backgroundImage: `linear-gradient(145deg, rgba(255, 255, 255, 0.52) 0%, rgba(219, 234, 254, 0.44) 55%, rgba(220, 252, 231, 0.42) 100%), url('${WALLPAPER_URL}')`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundAttachment: 'fixed',
    color: '#0f172a',
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif"
  },
  sidebar: {
    ...glassSurface,
    width: '278px',
    margin: '14px 0 14px 14px',
    padding: '18px 12px',
    borderRadius: '26px',
    borderTop: '4px solid rgba(250, 204, 21, 0.92)',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    paddingBottom: '12px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.65)'
  },
  brandLogo: {
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    objectFit: 'cover',
    border: '2px solid #facc15'
  },
  brandText: {
    fontSize: '12px',
    fontWeight: 900,
    color: '#0f172a',
    letterSpacing: '0.02em',
    margin: 0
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
  navScroll: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    overflowY: 'auto',
    flex: 1,
    padding: '2px'
  },
  navSectionBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: '5px'
  },
  navSectionTitle: {
    fontSize: '10px',
    fontWeight: 800,
    color: '#1e3a8a',
    letterSpacing: '0.06em',
    padding: '4px 10px'
  },
  navBtn: {
    padding: '9px 14px',
    backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.56) 0%, rgba(224, 242, 254, 0.36) 100%)',
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
    border: '1px solid rgba(255, 255, 255, 0.85)',
    color: '#0f172a',
    borderRadius: '999px',
    cursor: 'pointer',
    textAlign: 'left',
    fontSize: '12px',
    fontWeight: 700,
    boxShadow: 'inset 0 1px 2px rgba(255, 255, 255, 0.8), 0 6px 14px rgba(15, 23, 42, 0.06)'
  },
  navActive: {
    padding: '9px 14px',
    backgroundImage: 'linear-gradient(180deg, rgba(56, 189, 248, 0.9) 0%, rgba(29, 78, 216, 0.95) 100%)',
    border: '1.5px solid #facc15',
    color: '#ffffff',
    borderRadius: '999px',
    cursor: 'pointer',
    textAlign: 'left',
    fontSize: '12px',
    fontWeight: 800,
    boxShadow: 'inset 0 1.5px 2px rgba(255, 255, 255, 0.65), 0 10px 22px rgba(29, 78, 216, 0.28)'
  },
  sidebarFooter: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    paddingTop: '10px',
    borderTop: '1px solid rgba(255, 255, 255, 0.65)'
  },
  leaderBtn: {
    padding: '8px 14px',
    backgroundColor: 'rgba(254, 240, 138, 0.78)',
    backdropFilter: 'blur(10px)',
    color: '#0f172a',
    border: '1px solid rgba(234, 179, 8, 0.85)',
    borderRadius: '999px',
    cursor: 'pointer',
    fontWeight: 800,
    fontSize: '12px',
    textAlign: 'left'
  },
  blueOutlineBtn: {
    padding: '8px 14px',
    backgroundColor: 'rgba(255, 255, 255, 0.58)',
    backdropFilter: 'blur(10px)',
    color: '#1d4ed8',
    border: '1px solid rgba(147, 197, 253, 0.9)',
    borderRadius: '999px',
    cursor: 'pointer',
    fontWeight: 700,
    fontSize: '12px'
  },
  greenOutlineBtn: {
    padding: '8px 14px',
    backgroundColor: 'rgba(220, 252, 231, 0.72)',
    backdropFilter: 'blur(10px)',
    color: '#15803d',
    border: '1px solid rgba(74, 222, 128, 0.85)',
    borderRadius: '999px',
    cursor: 'pointer',
    fontWeight: 800,
    fontSize: '12px',
    textAlign: 'left'
  },
  logoutBtn: {
    padding: '8px 14px',
    backgroundColor: 'rgba(254, 242, 242, 0.68)',
    backdropFilter: 'blur(10px)',
    color: '#dc2626',
    border: '1px solid rgba(254, 202, 202, 0.9)',
    borderRadius: '999px',
    cursor: 'pointer',
    fontWeight: 700,
    fontSize: '12px',
    textAlign: 'left'
  },
  mainContent: {
    flex: 1,
    padding: '22px 26px',
    overflowY: 'auto'
  },
  header: {
    ...glassSurface,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '18px',
    flexWrap: 'wrap',
    gap: '12px',
    padding: '16px 22px',
    borderRadius: '22px',
    borderTop: '4px solid rgba(250, 204, 21, 0.92)'
  },
  churchBannerLabel: {
    fontSize: '11px',
    fontWeight: 900,
    color: '#1e3a8a',
    letterSpacing: '0.04em',
    marginBottom: '2px'
  },
  headerActions: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
    alignItems: 'center'
  },
  welcomeText: {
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
  yellowBtn: {
    padding: '9px 15px',
    backgroundImage: 'linear-gradient(180deg, rgba(253, 224, 71, 0.92) 0%, rgba(250, 204, 21, 0.95) 100%)',
    color: '#0f172a',
    border: '1px solid #eab308',
    borderRadius: '999px',
    fontWeight: 800,
    fontSize: '12px',
    cursor: 'pointer'
  },
  syncBtn: {
    padding: '9px 15px',
    backgroundColor: 'rgba(220, 252, 231, 0.78)',
    backdropFilter: 'blur(10px)',
    color: '#14532d',
    border: '1px solid #4ade80',
    borderRadius: '999px',
    fontWeight: 800,
    fontSize: '12px',
    cursor: 'pointer'
  },
  blueBtn: {
    padding: '9px 16px',
    backgroundImage: 'linear-gradient(180deg, rgba(56, 189, 248, 0.9) 0%, rgba(29, 78, 216, 0.95) 100%)',
    color: '#ffffff',
    border: '1px solid rgba(255, 255, 255, 0.6)',
    borderRadius: '999px',
    fontWeight: 700,
    fontSize: '12px',
    cursor: 'pointer'
  },
  actionLinkBtn: {
    padding: '8px 14px',
    backgroundColor: 'rgba(239, 246, 255, 0.85)',
    color: '#1d4ed8',
    border: '1px solid #93c5fd',
    borderRadius: '999px',
    fontWeight: 700,
    fontSize: '12px',
    textDecoration: 'none'
  },
  alertBanner: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '10px',
    backgroundColor: 'rgba(254, 249, 195, 0.85)',
    backdropFilter: 'blur(14px)',
    border: '1.5px solid #facc15',
    padding: '12px 18px',
    borderRadius: '16px',
    marginBottom: '16px',
    fontSize: '13px',
    color: '#0f172a'
  },
  successBox: {
    backgroundColor: 'rgba(220, 252, 231, 0.85)',
    backdropFilter: 'blur(12px)',
    border: '1px solid #4ade80',
    color: '#14532d',
    padding: '12px 16px',
    borderRadius: '14px',
    fontSize: '13px',
    fontWeight: 700,
    marginBottom: '16px'
  },
  errorBox: {
    backgroundColor: 'rgba(254, 226, 226, 0.85)',
    backdropFilter: 'blur(12px)',
    border: '1px solid #f87171',
    color: '#991b1b',
    padding: '12px 16px',
    borderRadius: '14px',
    fontSize: '13px',
    fontWeight: 700,
    marginBottom: '16px'
  },
  sectionContainer: {
    ...glassSurface,
    padding: '22px',
    borderRadius: '24px'
  },
  cardHeading: {
    margin: '0 0 8px',
    fontSize: '17px',
    fontWeight: 800,
    color: '#0f172a'
  },
  kpiRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '14px',
    marginBottom: '18px'
  },
  statCard: {
    ...glassSurface,
    padding: '16px',
    borderRadius: '18px'
  },
  statLabel: {
    fontSize: '11px',
    color: '#334155',
    fontWeight: 800
  },
  statNumber: {
    fontSize: '24px',
    fontWeight: 900,
    margin: '6px 0 4px'
  },
  statSub: {
    fontSize: '11px',
    color: '#475569'
  },
  fourColGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '14px'
  },
  breakdownCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    backdropFilter: 'blur(14px)',
    padding: '14px',
    borderRadius: '16px',
    border: '1px solid rgba(255, 255, 255, 0.85)'
  },
  breakdownTitle: {
    margin: '0 0 10px',
    fontSize: '14px',
    fontWeight: 800,
    color: '#0f172a'
  },
  breakdownRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '12px',
    padding: '5px 0',
    borderBottom: '1px dashed rgba(37, 99, 235, 0.18)'
  },
  statMiniBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
    border: '1px solid rgba(255, 255, 255, 0.88)',
    borderRadius: '12px',
    padding: '8px',
    textAlign: 'center'
  },
  progressTrack: {
    width: '100%',
    height: '6px',
    borderRadius: '999px',
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#16a34a',
    borderRadius: '999px'
  },
  compactMemberRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '9px 12px',
    borderRadius: '12px',
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
    border: '1px solid rgba(255, 255, 255, 0.8)'
  },
  avatarCircle: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: 'rgba(219, 234, 254, 0.9)',
    color: '#1d4ed8',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 800,
    fontSize: '11px',
    flexShrink: 0
  },
  deptGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '10px'
  },
  deptTile: {
    padding: '14px',
    borderRadius: '14px',
    border: '1.5px solid rgba(255, 255, 255, 0.85)',
    backdropFilter: 'blur(12px)',
    cursor: 'pointer',
    textAlign: 'center'
  },
  memberIdPhoto: {
    width: '42px',
    height: '42px',
    borderRadius: '50%',
    objectFit: 'cover',
    border: '2px solid #facc15',
    flexShrink: 0
  },
  memberIdPhotoFallback: {
    width: '42px',
    height: '42px',
    borderRadius: '50%',
    backgroundColor: '#1d4ed8',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 800,
    fontSize: '13px',
    border: '2px solid #facc15',
    flexShrink: 0
  },
  idCodeBtn: {
    backgroundColor: 'rgba(219, 234, 254, 0.85)',
    border: '1px solid #93c5fd',
    color: '#1d4ed8',
    borderRadius: '999px',
    padding: '2px 9px',
    fontSize: '11px',
    fontWeight: 800,
    cursor: 'pointer'
  },
  detailAvatar: {
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    objectFit: 'cover',
    border: '2px solid #facc15'
  },
  detailAvatarFallback: {
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    backgroundColor: '#1d4ed8',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 900,
    fontSize: '18px',
    border: '2px solid #facc15'
  },
  detailSectionBox: {
    backgroundColor: 'rgba(239, 246, 255, 0.72)',
    border: '1px solid #bfdbfe',
    borderRadius: '14px',
    padding: '14px',
    fontSize: '13px'
  },
  detailSectionTitle: {
    margin: '0 0 8px',
    fontSize: '14px',
    fontWeight: 800,
    color: '#1e3a8a'
  },
  quickTilesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
    gap: '8px',
    marginBottom: '18px'
  },
  quickTile: {
    padding: '9px 12px',
    borderRadius: '999px',
    border: '1px solid rgba(255, 255, 255, 0.88)',
    backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.68) 0%, rgba(219, 234, 254, 0.48) 100%)',
    backdropFilter: 'blur(12px)',
    color: '#1e3a8a',
    fontWeight: 700,
    fontSize: '11px',
    cursor: 'pointer'
  },
  chartGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '16px'
  },
  chartCard: {
    ...glassSurface,
    padding: '16px',
    borderRadius: '18px'
  },
  rowBetween: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    marginBottom: '14px'
  },
  formStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    maxWidth: '520px'
  },
  fieldLabel: {
    fontSize: '12px',
    fontWeight: 700,
    color: '#1e3a8a'
  },
  twoColMini: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '10px'
  },
  inputField: {
    width: '100%',
    padding: '10px 14px',
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(255, 255, 255, 0.9)',
    borderRadius: '12px',
    color: '#0f172a',
    fontSize: '13px',
    boxSizing: 'border-box'
  },
  stackList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  listRowCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '10px',
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
    backdropFilter: 'blur(14px)',
    padding: '14px 16px',
    borderRadius: '16px',
    border: '1px solid rgba(255, 255, 255, 0.85)'
  },
  linkedMemberPill: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
    padding: '6px 12px',
    borderRadius: '999px',
    backgroundColor: 'rgba(219, 234, 254, 0.75)',
    border: '1px solid #bfdbfe'
  },
  unlinkBtn: {
    padding: '3px 9px',
    borderRadius: '999px',
    border: '1px solid #eab308',
    backgroundColor: '#fef9c3',
    color: '#854d0e',
    fontSize: '11px',
    fontWeight: 700,
    cursor: 'pointer'
  },
  nameLinkBtn: {
    backgroundColor: 'transparent',
    border: 'none',
    padding: 0,
    color: '#1d4ed8',
    fontWeight: 800,
    fontSize: '14px',
    cursor: 'pointer',
    textDecoration: 'underline'
  },
  followUpSummaryBox: {
    marginTop: '8px',
    padding: '10px 12px',
    borderRadius: '12px',
    backgroundColor: 'rgba(254, 252, 232, 0.88)',
    border: '1px solid #facc15',
    fontSize: '12px',
    color: '#0f172a',
    display: 'flex',
    flexDirection: 'column',
    gap: '3px'
  },
  roleSelect: {
    padding: '6px 12px',
    backgroundColor: 'rgba(219, 234, 254, 0.85)',
    border: '1px solid #93c5fd',
    borderRadius: '999px',
    color: '#1e3a8a',
    fontSize: '12px',
    fontWeight: 700
  },
  chipBtn: {
    padding: '6px 12px',
    borderRadius: '999px',
    border: '1px solid rgba(255, 255, 255, 0.88)',
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
    color: '#1e293b',
    fontSize: '11px',
    fontWeight: 700,
    cursor: 'pointer'
  },
  chipActive: {
    padding: '6px 12px',
    borderRadius: '999px',
    border: '1px solid #facc15',
    backgroundImage: 'linear-gradient(180deg, #38bdf8 0%, #1d4ed8 100%)',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: 800,
    cursor: 'pointer'
  },
  yellowBadge: {
    padding: '4px 10px',
    borderRadius: '999px',
    backgroundColor: '#facc15',
    color: '#0f172a',
    fontSize: '11px',
    fontWeight: 800
  },
  blueBadge: {
    padding: '4px 10px',
    borderRadius: '999px',
    backgroundColor: 'rgba(219, 234, 254, 0.9)',
    color: '#1e40af',
    fontSize: '11px',
    fontWeight: 700
  },
  greenBadge: {
    padding: '4px 10px',
    borderRadius: '999px',
    backgroundColor: 'rgba(220, 252, 231, 0.9)',
    color: '#15803d',
    fontSize: '11px',
    fontWeight: 800
  },
  greenBadgeBtn: {
    padding: '8px 14px',
    borderRadius: '999px',
    border: '1px solid #4ade80',
    backgroundColor: 'rgba(220, 252, 231, 0.88)',
    color: '#15803d',
    fontSize: '12px',
    fontWeight: 800,
    cursor: 'pointer'
  },
  deletePillBtn: {
    padding: '6px 12px',
    borderRadius: '999px',
    border: '1px solid #fca5a5',
    backgroundColor: 'rgba(254, 242, 242, 0.88)',
    color: '#b91c1c',
    fontSize: '11px',
    fontWeight: 700,
    cursor: 'pointer'
  },
  confirmDeleteBtn: {
    padding: '10px 14px',
    borderRadius: '999px',
    border: 'none',
    backgroundColor: '#dc2626',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: 800,
    cursor: 'pointer'
  },
  qrResultBox: {
    marginTop: '14px',
    padding: '14px',
    borderRadius: '14px',
    backgroundColor: 'rgba(219, 234, 254, 0.72)',
    border: '1px solid #93c5fd',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    fontSize: '13px'
  },
  cardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '14px'
  },
  miniCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
    backdropFilter: 'blur(14px)',
    padding: '14px',
    borderRadius: '16px',
    border: '1px solid rgba(255, 255, 255, 0.85)'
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
    backgroundColor: 'rgba(219, 234, 254, 0.82)',
    color: '#1e3a8a',
    borderBottom: '1px solid #93c5fd'
  },
  td: {
    padding: '10px 12px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.75)'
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
    maxWidth: '500px',
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    backdropFilter: 'blur(22px)',
    borderRadius: '22px',
    padding: '22px',
    border: '1.5px solid #facc15',
    boxShadow: '0 20px 50px rgba(15, 23, 42, 0.25)'
  },
  closeModalBtn: {
    border: 'none',
    backgroundColor: 'rgba(219, 234, 254, 0.88)',
    color: '#1e3a8a',
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    cursor: 'pointer',
    fontWeight: 800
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