import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';

const LOGO_URL = '/cop-logo.jpg';
const WALLPAPER_URL = '/memberverse.jpg';

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [setupData, setSetupData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();

  // Dynamic Password Strength Calculation (Red/Amber/Green)
  const calculateStrength = (pass) => {
    let score = 0;
    if (!pass) return { score: 0, label: '', color: '#94a3b8' };
    if (pass.length >= 6) score++;
    if (pass.length >= 10) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;

    if (score <= 2) return { score: 33, label: 'Weak ⚠️', color: '#dc2626' };
    if (score <= 4) return { score: 66, label: 'Moderate ⚡', color: '#eab308' };
    return { score: 100, label: 'Strong ✅', color: '#15803d' };
  };

  const strength = calculateStrength(password);

  const handleSignup = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, clearance: 'Member' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');

      localStorage.clear();
      setSetupData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div style={styles.container}>
      <style>{`
        @keyframes luxGlassSignup {
          from { opacity: 0; transform: translateY(20px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .lux-signup-input {
          transition: all 0.2s ease;
        }
        .lux-signup-input::placeholder {
          color: rgba(15, 23, 42, 0.55);
        }
        .lux-signup-input:focus {
          border-color: rgba(29, 78, 216, 0.75) !important;
          background-color: rgba(255, 255, 255, 0.58) !important;
          box-shadow: inset 0 1px 2px rgba(255, 255, 255, 0.8), 0 0 0 3px rgba(250, 204, 21, 0.35) !important;
        }
        .lux-signup-cta:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: inset 0 1.5px 2px rgba(255, 255, 255, 0.8), 0 14px 28px rgba(29, 78, 216, 0.36) !important;
        }
        .lux-signup-cta:active:not(:disabled) {
          transform: translateY(0);
        }
      `}</style>

      {/* Main Translucent Glass Card */}
      <div style={styles.card}>
        <div style={styles.topBar}>
          <span style={styles.badge}>✨ Member Registration</span>
        </div>

        {/* Bold Church Identity */}
        <div style={styles.brandBlock}>
          <img src={LOGO_URL} alt="The Church of Pentecost Logo" style={styles.logo} />
          <div style={styles.churchName}>THE CHURCH OF PENTECOST, AOWC</div>
          <span style={styles.yellowRibbon}>GRACE • TRUTH • FELLOWSHIP</span>
        </div>

        <div style={styles.header}>
          <h2 style={styles.title}>Create Account</h2>
          <p style={styles.subtitle}>Join the community and set up your authenticator access.</p>
        </div>

        {error && <div style={styles.errorBox}>⚠️ {error}</div>}

        {!setupData ? (
          <form onSubmit={handleSignup} style={styles.form}>
            <div style={styles.inputGroup}>
              <label style={styles.label}>Full Name</label>
              <input
                type="text"
                className="lux-signup-input"
                placeholder="Your full name"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                style={styles.input}
              />
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.label}>Email Address</label>
              <input
                type="email"
                className="lux-signup-input"
                placeholder="name@church.org"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                style={styles.input}
              />
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.label}>Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="lux-signup-input"
                  placeholder="Create a strong password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  style={{ ...styles.input, paddingRight: '46px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={styles.eyeBtn}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? '👁️' : '🙈'}
                </button>
              </div>

              {/* Password Strength Bar */}
              {password && (
                <div style={{ marginTop: '6px' }}>
                  <div style={styles.strengthTrack}>
                    <div
                      style={{
                        ...styles.strengthFill,
                        width: `${strength.score}%`,
                        backgroundColor: strength.color
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                    <span style={{ fontSize: '11px', color: '#1e293b', fontWeight: 700 }}>Password Strength</span>
                    <span style={{ fontSize: '11px', fontWeight: 800, color: strength.color }}>{strength.label}</span>
                  </div>
                </div>
              )}
            </div>

            <button type="submit" disabled={loading} className="lux-signup-cta" style={styles.button}>
              {loading ? 'Setting up your account...' : 'Create Account →'}
            </button>

            <p style={styles.footerText}>
              Already have an account? <Link to="/login" style={styles.link}>Sign in</Link>
            </p>
          </form>
        ) : (
          /* 2FA Setup Step */
          <div style={styles.qrContainer}>
            <h3 style={styles.qrTitle}>Set Up 2FA Authenticator 🔐</h3>
            <p style={styles.qrText}>Scan this QR code using Google Authenticator or Authy:</p>

            <div style={styles.qrWrapper}>
              <img src={setupData.qrCode} alt="2FA QR Code" style={styles.qrImage} />
            </div>

            <div style={styles.secretBox}>
              <span style={{ fontSize: '12px', color: '#1e3a8a', fontWeight: 700 }}>Secret Key:</span>
              <code style={styles.code}>{setupData.secret}</code>
              <button
                type="button"
                onClick={() => copyToClipboard(setupData.secret)}
                style={styles.copyBtn}
              >
                {copied ? 'Copied ✅' : 'Copy 📋'}
              </button>
            </div>

            <button onClick={() => navigate('/login')} className="lux-signup-cta" style={styles.button}>
              Proceed to Sign In →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: `linear-gradient(145deg, rgba(255, 255, 255, 0.32) 0%, rgba(219, 234, 254, 0.26) 52%, rgba(220, 252, 231, 0.24) 100%), url('${WALLPAPER_URL}')`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundAttachment: 'fixed',
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    padding: '22px'
  },
  card: {
    width: '100%',
    maxWidth: '445px',
    background: 'linear-gradient(160deg, rgba(255, 255, 255, 0.34) 0%, rgba(224, 242, 254, 0.22) 55%, rgba(220, 252, 231, 0.24) 100%)',
    backdropFilter: 'blur(26px)',
    WebkitBackdropFilter: 'blur(26px)',
    borderRadius: '28px',
    border: '1.5px solid rgba(255, 255, 255, 0.82)',
    borderTop: '4px solid rgba(250, 204, 21, 0.92)',
    padding: '32px',
    boxShadow: 'inset 0 1.5px 3px rgba(255, 255, 255, 0.9), 0 24px 56px rgba(15, 23, 42, 0.22)',
    animation: 'luxGlassSignup 0.35s ease'
  },
  topBar: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: '14px'
  },
  badge: {
    display: 'inline-block',
    padding: '5px 14px',
    fontSize: '11px',
    fontWeight: 800,
    color: '#14532d',
    backgroundColor: 'rgba(187, 247, 208, 0.55)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(74, 222, 128, 0.75)',
    borderRadius: '999px',
    textTransform: 'uppercase',
    letterSpacing: '0.04em'
  },
  brandBlock: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    padding: '14px 12px 16px',
    marginBottom: '16px',
    borderRadius: '20px',
    backgroundColor: 'rgba(255, 255, 255, 0.26)',
    backdropFilter: 'blur(14px)',
    border: '1px solid rgba(255, 255, 255, 0.72)',
    boxShadow: 'inset 0 1px 2px rgba(255, 255, 255, 0.75)'
  },
  logo: {
    width: '68px',
    height: '68px',
    borderRadius: '50%',
    objectFit: 'cover',
    border: '3px solid #facc15',
    boxShadow: '0 8px 22px rgba(29, 78, 216, 0.25)',
    marginBottom: '10px'
  },
  churchName: {
    fontSize: '17px',
    fontWeight: 900,
    color: '#0f172a',
    letterSpacing: '0.03em',
    lineHeight: 1.25
  },
  yellowRibbon: {
    display: 'inline-block',
    marginTop: '6px',
    padding: '3px 11px',
    borderRadius: '999px',
    backgroundColor: 'rgba(250, 204, 21, 0.88)',
    color: '#0f172a',
    fontSize: '10px',
    fontWeight: 800,
    letterSpacing: '0.05em'
  },
  header: {
    marginBottom: '18px',
    textAlign: 'center'
  },
  title: {
    color: '#0f172a',
    fontSize: '23px',
    fontWeight: 800,
    margin: '0 0 4px 0'
  },
  subtitle: {
    color: '#1e293b',
    fontSize: '13px',
    margin: 0,
    fontWeight: 500
  },
  errorBox: {
    backgroundColor: 'rgba(254, 226, 226, 0.68)',
    backdropFilter: 'blur(12px)',
    border: '1px solid rgba(248, 113, 113, 0.8)',
    color: '#991b1b',
    padding: '11px 14px',
    borderRadius: '14px',
    fontSize: '13px',
    fontWeight: 700,
    marginBottom: '14px',
    textAlign: 'center'
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '15px'
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  label: {
    color: '#1e3a8a',
    fontSize: '12px',
    fontWeight: 800
  },
  input: {
    width: '100%',
    padding: '12px 16px',
    backgroundColor: 'rgba(255, 255, 255, 0.32)',
    backdropFilter: 'blur(12px)',
    border: '1.2px solid rgba(255, 255, 255, 0.78)',
    borderRadius: '999px',
    color: '#0f172a',
    fontSize: '14px',
    fontWeight: 600,
    outline: 'none',
    boxSizing: 'border-box',
    boxShadow: 'inset 0 1px 2px rgba(255, 255, 255, 0.65)'
  },
  eyeBtn: {
    position: 'absolute',
    right: '14px',
    top: '50%',
    transform: 'translateY(-50%)',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '15px'
  },
  strengthTrack: {
    width: '100%',
    height: '5px',
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
    borderRadius: '999px',
    overflow: 'hidden'
  },
  strengthFill: {
    height: '100%',
    borderRadius: '999px',
    transition: 'all 0.3s ease'
  },
  button: {
    width: '100%',
    padding: '13px 20px',
    background: 'linear-gradient(180deg, rgba(56, 189, 248, 0.88) 0%, rgba(29, 78, 216, 0.94) 100%)',
    color: '#ffffff',
    border: '1.5px solid rgba(250, 204, 21, 0.9)',
    borderRadius: '999px',
    fontSize: '14px',
    fontWeight: 800,
    cursor: 'pointer',
    boxShadow: 'inset 0 1.5px 2px rgba(255, 255, 255, 0.65), 0 10px 24px rgba(29, 78, 216, 0.28)',
    marginTop: '4px',
    transition: 'all 0.2s ease'
  },
  footerText: {
    color: '#0f172a',
    fontSize: '13px',
    textAlign: 'center',
    margin: '6px 0 0 0',
    fontWeight: 600
  },
  link: {
    color: '#1d4ed8',
    textDecoration: 'none',
    fontWeight: 800
  },
  qrContainer: {
    textAlign: 'center',
    animation: 'luxGlassSignup 0.35s ease'
  },
  qrTitle: {
    color: '#0f172a',
    fontSize: '19px',
    fontWeight: 800,
    marginBottom: '6px'
  },
  qrText: {
    color: '#1e293b',
    fontSize: '13px',
    marginBottom: '16px'
  },
  qrWrapper: {
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    padding: '14px',
    borderRadius: '20px',
    display: 'inline-block',
    marginBottom: '16px',
    border: '1.5px solid #facc15',
    boxShadow: '0 10px 24px rgba(15, 23, 42, 0.14)'
  },
  qrImage: {
    display: 'block',
    width: '160px',
    height: '160px'
  },
  secretBox: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: '8px',
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
    backdropFilter: 'blur(12px)',
    padding: '10px 14px',
    borderRadius: '14px',
    marginBottom: '18px',
    border: '1px solid rgba(255, 255, 255, 0.78)'
  },
  code: {
    color: '#14532d',
    fontFamily: 'monospace',
    fontWeight: 800,
    fontSize: '13px'
  },
  copyBtn: {
    backgroundColor: 'rgba(187, 247, 208, 0.85)',
    color: '#14532d',
    border: '1px solid #4ade80',
    padding: '5px 10px',
    borderRadius: '999px',
    cursor: 'pointer',
    fontSize: '11px',
    fontWeight: 800
  }
};