import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const API_BASE = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;
// Change this path or URL anytime to update your member dashboard wallpaper:
const WALLPAPER_URL = '/people.jpg';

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

const BIBLE_LANGUAGES = ['English', 'Twi', 'Ga', 'Ewe', 'Fante'];
const BIBLE_VERSIONS = ['KJV', 'NIV', 'ESV', 'NKJV'];

const HOLY_SPIRIT_PILLARS = [
  {
    title: '⚡ Power for Bold Witness',
    text: 'The Holy Spirit equips believers and ministers with courage, clarity, and spiritual authority to proclaim Christ in truth.'
  },
  {
    title: '🔥 Fire for Sanctification & Truth',
    text: 'His indwelling presence refines our character, reveals Scripture, and keeps ministry pure, humble, and anchored in God’s Word.'
  },
  {
    title: '🕊️ Gifts, Unity & Guidance',
    text: 'From prayer and discernment to service and fellowship, the Spirit knits the congregation together for effective ministry.'
  }
];

const FAITH_CHALLENGES = [
  { id: 'c1', label: 'Send an encouraging message to a church member or birthday celebrant' },
  { id: 'c2', label: 'Spend 10 focused minutes in prayer before sleep tonight' },
  { id: 'c3', label: 'Read and reflect on one full chapter from today’s message theme' },
  { id: 'c4', label: 'Share the church service or announcement with a friend or relative' }
];

const ALL_BIBLE_BOOKS = [
  // Old Testament (39)
  { name: 'Genesis', chapters: 50, testament: 'Old Testament' },
  { name: 'Exodus', chapters: 40, testament: 'Old Testament' },
  { name: 'Leviticus', chapters: 27, testament: 'Old Testament' },
  { name: 'Numbers', chapters: 36, testament: 'Old Testament' },
  { name: 'Deuteronomy', chapters: 34, testament: 'Old Testament' },
  { name: 'Joshua', chapters: 24, testament: 'Old Testament' },
  { name: 'Judges', chapters: 21, testament: 'Old Testament' },
  { name: 'Ruth', chapters: 4, testament: 'Old Testament' },
  { name: '1 Samuel', chapters: 31, testament: 'Old Testament' },
  { name: '2 Samuel', chapters: 24, testament: 'Old Testament' },
  { name: '1 Kings', chapters: 22, testament: 'Old Testament' },
  { name: '2 Kings', chapters: 25, testament: 'Old Testament' },
  { name: '1 Chronicles', chapters: 29, testament: 'Old Testament' },
  { name: '2 Chronicles', chapters: 36, testament: 'Old Testament' },
  { name: 'Ezra', chapters: 10, testament: 'Old Testament' },
  { name: 'Nehemiah', chapters: 13, testament: 'Old Testament' },
  { name: 'Esther', chapters: 10, testament: 'Old Testament' },
  { name: 'Job', chapters: 42, testament: 'Old Testament' },
  { name: 'Psalms', chapters: 150, testament: 'Old Testament' },
  { name: 'Proverbs', chapters: 31, testament: 'Old Testament' },
  { name: 'Ecclesiastes', chapters: 12, testament: 'Old Testament' },
  { name: 'Song of Solomon', chapters: 8, testament: 'Old Testament' },
  { name: 'Isaiah', chapters: 66, testament: 'Old Testament' },
  { name: 'Jeremiah', chapters: 52, testament: 'Old Testament' },
  { name: 'Lamentations', chapters: 5, testament: 'Old Testament' },
  { name: 'Ezekiel', chapters: 48, testament: 'Old Testament' },
  { name: 'Daniel', chapters: 12, testament: 'Old Testament' },
  { name: 'Hosea', chapters: 14, testament: 'Old Testament' },
  { name: 'Joel', chapters: 3, testament: 'Old Testament' },
  { name: 'Amos', chapters: 9, testament: 'Old Testament' },
  { name: 'Obadiah', chapters: 1, testament: 'Old Testament' },
  { name: 'Jonah', chapters: 4, testament: 'Old Testament' },
  { name: 'Micah', chapters: 7, testament: 'Old Testament' },
  { name: 'Nahum', chapters: 3, testament: 'Old Testament' },
  { name: 'Habakkuk', chapters: 3, testament: 'Old Testament' },
  { name: 'Zephaniah', chapters: 3, testament: 'Old Testament' },
  { name: 'Haggai', chapters: 2, testament: 'Old Testament' },
  { name: 'Zechariah', chapters: 14, testament: 'Old Testament' },
  { name: 'Malachi', chapters: 4, testament: 'Old Testament' },
  // New Testament (27)
  { name: 'Matthew', chapters: 28, testament: 'New Testament' },
  { name: 'Mark', chapters: 16, testament: 'New Testament' },
  { name: 'Luke', chapters: 24, testament: 'New Testament' },
  { name: 'John', chapters: 21, testament: 'New Testament' },
  { name: 'Acts', chapters: 28, testament: 'New Testament' },
  { name: 'Romans', chapters: 16, testament: 'New Testament' },
  { name: '1 Corinthians', chapters: 16, testament: 'New Testament' },
  { name: '2 Corinthians', chapters: 13, testament: 'New Testament' },
  { name: 'Galatians', chapters: 6, testament: 'New Testament' },
  { name: 'Ephesians', chapters: 6, testament: 'New Testament' },
  { name: 'Philippians', chapters: 4, testament: 'New Testament' },
  { name: 'Colossians', chapters: 4, testament: 'New Testament' },
  { name: '1 Thessalonians', chapters: 5, testament: 'New Testament' },
  { name: '2 Thessalonians', chapters: 3, testament: 'New Testament' },
  { name: '1 Timothy', chapters: 6, testament: 'New Testament' },
  { name: '2 Timothy', chapters: 4, testament: 'New Testament' },
  { name: 'Titus', chapters: 3, testament: 'New Testament' },
  { name: 'Philemon', chapters: 1, testament: 'New Testament' },
  { name: 'Hebrews', chapters: 13, testament: 'New Testament' },
  { name: 'James', chapters: 5, testament: 'New Testament' },
  { name: '1 Peter', chapters: 5, testament: 'New Testament' },
  { name: '2 Peter', chapters: 3, testament: 'New Testament' },
  { name: '1 John', chapters: 5, testament: 'New Testament' },
  { name: '2 John', chapters: 1, testament: 'New Testament' },
  { name: '3 John', chapters: 1, testament: 'New Testament' },
  { name: 'Jude', chapters: 1, testament: 'New Testament' },
  { name: 'Revelation', chapters: 22, testament: 'New Testament' }
];

const DAILY_VERSE_ROTATION = [
  {
    reference: 'Psalm 23:1–3',
    scripture: 'The Lord guides His people with care, restores their strength, and leads them onto right paths.'
  },
  {
    reference: 'John 3:16',
    scripture: 'God loved the world so deeply that He gave His only Son so that everyone who believes in Him has eternal life.'
  },
  {
    reference: 'Philippians 4:13',
    scripture: 'Believers can face every season and assignment with strength because Christ empowers them from within.'
  },
  {
    reference: 'Proverbs 3:5–6',
    scripture: 'Trust in the Lord wholeheartedly rather than leaning only on your own understanding, and He will direct your steps.'
  }
];

function buildStudyNoteForReference(bookName, chapter, verse, version, language) {
  const refLabel = `${bookName} ${chapter}:${verse}`;
  const notesByLanguage = {
    English: `Study note for ${refLabel} (${version} edition): Highlights how God's covenant faithfulness unfolds in daily life and calls believers to steady faith, prayer, and obedience.`,
    Twi: `Nsɛm a wɔakyerɛw fa ${refLabel} (${version}) ho: Ɛkyerɛ sɛnea Onyankopɔn bɔhyɛ ne n'atirimpɔw da adi wɔ yɛn daa asetena mu na ɛfrɛ yɛn sɛ yɛnnya gyidi a ɛtim hɔ.`,
    Ga: `Nikasemɔ kɛha ${refLabel} (${version}): Etsɔɔ bɔ ni Nyɔŋmɔ shiwoo kɛ eyiŋtoo jieɔ ekpo yɛ wɔ daa gbi shihilɛ mli ni etsɛɔ wɔ kɛyaa hemɔkɛyeli ni mɔɔ shi mli.`,
    Ewe: `Nusrɔ̃nya le ${refLabel} (${version}) ŋu: Eɖenɛ fia ale si Mawu ƒe ŋugbedodo kple eƒe tameɖoɖo ɖena fia le míaƒe gbesiagbe agbe me eye wòyɔa mí ɖe xɔse si le sesĩe me.`,
    Fante: `Adzesua nsɛm fa ${refLabel} (${version}) ho: Ɔkyerɛ dɛ mbrɛ Nyankopɔn ne bɔhyɛ na ne tsirmupɔw da edzi wɔ hɛn daa abrabɔ mu na ɔfrɛ hɛn dɛ yɛnnya gyedzi a ɔgyina pintsin.`
  };
  return notesByLanguage[language] || notesByLanguage.English;
}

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

export default function MemberDashboard() {
  const navigate = useNavigate();

  const mainContentRef = useRef(null);
  const liveStreamRef = useRef(null);
  const [streamScale, setStreamScale] = useState(0.9);

  // Under-video creative sections state
  const [reflectionNote, setReflectionNote] = useState(
    () => localStorage.getItem('member_spirit_reflection') || ''
  );
  const [completedChallenges, setCompletedChallenges] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('member_faith_challenges') || '[]');
    } catch {
      return [];
    }
  });
  const [guestInviteName, setGuestInviteName] = useState('');

  const [activeTab, setActiveTab] = useState('dashboard');
  const [currentUser, setCurrentUser] = useState({ name: 'Believer', clearance: 'Member' });
  const [memberSummary, setMemberSummary] = useState(null);
  const [profileRequests, setProfileRequests] = useState([]);

  // User preferences
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('member_theme') || 'light');
  const [preferredChannel, setPreferredChannel] = useState(() => localStorage.getItem('member_channel') || 'SMS');
  const [anonymousPrayerDefault, setAnonymousPrayerDefault] = useState(
    () => localStorage.getItem('member_anonDefault') === 'true'
  );
  const [usernameInput, setUsernameInput] = useState(
    () => localStorage.getItem('userName') || localStorage.getItem('name') || 'Believer'
  );

  // Profile correction modal
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [correctionForm, setCorrectionForm] = useState({
    field_name: 'phone',
    requested_value: '',
    reason: ''
  });

  // QR / Session check-in
  const [sessionCodeInput, setSessionCodeInput] = useState('');
  const [qrTokenInput, setQrTokenInput] = useState('');
  const [selectedChildIds, setSelectedChildIds] = useState([]);

  // Community, live fellowship & Bible states
  const [events, setEvents] = useState([]);
  const [smallGroups, setSmallGroups] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [prayerWall, setPrayerWall] = useState([]);
  const [newPrayer, setNewPrayer] = useState({ request: '', anonymous: anonymousPrayerDefault });
  const [birthdays, setBirthdays] = useState([]);
  const [churchDirectory, setChurchDirectory] = useState([]);
  const [fellowshipMessages, setFellowshipMessages] = useState([]);
  const [fellowshipText, setFellowshipText] = useState('');
  const [connectTarget, setConnectTarget] = useState(null);
  const [connectMessage, setConnectMessage] = useState('');
  const [smsNote, setSmsNote] = useState('');

  // Full 66-book multi-language Bible lookup state
  const [bibleLang, setBibleLang] = useState('English');
  const [bibleVersion, setBibleVersion] = useState('NIV');
  const [selectedBookName, setSelectedBookName] = useState('Matthew');
  const [selectedChapter, setSelectedChapter] = useState(1);
  const [selectedVerse, setSelectedVerse] = useState(2);
  const [referenceJumpInput, setReferenceJumpInput] = useState('');

  // Real-time AI assistant chatbot state
  const [showAiWidget, setShowAiWidget] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState([
    {
      sender: 'AI Assistant',
      text: 'Hello! Ask me how to change your username,the meaning of a word or passage, or anything about the church portal.'
    }
  ]);

  // Daily verse with 1-minute auto-refresh
  const [, setVerseIndex] = useState(0);
  const [announcement, setAnnouncement] = useState('Checking latest church announcements...');
  const [liveService, setLiveService] = useState({
    title: 'Sunday Worship & Fire Communion Service',
    streamUrl: 'https://www.youtube-nocookie.com/embed/jfKfPfyJRdk',
    isLive: true,
    viewerCount: 0
  });
  const [dailyVerse, setDailyVerse] = useState({
    scripture: DAILY_VERSE_ROTATION[0].scripture,
    reference: DAILY_VERSE_ROTATION[0].reference,
    reactions: { amen: 0, fire: 0, inspired: 0 },
    userVibe: null
  });

  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [rsvpStatus, setRsvpStatus] = useState({});

  const notify = (msg) => {
    setErrorMsg('');
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4500);
  };

  const showErr = (msg) => {
    setSuccessMsg('');
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(''), 4500);
  };

  useEffect(() => {
    localStorage.setItem('member_theme', themeMode);
    localStorage.setItem('member_channel', preferredChannel);
    localStorage.setItem('member_anonDefault', String(anonymousPrayerDefault));
  }, [themeMode, preferredChannel, anonymousPrayerDefault]);

  useEffect(() => {
    localStorage.setItem('member_faith_challenges', JSON.stringify(completedChallenges));
  }, [completedChallenges]);

  const handleSaveReflectionNote = (e) => {
    e.preventDefault();
    localStorage.setItem('member_spirit_reflection', reflectionNote);
    notify('Your Holy Spirit ministry reflection has been saved!');
  };

  const toggleChallenge = (challengeId) => {
    setCompletedChallenges(prev =>
      prev.includes(challengeId) ? prev.filter(id => id !== challengeId) : [...prev, challengeId]
    );
  };

  const handleShareServiceInvite = (e) => {
    e.preventDefault();
    const who = guestInviteName.trim() || 'a friend or family member';
    const shareText = `Join us for "${liveService.title}" with Church of Pentecost: ${liveService.streamUrl}`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    setGuestInviteName('');
    notify(`Service link copied & invitation note prepared for ${who}!`);
  };

  // Scroll-driven zoom-in & zoom-out on the ENTIRE Live Service placeholder card
  useEffect(() => {
    if (loading || activeTab !== 'dashboard') {
      setStreamScale(1);
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setStreamScale(1);
      return;
    }

    let rafId = null;

    const calculateTargetScale = () => {
      const el = liveStreamRef.current;
      if (!el) return 1;

      const rect = el.getBoundingClientRect();
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      const cardCenter = rect.top + rect.height / 2;

      // Normalized position from 0 (top of screen) to 1 (bottom of screen)
      const relPos = cardCenter / viewportHeight;

      // Peak zoom (1.09) when centered around 0.48 of viewport;
      // Zooms out smoothly (down to 0.87) when further down or when scrolled up/past
      const distanceFromFocus = Math.abs(relPos - 0.48);
      const focusFactor = Math.max(0, 1 - distanceFromFocus / 0.58);
      const smooth = focusFactor * focusFactor * (3 - 2 * focusFactor);

      return Number((0.87 + smooth * 0.22).toFixed(4));
    };

    const stepAnimation = () => {
      rafId = null;
      const target = calculateTargetScale();
      setStreamScale(prev => {
        const diff = target - prev;
        if (Math.abs(diff) < 0.0015) {
          return target;
        }
        const next = Number((prev + diff * 0.28).toFixed(4));
        if (!rafId) {
          rafId = requestAnimationFrame(stepAnimation);
        }
        return next;
      });
    };

    const triggerUpdate = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(stepAnimation);
      }
    };

    const mainEl = mainContentRef.current;
    triggerUpdate();

    window.addEventListener('scroll', triggerUpdate, { passive: true });
    if (mainEl) {
      mainEl.addEventListener('scroll', triggerUpdate, { passive: true });
    }
    window.addEventListener('resize', triggerUpdate, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', triggerUpdate);
      if (mainEl) {
        mainEl.removeEventListener('scroll', triggerUpdate);
      }
      window.removeEventListener('resize', triggerUpdate);
    };
  }, [loading, activeTab]);

  const refreshDailyVerseTick = useCallback(async (authToken) => {
    setVerseIndex(prev => {
      const nextIdx = (prev + 1) % DAILY_VERSE_ROTATION.length;
      const nextPassage = DAILY_VERSE_ROTATION[nextIdx];
      setDailyVerse(curr => ({
        ...curr,
        scripture: nextPassage.scripture,
        reference: nextPassage.reference
      }));
      return nextIdx;
    });

    if (!authToken) return;
    try {
      const res = await fetch(`${API_BASE}/verse/daily`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.scripture || data?.reference) {
          setDailyVerse(prev => ({
            ...prev,
            ...data,
            reactions: {
              amen: data.reactions?.amen ?? prev.reactions?.amen ?? 0,
              fire: data.reactions?.fire ?? prev.reactions?.fire ?? 0,
              inspired: data.reactions?.inspired ?? prev.reactions?.inspired ?? 0
            }
          }));
        }
      }
    } catch (e) {}
  }, []);

  const fetchPortalData = useCallback(async (authToken) => {
    try {
      const headers = { Authorization: `Bearer ${authToken}` };

      const [
        summaryRes, reqsRes, eventsRes, groupsRes, prayersRes,
        birthdaysRes, announcementRes, liveRes, verseRes, directoryRes, chatRes
      ] = await Promise.all([
        fetch(`${API_BASE}/member/summary`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/member/profile-requests`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/events`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/small-groups`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/prayers`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/birthdays`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/announcements/active`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/livestream/status`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/verse/daily`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/member/directory`, { headers }).catch(() => ({ ok: false })),
        fetch(`${API_BASE}/member/fellowship-messages`, { headers }).catch(() => ({ ok: false }))
      ]);

      if (summaryRes.ok) {
        const summaryJson = await summaryRes.json();
        setMemberSummary(summaryJson);
        if (Array.isArray(summaryJson?.directory) && summaryJson.directory.length > 0) {
          setChurchDirectory(summaryJson.directory);
        }
      }
      if (directoryRes.ok) {
        const dirData = await directoryRes.json();
        if (Array.isArray(dirData)) setChurchDirectory(dirData);
      }
      if (chatRes.ok) {
        const chatData = await chatRes.json();
        if (Array.isArray(chatData)) setFellowshipMessages(chatData);
      }
      if (reqsRes.ok) setProfileRequests(await reqsRes.json());
      if (eventsRes.ok) setEvents(await eventsRes.json());

      if (groupsRes.ok) {
        const groups = await groupsRes.json();
        setSmallGroups(groups);
        if (groups.length > 0) setSelectedGroup(groups[0]);
      }

      if (prayersRes.ok) {
        const prayersData = await prayersRes.json();
        setPrayerWall(
          prayersData.map(p => ({ ...p, fireCount: p.fireCount || p.prayers_count || 0, fired: false }))
        );
      }

      if (birthdaysRes.ok) {
        const bdayData = await birthdaysRes.json();
        setBirthdays(Array.isArray(bdayData) ? bdayData : []);
      }

      if (announcementRes.ok) {
        const annData = await announcementRes.json();
        setAnnouncement(annData.message || annData.text || annData.announcement || 'No active announcements.');
      }

      if (liveRes.ok) {
        const liveData = await liveRes.json();
        setLiveService(prev => ({ ...prev, ...liveData }));
      }

      if (verseRes.ok) {
        const vData = await verseRes.json();
        if (vData?.scripture || vData?.reference) {
          setDailyVerse(prev => ({ ...prev, ...vData }));
        }
      }
    } catch (err) {
      console.error('Error loading portal data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedName = localStorage.getItem('userName') || localStorage.getItem('name');
    const storedClearance = localStorage.getItem('userClearance') || localStorage.getItem('clearance');

    if (!token) {
      navigate('/login');
      return;
    }

    if (storedName) {
      setCurrentUser({ name: storedName, clearance: storedClearance || 'Member' });
      setUsernameInput(storedName);
    } else {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const resolvedName = payload.name || payload.email || 'Member';
        setCurrentUser({ name: resolvedName, clearance: payload.clearance || 'Member' });
        setUsernameInput(resolvedName);
      } catch (e) {
        setCurrentUser({ name: 'Member', clearance: 'Member' });
      }
    }

    fetchPortalData(token);

    // Refresh daily verse every 60 seconds (1 minute)
    const intervalId = setInterval(() => {
      refreshDailyVerseTick(token);
    }, 60000);

    return () => clearInterval(intervalId);
  }, [navigate, fetchPortalData, refreshDailyVerseTick]);

  const handleSaveUsername = (e) => {
    e.preventDefault();
    const cleaned = usernameInput.trim();
    if (!cleaned) return;
    localStorage.setItem('userName', cleaned);
    localStorage.setItem('name', cleaned);
    setCurrentUser(prev => ({ ...prev, name: cleaned }));
    notify(`Username updated to "${cleaned}"!`);
  };

  const handleSubmitProfileCorrection = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const currentVal = memberSummary?.profile?.[correctionForm.field_name] || '';

    try {
      const res = await fetch(`${API_BASE}/member/profile-requests`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          field_name: correctionForm.field_name,
          current_value: currentVal,
          requested_value: correctionForm.requested_value,
          reason: correctionForm.reason
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit request');

      setShowCorrectionModal(false);
      setCorrectionForm({ field_name: 'phone', requested_value: '', reason: '' });
      notify(data.message || 'Correction request submitted for Admin review!');
      fetchPortalData(token);
    } catch (err) {
      showErr(err.message);
    }
  };

  const handleQrCheckIn = async (e) => {
    e.preventDefault();
    if (!sessionCodeInput.trim() && !qrTokenInput.trim()) {
      showErr('Enter or scan a session code or QR token first.');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/member/qr-checkin`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_code: sessionCodeInput.trim() || undefined,
          qr_token: qrTokenInput.trim() || undefined,
          childUserIds: selectedChildIds
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Check-in failed');
      setSessionCodeInput('');
      setQrTokenInput('');
      setSelectedChildIds([]);
      notify(data.message || 'Attendance recorded!');
      fetchPortalData(token);
    } catch (err) {
      showErr(err.message);
    }
  };

  const toggleChildSelection = (childId) => {
    setSelectedChildIds(prev =>
      prev.includes(childId) ? prev.filter(id => id !== childId) : [...prev, childId]
    );
  };

  const handlePrayerSubmit = async (e) => {
    e.preventDefault();
    if (!newPrayer.request) return;

    const submissionName = newPrayer.anonymous ? 'Anonymous Member' : currentUser.name;

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/prayers`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ member_name: submissionName, request: newPrayer.request })
      });

      if (res.ok) {
        const savedPrayer = await res.json();
        setPrayerWall([{ ...savedPrayer, fireCount: 0, fired: false }, ...prayerWall]);
      }

      notify(newPrayer.anonymous ? 'Anonymous prayer posted!' : 'Prayer request submitted!');
      setNewPrayer({ request: '', anonymous: anonymousPrayerDefault });
    } catch (err) {
      showErr('Failed to post prayer request.');
    }
  };

  const handleFireReaction = (id) => {
    setPrayerWall(
      prayerWall.map(p => {
        if (p.id === id) {
          const nextFired = !p.fired;
          return {
            ...p,
            fired: nextFired,
            fireCount: nextFired ? p.fireCount + 1 : Math.max(0, p.fireCount - 1)
          };
        }
        return p;
      })
    );
  };

  const handleRSVP = (eventId) => {
    setRsvpStatus(prev => ({ ...prev, [eventId]: !prev[eventId] }));
  };

  const handleVibeReaction = async (type) => {
    const previousVibe = dailyVerse.userVibe;
    const newVibe = previousVibe === type ? null : type;

    setDailyVerse(prev => {
      const updated = { ...prev.reactions };
      if (previousVibe) updated[previousVibe] = Math.max(0, (updated[previousVibe] || 0) - 1);
      if (newVibe) updated[newVibe] = (updated[newVibe] || 0) + 1;
      return { ...prev, reactions: updated, userVibe: newVibe };
    });

    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_BASE}/verse/react`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reaction: type })
      });
    } catch (e) {}
  };

  const handleSendBirthdayReminder = (b) => {
    const text = smsNote.trim() || `Happy Birthday ${b.name}! Wishing you God's abundant blessings.`;
    notify(`Birthday greeting prepared for ${b.name} via ${preferredChannel}: "${text}"`);
    setSmsNote('');
  };

  const handlePostFellowshipMessage = async (e) => {
    e.preventDefault();
    if (!fellowshipText.trim()) return;
    const token = localStorage.getItem('token');
    const optimistic = {
      id: Date.now(),
      sender_name: currentUser.name,
      sender_role: currentUser.clearance,
      recipient_name: 'All Members',
      message: fellowshipText.trim(),
      created_at: new Date().toISOString()
    };
    setFellowshipMessages(prev => [...prev, optimistic]);
    setFellowshipText('');

    try {
      const res = await fetch(`${API_BASE}/member/fellowship-messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: optimistic.message, recipient_name: 'All Members' })
      });
      if (res.ok) {
        const saved = await res.json();
        setFellowshipMessages(prev => prev.map(m => (m.id === optimistic.id ? saved : m)));
      }
    } catch (e) {}
  };

  const handleSendConnectionNote = async (e) => {
    e.preventDefault();
    if (!connectTarget || !connectMessage.trim()) return;
    const token = localStorage.getItem('token');
    const msgText = connectMessage.trim();
    const targetName = connectTarget.name;

    setFellowshipMessages(prev => [
      ...prev,
      {
        id: Date.now(),
        sender_name: currentUser.name,
        sender_role: currentUser.clearance,
        recipient_name: targetName,
        message: msgText,
        created_at: new Date().toISOString()
      }
    ]);

    try {
      await fetch(`${API_BASE}/member/fellowship-messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msgText, recipient_name: targetName })
      });
    } catch (e) {}

    notify(`Fellowship message sent to ${targetName}!`);
    setConnectMessage('');
    setConnectTarget(null);
  };

  const handleSendAiPrompt = async (e) => {
    e.preventDefault();
    if (!aiInput.trim() || aiLoading) return;
    const userQuestion = aiInput.trim();
    setAiMessages(prev => [...prev, { sender: currentUser.name, text: userQuestion }]);
    setAiInput('');
    setAiLoading(true);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/member/ai-chat`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: userQuestion, language: bibleLang })
      });
      if (res.ok) {
        const data = await res.json();
        setAiMessages(prev => [...prev, { sender: 'AI Assistant', text: data.reply }]);
      } else {
        setAiMessages(prev => [
          ...prev,
          { sender: 'AI Assistant', text: 'I am ready to help—please try asking again.' }
        ]);
      }
    } catch (err) {
      setAiMessages(prev => [
        ...prev,
        { sender: 'AI Assistant', text: 'Connection is busy—please try again in a moment.' }
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const activeBookObj =
    ALL_BIBLE_BOOKS.find(b => b.name === selectedBookName) || ALL_BIBLE_BOOKS[39];

  const handleBookChange = (nextBookName) => {
    setSelectedBookName(nextBookName);
    setSelectedChapter(1);
    setSelectedVerse(1);
  };

  const handleJumpReference = (e) => {
    e.preventDefault();
    const raw = referenceJumpInput.trim();
    if (!raw) return;

    const match = raw.match(/^(.+?)\s+(\d+)(?::(\d+))?$/i);
    if (!match) {
      showErr('Try typing a reference like "Matthew 1:2" or "John 3:16".');
      return;
    }

    const typedBook = match[1].trim().toLowerCase();
    const foundBook = ALL_BIBLE_BOOKS.find(
      b => b.name.toLowerCase() === typedBook || b.name.toLowerCase().startsWith(typedBook)
    );

    if (!foundBook) {
      showErr(`Could not find book "${match[1]}". Check spelling and try again.`);
      return;
    }

    const chapNum = Math.min(Math.max(1, parseInt(match[2], 10)), foundBook.chapters);
    const verseNum = match[3] ? Math.min(Math.max(1, parseInt(match[3], 10)), 176) : 1;

    setSelectedBookName(foundBook.name);
    setSelectedChapter(chapNum);
    setSelectedVerse(verseNum);
    notify(`Opened ${foundBook.name} ${chapNum}:${verseNum} (${bibleVersion} • ${bibleLang})`);
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const isDark = themeMode === 'dark';

  const glassCardStyle = {
    background: isDark
      ? 'linear-gradient(155deg, rgba(15, 23, 42, 0.72) 0%, rgba(15, 118, 110, 0.24) 100%)'
      : 'linear-gradient(155deg, rgba(255, 255, 255, 0.78) 0%, rgba(239, 246, 255, 0.62) 100%)',
    backdropFilter: 'blur(22px)',
    WebkitBackdropFilter: 'blur(22px)',
    border: isDark
      ? '1px solid rgba(110, 231, 183, 0.28)'
      : '1px solid rgba(255, 255, 255, 0.85)',
    boxShadow: isDark
      ? 'inset 0 1px 1px rgba(255, 255, 255, 0.18), 0 16px 36px rgba(2, 6, 23, 0.5)'
      : 'inset 0 1px 2px rgba(255, 255, 255, 0.95), 0 14px 32px rgba(2, 132, 199, 0.12)'
  };

  const theme = {
    pageBg: isDark
      ? `linear-gradient(145deg, rgba(2, 6, 23, 0.42) 0%, rgba(15, 23, 42, 0.36) 55%, rgba(6, 78, 59, 0.28) 100%), url('${WALLPAPER_URL}')`
      : `linear-gradient(145deg, rgba(255, 255, 255, 0.28) 0%, rgba(224, 242, 254, 0.24) 55%, rgba(254, 249, 195, 0.22) 100%), url('${WALLPAPER_URL}')`,
    pageBgColor: isDark ? '#09111e' : '#eff6ff',
    textPrimary: isDark ? '#f8fafc' : '#0f172a',
    textSecondary: isDark ? '#e2e8f0' : '#1e293b',
    subCardBg: isDark ? 'rgba(15, 23, 42, 0.35)' : 'rgba(255, 255, 255, 0.28)',
    border: isDark ? 'rgba(148, 163, 184, 0.3)' : 'rgba(255, 255, 255, 0.72)',
    inputBg: isDark ? 'rgba(15, 23, 42, 0.68)' : 'rgba(255, 255, 255, 0.72)',
    inputBorder: isDark ? 'rgba(125, 211, 252, 0.4)' : 'rgba(59, 130, 246, 0.35)'
  };

  const profile = memberSummary?.profile;
  const calculatedAge = profile?.age ?? computeAgeFromDob(profile?.dob);
  const linkedHousehold = memberSummary?.householdMembers || [];
  const linkedChildren = linkedHousehold.filter(
    h => h.relationship_role === 'Child' || (h.age !== null && h.age < 18)
  );
  const totalPledged = (memberSummary?.pledges || []).reduce(
    (sum, p) => sum + Number(p.total_pledged || 0),
    0
  );
  const pendingRequestsCount = profileRequests.filter(r => r.status === 'Pending').length;

  const totalChurchMembers = memberSummary?.congregationCounts?.total ?? churchDirectory.length;
  const youthCount =
    memberSummary?.congregationCounts?.youth ??
    churchDirectory.filter(m => {
      const age = m.age ?? computeAgeFromDob(m.dob);
      return (age !== null && age >= 18 && age <= 35) || String(m.category || '').toLowerCase().includes('youth');
    }).length;
  const childrenCount =
    memberSummary?.congregationCounts?.children ??
    churchDirectory.filter(m => {
      const age = m.age ?? computeAgeFromDob(m.dob);
      return (age !== null && age < 18) || String(m.category || '').toLowerCase().includes('children');
    }).length;
  const maleCount =
    memberSummary?.congregationCounts?.male ??
    churchDirectory.filter(m => String(m.gender || '').toLowerCase() === 'male').length;
  const femaleCount =
    memberSummary?.congregationCounts?.female ??
    churchDirectory.filter(m => String(m.gender || '').toLowerCase() === 'female').length;
  const deaconCount =
    memberSummary?.congregationCounts?.deacons ??
    churchDirectory.filter(m => {
      const txt = `${m.role || ''} ${m.office || ''} ${m.category || ''}`.toLowerCase();
      return txt.includes('deacon') && !txt.includes('deaconess');
    }).length;
  const deaconessCount =
    memberSummary?.congregationCounts?.deaconesses ??
    churchDirectory.filter(m => {
      const txt = `${m.role || ''} ${m.office || ''} ${m.category || ''}`.toLowerCase();
      return txt.includes('deaconess');
    }).length;

  const sidebarTabs = [
    { id: 'dashboard', label: '🏠 Dashboard' },
    { id: 'membership', label: '🪪 Membership Profile' },
    { id: 'connect', label: '🤝 Connect & Fellowship' },
    { id: 'bible', label: '📖 Bible (All 66 Books)' },
    { id: 'ai-chat', label: '🤖 AI Assistant' },
    { id: 'attendance', label: '📲 Attendance & QR' },
    { id: 'finance', label: '💰 Finance & Pledges' },
    { id: 'events', label: '🎉 Events & Groups' },
    { id: 'prayer', label: '🙏 Prayer Wall' },
    { id: 'sms-portal', label: '💬 SMS & Birthdays' },
    { id: 'reports', label: '📑 Reports' },
    { id: 'settings', label: '⚙️ Settings' }
  ];

  if (loading) {
    return (
      <div style={{ ...styles.loader, backgroundColor: isDark ? '#09111e' : '#ffffff', color: '#1d4ed8' }}>
        Loading Church of Pentecost Member Portal...
      </div>
    );
  }

  return (
    <div
      style={{
        ...styles.container,
        background: theme.pageBg,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
        color: theme.textPrimary
      }}
    >
      {/* Floating Liquid Glass Sidebar (Blue, Yellow & Green) */}
      <aside style={{ ...styles.sidebar, ...glassCardStyle }}>
        <div style={styles.brand}>
          <img src="/cop-logo.jpg" alt="COP Logo" style={styles.brandLogo} />
          <div>
            <h2 style={{ ...styles.brandText, color: isDark ? '#93c5fd' : '#1e3a8a' }}>
              Church of Pentecost
            </h2>
            <span style={styles.yellowTag}>AOWC • MEMBER</span>
          </div>
        </div>

        <nav style={styles.navGroup}>
          {sidebarTabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={
                activeTab === tab.id
                  ? styles.liquidNavActive
                  : {
                      ...styles.liquidNavBtn,
                      background: isDark
                        ? 'linear-gradient(180deg, rgba(2, 132, 199, 0.28) 0%, rgba(16, 185, 129, 0.16) 100%)'
                        : 'linear-gradient(180deg, rgba(255, 255, 255, 0.88) 0%, rgba(224, 242, 254, 0.62) 100%)',
                      color: theme.textPrimary,
                      borderColor: isDark ? 'rgba(250, 204, 21, 0.35)' : 'rgba(16, 185, 129, 0.38)'
                    }
              }
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div
          style={{
            ...styles.verseBox,
            backgroundColor: theme.subCardBg,
            borderColor: 'rgba(16, 185, 129, 0.45)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', gap: '4px' }}>
            <span style={{ fontSize: '10px', color: '#15803d', fontWeight: 800 }}>
              DAILY VERSE (1M AUTO)
            </span>
            <span style={{ fontSize: '10px', color: isDark ? '#facc15' : '#854d0e', fontWeight: 800 }}>
              {dailyVerse.reference}
            </span>
          </div>
          <p style={{ fontSize: '12px', color: theme.textSecondary, margin: '0 0 8px', fontStyle: 'italic' }}>
            &ldquo;{dailyVerse.scripture}&rdquo;
          </p>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              onClick={() => handleVibeReaction('amen')}
              style={dailyVerse.userVibe === 'amen' ? styles.reactionActive : styles.reactionBtn}
            >
              Amen ({dailyVerse.reactions?.amen || 0})
            </button>
            <button
              onClick={() => handleVibeReaction('fire')}
              style={dailyVerse.userVibe === 'fire' ? styles.reactionActive : styles.reactionBtn}
            >
              Fire ({dailyVerse.reactions?.fire || 0})
            </button>
          </div>
        </div>

        <button onClick={handleLogout} style={styles.logoutBtn}>
          🚪 Log Out
        </button>
      </aside>

      {/* Main Content */}
      <main ref={mainContentRef} style={styles.mainContent}>
        <header style={{ ...styles.header, ...glassCardStyle }}>
          <div>
            <h1 style={{ ...styles.welcomeText, color: theme.textPrimary }}>
              Welcome, {currentUser.name} 👋
            </h1>
            <p style={{ ...styles.subText, color: theme.textSecondary }}>
              ID: <strong>{profile?.member_code || localStorage.getItem('memberCode') || 'MEM-2026'}</strong> • Status:{' '}
              <strong>{profile?.membership_status || 'Active'}</strong>
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button onClick={() => setActiveTab('bible')} style={styles.greenOutlineBtn}>
              📖 Bible
            </button>
            <button onClick={() => window.print()} style={styles.yellowBtn}>
              🪪 Print ID Card
            </button>
            <div style={styles.userBadge}>
              <span>⚡</span>
              <div>
                <strong style={{ color: '#0f172a', fontSize: '13px' }}>{currentUser.name}</strong>
                <div style={{ fontSize: '11px', color: '#1d4ed8', fontWeight: 700 }}>{currentUser.clearance}</div>
              </div>
            </div>
          </div>
        </header>

        {successMsg && <div style={styles.successBox}>✅ {successMsg}</div>}
        {errorMsg && <div style={styles.errorBox}>⚠️ {errorMsg}</div>}

        {/* 1. DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '28px', paddingBottom: '64px' }}>
            <div style={{ ...styles.announcementBanner, ...glassCardStyle }}>
              <span style={styles.yellowBadge}>ANNOUNCEMENT</span>
              <span style={{ fontSize: '13px', fontWeight: 700, color: theme.textPrimary }}>{announcement}</span>
            </div>

            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>
                ⛪ Church Overview
              </h3>
              <div style={styles.demoGrid}>
                <div style={{ ...styles.demoTile, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                  <span style={{ ...styles.statLabel, color: theme.textSecondary }}>MEMBERS</span>
                  <div style={{ ...styles.demoNumber, color: '#1d4ed8' }}>{totalChurchMembers}</div>
                </div>
                <div style={{ ...styles.demoTile, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                  <span style={{ ...styles.statLabel, color: theme.textSecondary }}>YOUTH</span>
                  <div style={{ ...styles.demoNumber, color: '#0284c7' }}>{youthCount}</div>
                </div>
                <div style={{ ...styles.demoTile, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                  <span style={{ ...styles.statLabel, color: theme.textSecondary }}>CHILDREN</span>
                  <div style={{ ...styles.demoNumber, color: '#15803d' }}>{childrenCount}</div>
                </div>
                <div style={{ ...styles.demoTile, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                  <span style={{ ...styles.statLabel, color: theme.textSecondary }}>MALE</span>
                  <div style={{ ...styles.demoNumber, color: '#1e3a8a' }}>{maleCount}</div>
                </div>
                <div style={{ ...styles.demoTile, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                  <span style={{ ...styles.statLabel, color: theme.textSecondary }}>FEMALE</span>
                  <div style={{ ...styles.demoNumber, color: '#ca8a04' }}>{femaleCount}</div>
                </div>
                <div style={{ ...styles.demoTile, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                  <span style={{ ...styles.statLabel, color: theme.textSecondary }}>DEACONS</span>
                  <div style={{ ...styles.demoNumber, color: '#1d4ed8' }}>{deaconCount}</div>
                </div>
                <div style={{ ...styles.demoTile, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                  <span style={{ ...styles.statLabel, color: theme.textSecondary }}>DEACONESSES</span>
                  <div style={{ ...styles.demoNumber, color: '#15803d' }}>{deaconessCount}</div>
                </div>
              </div>
            </div>

            <div style={styles.kpiRow}>
              <div style={{ ...styles.statCard, ...glassCardStyle, borderTop: '4px solid #1d4ed8' }}>
                <span style={{ ...styles.statLabel, color: theme.textSecondary }}>ATTENDANCE RATE</span>
                <p style={{ ...styles.statNumber, color: isDark ? '#60a5fa' : '#1d4ed8' }}>
                  {memberSummary?.attendance?.attendanceRate ?? 0}%
                </p>
                <span style={{ ...styles.statSub, color: theme.textSecondary }}>
                  {memberSummary?.attendance?.attendedCount ?? 0} service(s) attended
                </span>
              </div>

              <div style={{ ...styles.statCard, ...glassCardStyle, borderTop: '4px solid #eab308' }}>
                <span style={{ ...styles.statLabel, color: theme.textSecondary }}>MY PLEDGES TOTAL</span>
                <p style={{ ...styles.statNumber, color: isDark ? '#facc15' : '#ca8a04' }}>
                  GH₵ {totalPledged.toFixed(2)}
                </p>
                <span style={{ ...styles.statSub, color: theme.textSecondary }}>
                  {(memberSummary?.pledges || []).length} active pledge(s)
                </span>
              </div>

              <div style={{ ...styles.statCard, ...glassCardStyle, borderTop: '4px solid #16a34a' }}>
                <span style={{ ...styles.statLabel, color: theme.textSecondary }}>WELFARE DUES LOGGED</span>
                <p style={{ ...styles.statNumber, color: '#15803d' }}>
                  GH₵ {Number(memberSummary?.welfare?.totalDuesPaid || 0).toFixed(2)}
                </p>
                <span style={{ ...styles.statSub, color: theme.textSecondary }}>Personal welfare record</span>
              </div>
            </div>

            {/* ENTIRE LIVE SERVICE PLACEHOLDER ZOOMING IN AND OUT ON SCROLL */}
            <div
              ref={liveStreamRef}
              style={{
                ...styles.liveCard,
                ...glassCardStyle,
                transform: `scale(${streamScale})`,
                transformOrigin: 'center center',
                willChange: 'transform',
                transition: 'transform 0.06s linear'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                <span style={styles.yellowBadge}>LIVE SERVICE</span>
                <span style={styles.greenBadge}>👥 {liveService.viewerCount} Tuned In</span>
              </div>

              <h2 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 800, color: theme.textPrimary }}>
                {liveService.title}
              </h2>

              <p style={{ margin: '0 0 12px', fontSize: '12px', lineHeight: 1.5, color: theme.textSecondary }}>
                <strong>Holy Spirit Power in Ministry:</strong> True ministry thrives through the anointing, conviction, and guidance of the Holy Spirit—empowering believers to pray fervently, walk in truth, and serve with grace.
              </p>

              <div style={styles.streamContainer}>
                <iframe
                  src={liveService.streamUrl}
                  title="Church Live Stream"
                  style={styles.iframeStream}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>

            {/* CREATIVE SECTIONS UNDER & BENEATH THE YOUTUBE VIDEO (GIVES SCROLL ROOM & DEPTH) */}
            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>
                🔥 Importance of the Holy Spirit’s Power in Ministry
              </h3>
              <p style={{ ...styles.subText, color: theme.textSecondary, marginBottom: '14px' }}>
                Explore how the Spirit’s power shapes every part of church life and ministry.
              </p>
              <div style={styles.cardGrid}>
                {HOLY_SPIRIT_PILLARS.map((pillar, idx) => (
                  <div
                    key={idx}
                    style={{ ...styles.miniCard, backgroundColor: theme.subCardBg, borderColor: theme.border }}
                  >
                    <h4 style={{ margin: '0 0 6px', fontSize: '14px', color: theme.textPrimary }}>{pillar.title}</h4>
                    <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.55, color: theme.textSecondary }}>
                      {pillar.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div style={styles.twoCol}>
              <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
                <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>
                  ✍️ Personal Spirit & Word Reflection
                </h3>
                <p style={{ ...styles.subText, color: theme.textSecondary, marginBottom: '10px' }}>
                  Write down how today’s message on the Holy Spirit applies to your walk and service.
                </p>
                <form onSubmit={handleSaveReflectionNote} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <textarea
                    rows={3}
                    placeholder="Write your reflection notes here..."
                    value={reflectionNote}
                    onChange={e => setReflectionNote(e.target.value)}
                    style={{
                      ...styles.inputField,
                      backgroundColor: theme.inputBg,
                      color: theme.textPrimary,
                      borderColor: theme.inputBorder
                    }}
                  />
                  <button type="submit" style={styles.yellowBtn}>
                    💾 Save Reflection
                  </button>
                </form>
              </div>

              <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
                <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>
                  ✨ Weekly Faith & Action Steps
                </h3>
                <p style={{ ...styles.subText, color: theme.textSecondary, marginBottom: '10px' }}>
                  Check off daily steps as you grow in faith and fellowship.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {FAITH_CHALLENGES.map(ch => {
                    const checked = completedChallenges.includes(ch.id);
                    return (
                      <label
                        key={ch.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '8px 10px',
                          borderRadius: '10px',
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.subCardBg,
                          fontSize: '12px',
                          cursor: 'pointer'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleChallenge(ch.id)}
                        />
                        <span style={{ textDecoration: checked ? 'line-through' : 'none' }}>{ch.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>
                📣 Invite Someone to Fellowship & Service
              </h3>
              <p style={{ ...styles.subText, color: theme.textSecondary, marginBottom: '12px' }}>
                Copy the live service link and prepare an invitation for a friend, family member, or visitor.
              </p>
              <form onSubmit={handleShareServiceInvite} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', maxWidth: '640px' }}>
                <input
                  type="text"
                  placeholder="Enter friend or family member's name..."
                  value={guestInviteName}
                  onChange={e => setGuestInviteName(e.target.value)}
                  style={{
                    ...styles.inputField,
                    backgroundColor: theme.inputBg,
                    color: theme.textPrimary,
                    borderColor: theme.inputBorder,
                    flex: 1,
                    minWidth: '220px'
                  }}
                />
                <button type="submit" style={styles.blueBtn}>
                  📋 Copy & Prepare Invite
                </button>
              </form>
            </div>
          </div>
        )}

        {/* 2. MEMBERSHIP PROFILE */}
        {activeTab === 'membership' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ ...styles.profileBanner, ...glassCardStyle }}>
              <div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={styles.yellowBadge}>VERIFIED MEMBER RECORD • {profile?.member_code || 'MEM-2026'}</span>
                  {pendingRequestsCount > 0 && (
                    <span style={styles.blueBadge}>⏳ {pendingRequestsCount} Update Request Pending Admin Review</span>
                  )}
                </div>
                <h2 style={{ margin: '8px 0 4px', fontSize: '22px', color: theme.textPrimary }}>
                  {profile?.name || currentUser.name}
                  {calculatedAge !== null ? ` • ${calculatedAge} yrs` : ''}
                </h2>
                <p style={{ ...styles.subText, color: theme.textSecondary }}>
                  Department: <strong>{profile?.department_name || 'General Congregation'}</strong> • Status:{' '}
                  <strong>{profile?.membership_status || 'Active'}</strong>
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setShowCorrectionModal(true)} style={styles.yellowBtn}>
                  📝 Request Profile Update
                </button>
                <button onClick={() => window.print()} style={styles.blueBtn}>
                  🖨️ Print ID Card
                </button>
              </div>
            </div>

            <div style={styles.twoCol}>
              <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
                <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>Personal Information</h3>
                <div style={styles.infoGrid}>
                  <div><span style={styles.infoKey}>Phone:</span> <strong>{profile?.phone || '—'}</strong></div>
                  <div><span style={styles.infoKey}>Email:</span> <strong>{profile?.email || '—'}</strong></div>
                  <div><span style={styles.infoKey}>Gender:</span> <strong>{profile?.gender || '—'}</strong></div>
                  <div>
                    <span style={styles.infoKey}>Date of Birth:</span>{' '}
                    <strong>{profile?.dob ? new Date(profile.dob).toLocaleDateString() : '—'}</strong>
                  </div>
                  <div><span style={styles.infoKey}>Marital Status:</span> <strong>{profile?.marital_status || '—'}</strong></div>
                  <div><span style={styles.infoKey}>Employment:</span> <strong>{profile?.employment_status || '—'}</strong></div>
                  <div><span style={styles.infoKey}>Baptism:</span> <strong>{profile?.baptism_status || '—'}</strong></div>
                  <div><span style={styles.infoKey}>Address:</span> <strong>{profile?.address || '—'}</strong></div>
                </div>
              </div>

              <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
                <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>Engagement & Emergency Contact</h3>
                <p style={{ ...styles.subText, color: theme.textSecondary }}>
                  Attendance Rate: <strong>{memberSummary?.attendance?.attendanceRate ?? 0}%</strong> ({memberSummary?.attendance?.attendedCount ?? 0} attended)
                </p>
                <p style={{ ...styles.subText, color: theme.textSecondary }}>
                  Last Seen:{' '}
                  <strong>
                    {memberSummary?.attendance?.lastSeen
                      ? new Date(memberSummary.attendance.lastSeen).toLocaleDateString()
                      : 'No check-in yet'}
                  </strong>
                </p>
                <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: `1px solid ${theme.border}` }}>
                  <div style={styles.infoKey}>Emergency Contact</div>
                  <strong>{profile?.emergency_contact_name || 'Not set'}</strong>
                  <div style={{ fontSize: '12px', color: theme.textSecondary }}>{profile?.emergency_contact_phone || ''}</div>
                </div>
              </div>
            </div>

            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>
                Family & Linked Household ({linkedHousehold.length})
              </h3>
              <div style={styles.stackList}>
                {linkedHousehold.length > 0 ? (
                  linkedHousehold.map(hh => (
                    <div key={hh.user_id} style={{ ...styles.rowCard, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                      <div>
                        <strong>{hh.name}</strong> ({hh.relationship_role || 'Member'})
                        {hh.age !== null && <span style={{ fontSize: '12px', color: theme.textSecondary }}> • {hh.age} yrs</span>}
                      </div>
                      <span style={styles.blueBadge}>{hh.member_code || 'Linked'}</span>
                    </div>
                  ))
                ) : (
                  <p style={{ ...styles.subText, color: theme.textSecondary }}>No linked household relatives listed yet.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 3. LIVE CONNECT & FELLOWSHIP TAB */}
        {activeTab === 'connect' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>
                💬 Live Fellowship Room
              </h3>
              <p style={{ ...styles.subText, color: theme.textSecondary, marginBottom: '12px' }}>
                Share encouragement, greetings, or fellowship notes with members, elders, and deacons.
              </p>

              <div style={{ ...styles.chatStream, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                {fellowshipMessages.length > 0 ? (
                  fellowshipMessages.map((msg, i) => (
                    <div key={msg.id || i} style={{ ...styles.chatBubble, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <strong style={{ color: '#1d4ed8', fontSize: '12px' }}>
                          {msg.sender_name} {msg.recipient_name && msg.recipient_name !== 'All Members' ? `→ ${msg.recipient_name}` : ''}
                        </strong>
                        <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 700 }}>
                          {msg.sender_role || 'Member'}
                        </span>
                      </div>
                      <p style={{ margin: '4px 0 0', fontSize: '13px', color: theme.textPrimary }}>{msg.message}</p>
                    </div>
                  ))
                ) : (
                  <p style={{ ...styles.subText, color: theme.textSecondary }}>
                    Start the conversation below—your message will appear here right away.
                  </p>
                )}
              </div>

              <form onSubmit={handlePostFellowshipMessage} style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                <input
                  type="text"
                  placeholder="Write a fellowship greeting or message..."
                  value={fellowshipText}
                  onChange={e => setFellowshipText(e.target.value)}
                  style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder, flex: 1 }}
                />
                <button type="submit" style={styles.blueBtn}>
                  Send
                </button>
              </form>
            </div>

            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>
                🤝 Members, Elders & Deacons Directory ({churchDirectory.length})
              </h3>
              <div style={styles.cardGrid}>
                {churchDirectory.length > 0 ? (
                  churchDirectory.map((person, idx) => (
                    <div
                      key={person.id || idx}
                      style={{ ...styles.miniCard, backgroundColor: theme.subCardBg, borderColor: theme.border }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <span style={styles.blueBadge}>{person.role || person.clearance || 'Member'}</span>
                        <span style={{ fontSize: '11px', color: theme.textSecondary }}>{person.category || 'Congregation'}</span>
                      </div>
                      <h4 style={{ margin: '10px 0 4px', color: theme.textPrimary }}>{person.name}</h4>
                      <p style={{ margin: '0 0 12px', fontSize: '12px', color: theme.textSecondary }}>
                        {person.phone || person.email || 'Active Church Member'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setConnectTarget(person);
                          setConnectMessage('');
                        }}
                        style={styles.yellowBtn}
                      >
                        💬 Connect
                      </button>
                    </div>
                  ))
                ) : (
                  <p style={{ ...styles.subText, color: theme.textSecondary }}>
                    No members found in directory yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 4. FULL 66-BOOK MULTI-LANGUAGE BIBLE TAB */}
        {activeTab === 'bible' && (
          <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
            <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>
              📖 Full Bible Lookup (All 66 Books)
            </h3>
            <p style={{ ...styles.subText, color: theme.textSecondary, marginBottom: '14px' }}>
              Type any passage like <strong>Matthew 1:2</strong> or choose a book, chapter, verse, version, and language/dialect.
            </p>

            <form onSubmit={handleJumpReference} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px', maxWidth: '540px' }}>
              <input
                type="text"
                placeholder='Type passage (e.g. "Matthew 1:2" or "John 3:16")'
                value={referenceJumpInput}
                onChange={e => setReferenceJumpInput(e.target.value)}
                style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder, flex: 1, minWidth: '220px' }}
              />
              <button type="submit" style={styles.blueBtn}>
                Go to Verse
              </button>
            </form>

            <div style={{ marginBottom: '12px' }}>
              <span style={{ ...styles.settingLabel, display: 'block', marginBottom: '6px' }}>Bible Version</span>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {BIBLE_VERSIONS.map(ver => (
                  <button
                    key={ver}
                    type="button"
                    onClick={() => setBibleVersion(ver)}
                    style={bibleVersion === ver ? styles.activeChip : styles.inactiveChip}
                  >
                    {ver}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <span style={{ ...styles.settingLabel, display: 'block', marginBottom: '6px' }}>Language / Dialect</span>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {BIBLE_LANGUAGES.map(lang => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setBibleLang(lang)}
                    style={bibleLang === lang ? styles.greenActiveChip : styles.inactiveChip}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div style={styles.twoCol}>
              <div>
                <label style={styles.settingLabel}>Book ({activeBookObj.testament})</label>
                <select
                  value={selectedBookName}
                  onChange={e => handleBookChange(e.target.value)}
                  style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder, marginTop: '6px' }}
                >
                  {ALL_BIBLE_BOOKS.map(b => (
                    <option key={b.name} value={b.name}>
                      {b.name} ({b.chapters} ch)
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={styles.settingLabel}>Chapter</label>
                  <select
                    value={selectedChapter}
                    onChange={e => {
                      setSelectedChapter(Number(e.target.value));
                      setSelectedVerse(1);
                    }}
                    style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder, marginTop: '6px' }}
                  >
                    {Array.from({ length: activeBookObj.chapters }, (_, i) => i + 1).map(ch => (
                      <option key={ch} value={ch}>
                        Chapter {ch}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={styles.settingLabel}>Verse</label>
                  <select
                    value={selectedVerse}
                    onChange={e => setSelectedVerse(Number(e.target.value))}
                    style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder, marginTop: '6px' }}
                  >
                    {Array.from({ length: 176 }, (_, i) => i + 1).map(v => (
                      <option key={v} value={v}>
                        Verse {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div style={{ ...styles.bibleCard, backgroundColor: theme.subCardBg, borderColor: theme.border, marginTop: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={styles.yellowBadge}>
                  {activeBookObj.name} {selectedChapter}:{selectedVerse}
                </span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <span style={styles.blueBadge}>{bibleVersion}</span>
                  <span style={styles.greenBadge}>{bibleLang}</span>
                </div>
              </div>
              <h4 style={{ margin: '10px 0 6px', fontSize: '16px', color: theme.textPrimary }}>
                {activeBookObj.name} • Chapter {selectedChapter}, Verse {selectedVerse}
              </h4>
              <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.6, color: theme.textPrimary }}>
                {buildStudyNoteForReference(activeBookObj.name, selectedChapter, selectedVerse, bibleVersion, bibleLang)}
              </p>
            </div>
          </div>
        )}

        {/* 5. REAL-TIME AI ASSISTANT CHATBOT TAB */}
        {activeTab === 'ai-chat' && (
          <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
            <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>
              🤖 AI Assistant
            </h3>
            <p style={{ ...styles.subText, color: theme.textSecondary, marginBottom: '12px' }}>
              Ask how to change your username, ask what a noun is, ask the meaning of a word or passage, or ask any question.
            </p>

            <div style={{ ...styles.chatStream, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
              {aiMessages.map((m, idx) => (
                <div
                  key={idx}
                  style={{
                    ...styles.chatBubble,
                    backgroundColor: m.sender === 'AI Assistant' ? theme.subCardBg : '#eff6ff',
                    borderColor: theme.border
                  }}
                >
                  <strong style={{ fontSize: '12px', color: m.sender === 'AI Assistant' ? '#15803d' : '#1d4ed8' }}>
                    {m.sender}
                  </strong>
                  <p style={{ margin: '4px 0 0', fontSize: '13px', color: theme.textPrimary, whiteSpace: 'pre-line' }}>
                    {m.text}
                  </p>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendAiPrompt} style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
              <input
                type="text"
                placeholder="Ask e.g. 'How do I change my username?' or 'What is a noun?'"
                value={aiInput}
                onChange={e => setAiInput(e.target.value)}
                style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder, flex: 1 }}
              />
              <button type="submit" disabled={aiLoading} style={styles.blueBtn}>
                {aiLoading ? 'Thinking...' : 'Ask AI'}
              </button>
            </form>
          </div>
        )}

        {/* 6. ATTENDANCE & QR */}
        {activeTab === 'attendance' && (
          <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
            <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>📲 Attendance & QR Check-In</h3>
            <p style={{ ...styles.subText, color: theme.textSecondary, marginBottom: '12px' }}>
              Get the active <strong>Session Code</strong> or <strong>QR Token</strong> from the service screen, usher table, or QR scanner, enter it below, and submit to mark your attendance.
            </p>

            <div style={{ ...styles.guideBox, backgroundColor: theme.subCardBg, borderColor: theme.border, marginBottom: '14px' }}>
              <strong>How to check in:</strong>
              <ol style={{ margin: '6px 0 0', paddingLeft: '18px', fontSize: '12px', color: theme.textSecondary }}>
                <li>Get the session code (such as <code>QRC-123456</code>) or scan the QR code shown during service.</li>
                <li>Type or paste the session code or scanned QR token below.</li>
                <li>Optionally select any linked children to check them in too, then click <strong>✅ Mark My Attendance</strong>.</li>
              </ol>
            </div>

            <form onSubmit={handleQrCheckIn} style={styles.formStack}>
              <input
                type="text"
                placeholder="Enter Session Code (e.g. QRC-123456)"
                value={sessionCodeInput}
                onChange={e => setSessionCodeInput(e.target.value)}
                style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder }}
              />
              <input
                type="text"
                placeholder="Or Paste Scanned QR Token"
                value={qrTokenInput}
                onChange={e => setQrTokenInput(e.target.value)}
                style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder }}
              />

              {linkedChildren.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: isDark ? '#93c5fd' : '#1e3a8a' }}>
                    Also Check In Linked Children:
                  </span>
                  {linkedChildren.map(child => (
                    <label key={child.user_id} style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        type="checkbox"
                        checked={selectedChildIds.includes(child.user_id)}
                        onChange={() => toggleChildSelection(child.user_id)}
                      />
                      {child.name} ({child.age ?? '?'} yrs)
                    </label>
                  ))}
                </div>
              )}

              <button type="submit" style={styles.blueBtn}>
                ✅ Mark My Attendance
              </button>
            </form>
          </div>
        )}

        {/* 7. FINANCE & PLEDGES */}
        {activeTab === 'finance' && (
          <div style={styles.twoCol}>
            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>🌳 My Pledges</h3>
              <div style={styles.stackList}>
                {(memberSummary?.pledges || []).map(pl => (
                  <div key={pl.id} style={{ ...styles.rowCard, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                    <div>
                      <strong>{pl.title}</strong>
                      <div style={{ fontSize: '12px', color: theme.textSecondary }}>
                        Paid: GH₵ {Number(pl.amount_paid).toFixed(2)} / GH₵ {Number(pl.total_pledged).toFixed(2)}
                      </div>
                    </div>
                    <span style={styles.yellowBadge}>Bal: GH₵ {Number(pl.remaining_balance).toFixed(2)}</span>
                  </div>
                ))}
                {(!memberSummary?.pledges || memberSummary.pledges.length === 0) && (
                  <p style={{ ...styles.subText, color: theme.textSecondary }}>No active pledges recorded yet.</p>
                )}
              </div>
            </div>

            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>🤝 Welfare & Claims</h3>
              <p style={{ ...styles.subText, color: theme.textSecondary }}>
                Total Welfare Dues Logged: <strong>GH₵ {Number(memberSummary?.welfare?.totalDuesPaid || 0).toFixed(2)}</strong>
              </p>
              <div style={styles.stackList}>
                {(memberSummary?.welfare?.claims || []).map(cl => (
                  <div key={cl.id} style={{ ...styles.rowCard, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                    <span>{cl.claim_type} • GH₵ {Number(cl.amount).toFixed(2)}</span>
                    <span style={styles.greenBadge}>{cl.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 8. EVENTS & GROUPS */}
        {activeTab === 'events' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>🎉 Upcoming Events</h3>
              <div style={styles.cardGrid}>
                {events.map(ev => (
                  <div key={ev.id} style={{ ...styles.miniCard, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                    {ev.flyer && (
                      <img
                        src={ev.flyer}
                        alt={ev.title}
                        style={{ width: '100%', height: '120px', objectFit: 'cover', borderRadius: '8px', marginBottom: '8px' }}
                      />
                    )}
                    <span style={styles.yellowBadge}>{ev.date}</span>
                    <h4 style={{ margin: '8px 0 4px', color: theme.textPrimary }}>{ev.title}</h4>
                    <p style={{ margin: '0 0 12px', fontSize: '12px', color: theme.textSecondary }}>{ev.description}</p>
                    <button onClick={() => handleRSVP(ev.id)} style={rsvpStatus[ev.id] ? styles.rsvpBtn : styles.blueBtn}>
                      {rsvpStatus[ev.id] ? '✅ RSVP Confirmed' : 'RSVP Now'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>📖 Small Groups</h3>
              {smallGroups.length > 0 && (
                <select
                  onChange={e => {
                    const found = smallGroups.find(g => String(g.id) === e.target.value);
                    setSelectedGroup(found);
                  }}
                  style={{
                    ...styles.inputField,
                    backgroundColor: theme.inputBg,
                    color: theme.textPrimary,
                    borderColor: theme.inputBorder,
                    maxWidth: '420px',
                    marginBottom: '12px'
                  }}
                >
                  {smallGroups.map(g => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.leader})
                    </option>
                  ))}
                </select>
              )}
              {selectedGroup && (
                <div style={{ ...styles.miniCard, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                  <span style={styles.greenBadge}>{selectedGroup.name}</span>
                  <h4 style={{ margin: '8px 0 4px', color: theme.textPrimary }}>Leader: {selectedGroup.leader}</h4>
                  <p style={{ margin: 0, fontSize: '12px', color: isDark ? '#93c5fd' : '#1d4ed8', fontWeight: 700 }}>
                    Study Guide: {selectedGroup.study_book}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 9. PRAYER WALL */}
        {activeTab === 'prayer' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>🙏 Submit a Prayer Request</h3>
              <form onSubmit={handlePrayerSubmit} style={styles.formStack}>
                <textarea
                  rows={3}
                  required
                  placeholder="Share a prayer request..."
                  value={newPrayer.request}
                  onChange={e => setNewPrayer({ ...newPrayer, request: e.target.value })}
                  style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder }}
                />
                <label style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px', color: theme.textSecondary }}>
                  <input
                    type="checkbox"
                    checked={newPrayer.anonymous}
                    onChange={e => setNewPrayer({ ...newPrayer, anonymous: e.target.checked })}
                  />
                  Post anonymously
                </label>
                <button type="submit" style={styles.blueBtn}>
                  Submit Prayer
                </button>
              </form>
            </div>

            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>Community Prayer Stream</h3>
              <div style={styles.stackList}>
                {prayerWall.map(p => (
                  <div key={p.id} style={{ ...styles.rowCard, backgroundColor: theme.subCardBg, borderColor: theme.border }}>
                    <div>
                      <strong style={{ color: isDark ? '#93c5fd' : '#1d4ed8' }}>{p.member_name}</strong>
                      <p style={{ margin: '4px 0 0', fontSize: '13px', color: theme.textPrimary }}>{p.request}</p>
                    </div>
                    <button onClick={() => handleFireReaction(p.id)} style={styles.smallBlueBtn}>
                      🙏 Pray ({p.fireCount})
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 10. SMS PORTAL & BIRTHDAY REMINDERS */}
        {activeTab === 'sms-portal' && (
          <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
            <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>💬 SMS & Birthday Reminders</h3>
            <p style={{ ...styles.subText, color: theme.textSecondary, marginBottom: '12px' }}>
              Active Birthdays: <strong>{birthdays.length}</strong> • Channel: <strong>{preferredChannel}</strong>
            </p>

            <div style={{ marginBottom: '14px', maxWidth: '520px' }}>
              <input
                type="text"
                placeholder="Optional custom birthday wish message..."
                value={smsNote}
                onChange={e => setSmsNote(e.target.value)}
                style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder }}
              />
            </div>

            <div style={styles.stackList}>
              {birthdays.length > 0 ? (
                birthdays.map((b, idx) => (
                  <div
                    key={b.id || idx}
                    style={{ ...styles.rowCard, backgroundColor: theme.subCardBg, borderColor: theme.border }}
                  >
                    <div>
                      <strong>{b.name}</strong>
                      <div style={{ fontSize: '12px', color: theme.textSecondary }}>
                        {b.date || b.birthday || 'Upcoming Birthday'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <span style={styles.yellowBadge}>{b.date || b.birthday || 'Upcoming'}</span>
                      <button type="button" onClick={() => handleSendBirthdayReminder(b)} style={styles.blueBtn}>
                        Send Wish
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p style={{ ...styles.subText, color: theme.textSecondary }}>
                  No upcoming birthdays listed right now.
                </p>
              )}
            </div>
          </div>
        )}

        {/* 11. REPORTS */}
        {activeTab === 'reports' && (
          <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>📑 My Engagement & Giving Summary</h3>
                <p style={{ ...styles.subText, color: theme.textSecondary }}>
                  Attendance Rate: <strong>{memberSummary?.attendance?.attendanceRate ?? 0}%</strong> • Total Pledged:{' '}
                  <strong>GH₵ {totalPledged.toFixed(2)}</strong>
                </p>
              </div>
              <button onClick={() => window.print()} style={styles.blueBtn}>
                🖨️ Print Summary
              </button>
            </div>
          </div>
        )}

        {/* 12. CLEAN & FLEXIBLE SETTINGS */}
        {activeTab === 'settings' && (
          <div style={styles.twoCol}>
            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>👤 Profile & Username</h3>
              <p style={{ ...styles.subText, color: theme.textSecondary, marginBottom: '12px' }}>
                Update how your username appears on your member dashboard.
              </p>

              <form onSubmit={handleSaveUsername} style={styles.formStack}>
                <label style={styles.settingLabel}>Display Username</label>
                <input
                  type="text"
                  value={usernameInput}
                  onChange={e => setUsernameInput(e.target.value)}
                  placeholder="Enter your preferred name..."
                  style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder }}
                  required
                />
                <button type="submit" style={styles.blueBtn}>
                  Save Username
                </button>
              </form>
            </div>

            <div style={{ ...styles.whiteCard, ...glassCardStyle }}>
              <h3 style={{ ...styles.cardHeading, color: theme.textPrimary }}>🎛️ Personal Preferences</h3>
              <p style={{ ...styles.subText, color: theme.textSecondary, marginBottom: '12px' }}>
                Set your preferred theme mode and messaging choices.
              </p>

              <div style={styles.formStack}>
                <label style={styles.settingLabel}>Theme Mode</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setThemeMode('light')}
                    style={!isDark ? styles.activeChip : styles.inactiveChip}
                  >
                    ☀️ Light Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setThemeMode('dark')}
                    style={isDark ? styles.activeChip : styles.inactiveChip}
                  >
                    🌙 Dark Mode
                  </button>
                </div>

                <label style={styles.settingLabel}>Preferred Notification Channel</label>
                <select
                  value={preferredChannel}
                  onChange={e => setPreferredChannel(e.target.value)}
                  style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder }}
                >
                  <option value="SMS">SMS Alerts</option>
                  <option value="WhatsApp">WhatsApp Updates</option>
                  <option value="Email">Email Notifications</option>
                </select>

                <label style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', color: theme.textSecondary }}>
                  <input
                    type="checkbox"
                    checked={anonymousPrayerDefault}
                    onChange={e => {
                      setAnonymousPrayerDefault(e.target.checked);
                      setNewPrayer(prev => ({ ...prev, anonymous: e.target.checked }));
                    }}
                  />
                  Post prayer requests anonymously by default
                </label>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Floating AI Assistant Quick Toggle */}
      {activeTab !== 'ai-chat' && (
        <button
          type="button"
          onClick={() => setShowAiWidget(prev => !prev)}
          style={styles.aiFabBtn}
        >
          {showAiWidget ? '✕ Close AI' : '🤖 AI Chat'}
        </button>
      )}

      {/* Floating AI Chatbot Pop-Up */}
      {showAiWidget && activeTab !== 'ai-chat' && (
        <div style={{ ...styles.aiPopupCard, ...glassCardStyle, border: '1.5px solid #facc15' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <strong style={{ fontSize: '13px', color: '#1d4ed8' }}>🤖 AI Assistant</strong>
            <button type="button" onClick={() => setShowAiWidget(false)} style={styles.closeModalBtn}>
              ✕
            </button>
          </div>
          <div style={{ ...styles.aiPopupStream, backgroundColor: theme.subCardBg }}>
            {aiMessages.slice(-4).map((m, i) => (
              <div key={i} style={{ fontSize: '12px', marginBottom: '6px' }}>
                <strong>{m.sender}:</strong> {m.text}
              </div>
            ))}
          </div>
          <form onSubmit={handleSendAiPrompt} style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
            <input
              type="text"
              placeholder="Ask a question..."
              value={aiInput}
              onChange={e => setAiInput(e.target.value)}
              style={{ ...styles.inputField, padding: '7px 10px', fontSize: '12px', flex: 1 }}
            />
            <button type="submit" style={styles.blueBtn}>
              Send
            </button>
          </form>
        </div>
      )}

      {/* POP-UP 1: CONNECT WITH MEMBER / ELDER / DEACON */}
      {connectTarget && (
        <div style={styles.modalOverlay}>
          <div style={{ ...styles.modalCard, ...glassCardStyle }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: theme.textPrimary }}>
                💬 Connect with {connectTarget.name}
              </h3>
              <button type="button" onClick={() => setConnectTarget(null)} style={styles.closeModalBtn}>
                ✕
              </button>
            </div>
            <p style={{ fontSize: '12px', color: theme.textSecondary, margin: '0 0 12px' }}>
              Role: <strong>{connectTarget.role || connectTarget.clearance || 'Member'}</strong>
            </p>

            <form onSubmit={handleSendConnectionNote} style={{ ...styles.formStack, maxWidth: '100%' }}>
              <label style={styles.settingLabel}>Your Fellowship Message *</label>
              <textarea
                rows={3}
                required
                placeholder={`Write a message to ${connectTarget.name}...`}
                value={connectMessage}
                onChange={e => setConnectMessage(e.target.value)}
                style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder }}
              />
              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button type="submit" style={{ ...styles.blueBtn, flex: 1 }}>
                  Send Message
                </button>
                <button type="button" onClick={() => setConnectTarget(null)} style={styles.blueOutlineBtn}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POP-UP 2: REQUEST PROFILE CORRECTION */}
      {showCorrectionModal && (
        <div style={styles.modalOverlay}>
          <div style={{ ...styles.modalCard, ...glassCardStyle }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: theme.textPrimary }}>
                📝 Request Profile Correction
              </h3>
              <button type="button" onClick={() => setShowCorrectionModal(false)} style={styles.closeModalBtn}>
                ✕
              </button>
            </div>
            <p style={{ fontSize: '12px', color: theme.textSecondary, margin: '0 0 12px' }}>
              Submit an update request for Admin review.
            </p>

            <form onSubmit={handleSubmitProfileCorrection} style={{ ...styles.formStack, maxWidth: '100%' }}>
              <label style={styles.settingLabel}>Field to Update</label>
              <select
                value={correctionForm.field_name}
                onChange={e => setCorrectionForm({ ...correctionForm, field_name: e.target.value })}
                style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder }}
              >
                {Object.entries(FIELD_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>

              <label style={styles.settingLabel}>Correct / New Value *</label>
              <input
                type="text"
                required
                placeholder="Enter the updated information..."
                value={correctionForm.requested_value}
                onChange={e => setCorrectionForm({ ...correctionForm, requested_value: e.target.value })}
                style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder }}
              />

              <label style={styles.settingLabel}>Reason / Note (Optional)</label>
              <textarea
                rows={2}
                placeholder="Briefly explain why this change is needed..."
                value={correctionForm.reason}
                onChange={e => setCorrectionForm({ ...correctionForm, reason: e.target.value })}
                style={{ ...styles.inputField, backgroundColor: theme.inputBg, color: theme.textPrimary, borderColor: theme.inputBorder }}
              />

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button type="submit" style={{ ...styles.blueBtn, flex: 1 }}>
                  Submit Request
                </button>
                <button type="button" onClick={() => setShowCorrectionModal(false)} style={styles.blueOutlineBtn}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    minHeight: '100vh',
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif"
  },
  sidebar: {
    width: '274px',
    margin: '14px 0 14px 14px',
    padding: '20px 12px',
    borderRadius: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    paddingBottom: '12px',
    borderBottom: '1px solid rgba(59, 130, 246, 0.22)'
  },
  brandLogo: {
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    objectFit: 'cover',
    border: '2px solid #facc15'
  },
  brandText: {
    fontSize: '13px',
    fontWeight: 800,
    margin: 0
  },
  yellowTag: {
    display: 'inline-block',
    marginTop: '2px',
    padding: '2px 8px',
    borderRadius: '999px',
    backgroundColor: '#facc15',
    color: '#0f172a',
    fontSize: '10px',
    fontWeight: 800
  },
  navGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  liquidNavBtn: {
    padding: '10px 14px',
    border: '1px solid rgba(16, 185, 129, 0.35)',
    borderRadius: '999px',
    cursor: 'pointer',
    textAlign: 'left',
    fontSize: '12px',
    fontWeight: 700,
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
    boxShadow: 'inset 0 1.5px 2px rgba(255, 255, 255, 0.85), 0 8px 16px rgba(2, 132, 199, 0.1)'
  },
  liquidNavActive: {
    padding: '10px 14px',
    background: 'linear-gradient(180deg, #38bdf8 0%, #1d4ed8 100%)',
    border: '1.5px solid #facc15',
    color: '#ffffff',
    borderRadius: '999px',
    cursor: 'pointer',
    textAlign: 'left',
    fontSize: '12px',
    fontWeight: 800,
    boxShadow: 'inset 0 2px 3px rgba(255, 255, 255, 0.65), 0 10px 22px rgba(29, 78, 216, 0.32)'
  },
  verseBox: {
    marginTop: 'auto',
    padding: '12px',
    borderRadius: '16px',
    border: '1px solid rgba(16, 185, 129, 0.4)'
  },
  reactionBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    color: '#15803d',
    border: '1px solid #86efac',
    padding: '4px 8px',
    borderRadius: '999px',
    fontSize: '11px',
    fontWeight: 700,
    cursor: 'pointer'
  },
  reactionActive: {
    backgroundColor: '#facc15',
    color: '#0f172a',
    border: '1px solid #eab308',
    padding: '4px 8px',
    borderRadius: '999px',
    fontSize: '11px',
    fontWeight: 800,
    cursor: 'pointer'
  },
  logoutBtn: {
    padding: '9px 14px',
    backgroundColor: 'rgba(254, 242, 242, 0.9)',
    color: '#dc2626',
    border: '1px solid #fecaca',
    borderRadius: '999px',
    cursor: 'pointer',
    fontWeight: 700,
    fontSize: '12px'
  },
  mainContent: {
    flex: 1,
    padding: '22px 26px',
    overflowY: 'auto'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '18px',
    flexWrap: 'wrap',
    gap: '12px',
    padding: '16px 20px',
    borderRadius: '20px'
  },
  welcomeText: {
    margin: 0,
    fontSize: '22px',
    fontWeight: 800
  },
  subText: {
    margin: '4px 0 0',
    fontSize: '13px'
  },
  yellowBtn: {
    padding: '9px 15px',
    background: 'linear-gradient(180deg, #fde047 0%, #facc15 100%)',
    color: '#0f172a',
    border: '1px solid #eab308',
    borderRadius: '999px',
    fontWeight: 800,
    fontSize: '12px',
    cursor: 'pointer',
    boxShadow: 'inset 0 1px 2px rgba(255, 255, 255, 0.8), 0 6px 14px rgba(234, 179, 8, 0.22)'
  },
  greenOutlineBtn: {
    padding: '9px 15px',
    background: 'linear-gradient(180deg, #bbf7d0 0%, #86efac 100%)',
    color: '#14532d',
    border: '1px solid #4ade80',
    borderRadius: '999px',
    cursor: 'pointer',
    fontWeight: 800,
    fontSize: '12px',
    boxShadow: 'inset 0 1px 2px rgba(255, 255, 255, 0.8), 0 6px 14px rgba(22, 163, 74, 0.18)'
  },
  blueOutlineBtn: {
    padding: '9px 15px',
    background: 'linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%)',
    color: '#1d4ed8',
    border: '1px solid #93c5fd',
    borderRadius: '999px',
    cursor: 'pointer',
    fontWeight: 700,
    fontSize: '12px'
  },
  userBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: 'rgba(239, 246, 255, 0.92)',
    padding: '8px 14px',
    borderRadius: '999px',
    border: '1px solid #93c5fd'
  },
  successBox: {
    backgroundColor: 'rgba(220, 252, 231, 0.92)',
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
    backgroundColor: 'rgba(254, 242, 242, 0.92)',
    backdropFilter: 'blur(12px)',
    border: '1px solid #fca5a5',
    color: '#b91c1c',
    padding: '12px 16px',
    borderRadius: '14px',
    fontSize: '13px',
    fontWeight: 700,
    marginBottom: '16px'
  },
  announcementBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '14px 18px',
    borderRadius: '18px'
  },
  demoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))',
    gap: '10px',
    marginTop: '10px'
  },
  demoTile: {
    padding: '12px',
    borderRadius: '14px',
    border: '1px solid rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    backdropFilter: 'blur(10px)'
  },
  demoNumber: {
    fontSize: '20px',
    fontWeight: 900,
    marginTop: '4px'
  },
  kpiRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '14px'
  },
  statCard: {
    padding: '16px',
    borderRadius: '18px'
  },
  statLabel: {
    fontSize: '11px',
    fontWeight: 800
  },
  statNumber: {
    fontSize: '22px',
    fontWeight: 900,
    margin: '6px 0 4px'
  },
  statSub: {
    fontSize: '11px'
  },
  liveCard: {
    padding: '20px',
    borderRadius: '20px'
  },
  streamContainer: {
    width: '100%',
    aspectRatio: '2.4 / 1',
    borderRadius: '16px',
    overflow: 'hidden',
    backgroundColor: '#0f172a'
  },
  iframeStream: {
    width: '100%',
    height: '100%',
    border: 'none'
  },
  profileBanner: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    padding: '20px',
    borderRadius: '20px',
    borderTop: '5px solid #facc15'
  },
  infoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '10px',
    fontSize: '13px'
  },
  infoKey: {
    display: 'block',
    fontSize: '11px',
    color: '#64748b',
    fontWeight: 700
  },
  twoCol: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '16px'
  },
  whiteCard: {
    padding: '20px',
    borderRadius: '20px'
  },
  guideBox: {
    padding: '12px 14px',
    borderRadius: '14px',
    border: '1px solid rgba(59, 130, 246, 0.25)',
    fontSize: '13px'
  },
  bibleCard: {
    padding: '18px',
    borderRadius: '16px',
    border: '1px solid rgba(16, 185, 129, 0.35)'
  },
  chatStream: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    maxHeight: '260px',
    overflowY: 'auto',
    padding: '12px',
    borderRadius: '14px',
    border: '1px solid rgba(59, 130, 246, 0.25)'
  },
  chatBubble: {
    padding: '10px 12px',
    borderRadius: '12px',
    border: '1px solid rgba(148, 163, 184, 0.25)'
  },
  aiFabBtn: {
    position: 'fixed',
    right: '22px',
    bottom: '22px',
    zIndex: 900,
    padding: '11px 18px',
    borderRadius: '999px',
    border: '1.5px solid #facc15',
    background: 'linear-gradient(180deg, #38bdf8 0%, #1d4ed8 100%)',
    color: '#ffffff',
    fontWeight: 800,
    fontSize: '12px',
    cursor: 'pointer',
    boxShadow: 'inset 0 1px 2px rgba(255, 255, 255, 0.6), 0 12px 26px rgba(29, 78, 216, 0.35)'
  },
  aiPopupCard: {
    position: 'fixed',
    right: '22px',
    bottom: '70px',
    width: '325px',
    zIndex: 950,
    padding: '14px',
    borderRadius: '20px'
  },
  aiPopupStream: {
    maxHeight: '180px',
    overflowY: 'auto',
    padding: '8px',
    borderRadius: '12px'
  },
  cardHeading: {
    margin: '0 0 10px',
    fontSize: '16px',
    fontWeight: 800
  },
  settingLabel: {
    fontSize: '12px',
    fontWeight: 700,
    color: '#1d4ed8'
  },
  activeChip: {
    padding: '8px 14px',
    borderRadius: '999px',
    border: '1px solid #facc15',
    background: 'linear-gradient(180deg, #38bdf8 0%, #1d4ed8 100%)',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer'
  },
  greenActiveChip: {
    padding: '8px 14px',
    borderRadius: '999px',
    border: '1px solid #facc15',
    background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer'
  },
  inactiveChip: {
    padding: '8px 14px',
    borderRadius: '999px',
    border: '1px solid rgba(148, 163, 184, 0.45)',
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    color: '#0f172a',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer'
  },
  stackList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  rowCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 14px',
    borderRadius: '14px',
    border: '1px solid rgba(148, 163, 184, 0.25)',
    fontSize: '13px'
  },
  formStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    maxWidth: '520px'
  },
  inputField: {
    width: '100%',
    padding: '10px 12px',
    backgroundColor: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '12px',
    color: '#0f172a',
    fontSize: '13px',
    boxSizing: 'border-box'
  },
  blueBtn: {
    padding: '10px 18px',
    background: 'linear-gradient(180deg, #38bdf8 0%, #1d4ed8 100%)',
    color: '#ffffff',
    border: '1px solid rgba(255, 255, 255, 0.45)',
    borderRadius: '999px',
    fontWeight: 700,
    fontSize: '13px',
    cursor: 'pointer',
    boxShadow: 'inset 0 1px 2px rgba(255, 255, 255, 0.5), 0 8px 18px rgba(29, 78, 216, 0.25)'
  },
  rsvpBtn: {
    padding: '10px 16px',
    backgroundColor: '#dcfce7',
    color: '#15803d',
    border: '1px solid #4ade80',
    borderRadius: '999px',
    fontWeight: 800,
    fontSize: '13px',
    cursor: 'pointer'
  },
  smallBlueBtn: {
    padding: '6px 12px',
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
    border: '1px solid #93c5fd',
    borderRadius: '999px',
    fontWeight: 700,
    fontSize: '11px',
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
    backgroundColor: '#dbeafe',
    color: '#1e40af',
    fontSize: '11px',
    fontWeight: 700
  },
  greenBadge: {
    padding: '4px 10px',
    borderRadius: '999px',
    backgroundColor: '#dcfce7',
    color: '#15803d',
    fontSize: '11px',
    fontWeight: 800
  },
  cardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '14px'
  },
  miniCard: {
    padding: '14px',
    borderRadius: '14px',
    border: '1px solid rgba(148, 163, 184, 0.25)'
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
    maxWidth: '480px',
    borderRadius: '22px',
    padding: '22px',
    border: '1.5px solid #facc15'
  },
  closeModalBtn: {
    border: 'none',
    backgroundColor: '#eff6ff',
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
    fontSize: '17px',
    fontWeight: 800
  }
};