import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';

const LOGO_URL = '/cop-logo.jpg';
const WALLPAPER_URL = '/memberverse.jpg';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // View mode: 'login' | 'forgot'
  const [authMode, setAuthMode] = useState('login');

  // Forgot Password States
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState(1); // 1: Request Code, 2: Verify & Reset

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Security Flowchart & Demo Mode State
  const [showDemo, setShowDemo] = useState(false);
  const [pipelineStep, setPipelineStep] = useState(0);
  const [authStatus, setAuthStatus] = useState(null);

  const navigate = useNavigate();

  // Handle Standard Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (showDemo) {
      setPipelineStep(1); await new Promise(r => setTimeout(r, 250));
      setPipelineStep(2); await new Promise(r => setTimeout(r, 250));
      setPipelineStep(3); await new Promise(r => setTimeout(r, 250));
      setPipelineStep(4); await new Promise(r => setTimeout(r, 250));
      setPipelineStep(5); await new Promise(r => setTimeout(r, 250));
    }

    try {
      const res = await fetch( `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, token })
      });
      const data = await res.json();

      if (!res.ok) {
        if (showDemo) {
          setAuthStatus('wrong');
          setPipelineStep(6);
        }
        throw new Error(data.error || 'Login failed');
      }

      if (showDemo) {
        setAuthStatus('valid');
        setPipelineStep(6);
        await new Promise(r => setTimeout(r, 600));
      }

      localStorage.clear();
      localStorage.setItem('token', data.token);
      localStorage.setItem('clearance', data.clearance);
      localStorage.setItem('userName', data.name || data.user?.name || 'User');
      localStorage.setItem('userClearance', data.clearance);
      if (data.memberCode) localStorage.setItem('memberCode', data.memberCode);
      if (data.assigned_department_id) {
        localStorage.setItem('assignedDepartmentId', String(data.assigned_department_id));
      }
      if (data.department_name) {
        localStorage.setItem('departmentName', data.department_name);
      }

      if (data.clearance === 'Admin') {
        navigate('/dashboard');
      } else if (data.clearance === 'Finance') {
        navigate('/finance-dashboard');
      } else if (data.clearance === 'Leader') {
        navigate('/leader-dashboard');
      } else {
        navigate('/member-dashboard');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 1: Request Password Reset Code
  const handleRequestReset = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send reset code.');

      setSuccessMsg('Password reset code sent to your email!');
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Submit New Password with Code
  const handleConfirmReset = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await fetch('http://localhost:5000/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail, code: resetCode, newPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password reset failed.');

      setSuccessMsg('Password successfully reset! Redirecting to login...');
      setTimeout(() => {
        setAuthMode('login');
        setStep(1);
        setSuccessMsg('');
      }, 2500);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <style>{`
        @keyframes luxGlassEnter {
          from { opacity: 0; transform: translateY(20px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .lux-glass-input {
          transition: all 0.2s ease;
        }
        .lux-glass-input::placeholder {
          color: rgba(15, 23, 42, 0.55);
        }
        .lux-glass-input:focus {
          border-color: rgba(29, 78, 216, 0.75) !important;
          background-color: rgba(255, 255, 255, 0.58) !important;
          box-shadow: inset 0 1px 2px rgba(255, 255, 255, 0.8), 0 0 0 3px rgba(250, 204, 21, 0.35) !important;
        }
        .lux-pill-cta:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: inset 0 1.5px 2px rgba(255, 255, 255, 0.8), 0 14px 28px rgba(29, 78, 216, 0.36) !important;
        }
        .lux-pill-sub:hover {
          transform: translateY(-1px);
          background-color: rgba(255, 255, 255, 0.45) !important;
        }
      `}</style>

      <div style={{ ...styles.card, maxWidth: showDemo && authMode === 'login' ? '555px' : '445px' }}>
        {/* Top Bar */}
        <div style={styles.topBar}>
          <span style={styles.badge}>✨ Portal Access</span>
          {authMode === 'login' && (
            <button
              type="button"
              className="lux-pill-sub"
              onClick={() => { setShowDemo(!showDemo); setPipelineStep(0); setAuthStatus(null); }}
              style={styles.toggleBtn}
            >
              {showDemo ? 'Hide Security Flow' : '🛡️ Security View'}
            </button>
          )}
        </div>

        {/* Bold Church Identity */}
        <div style={styles.brandBlock}>
          <img src={LOGO_URL} alt="The Church of Pentecost Logo" style={styles.logo} />
          <div style={styles.churchName}>THE CHURCH OF PENTECOST, AOWC</div>
          <span style={styles.yellowRibbon}>GRACE • TRUTH • FELLOWSHIP</span>
        </div>

        <div style={styles.header}>
          <h2 style={styles.title}>
            {authMode === 'login' ? 'Welcome Back' : 'Reset Password 🔑'}
          </h2>
          <p style={styles.subtitle}>
            {authMode === 'login'
              ? 'Sign in with your account and 2FA code to continue.'
              : 'Enter your registered email to recover access to your account.'}
          </p>
        </div>

        {error && <div style={styles.errorBox}>⚠️ {error}</div>}
        {successMsg && <div style={styles.successBox}>✅ {successMsg}</div>}

        {/* VIEW 1: STANDARD LOGIN FORM */}
        {authMode === 'login' ? (
          <form onSubmit={handleLogin} style={styles.form}>
            <div style={styles.inputGroup}>
              <label style={styles.label}>Email Address</label>
              <input
                type="email"
                className="lux-glass-input"
                placeholder="name@church.org"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                style={styles.input}
              />
            </div>

            <div style={styles.inputGroup}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={styles.label}>Password</label>
                <button
                  type="button"
                  onClick={() => { setAuthMode('forgot'); setError(''); setSuccessMsg(''); }}
                  style={styles.textLinkBtn}
                >
                  Forgot password?
                </button>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="lux-glass-input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  style={{ ...styles.input, paddingRight: '46px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={styles.eyeBtn}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? '👁️' : '🙈'}
                </button>
              </div>
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.label}>2FA OTP Code (Authenticator)</label>
              <input
                type="text"
                className="lux-glass-input"
                placeholder="123456"
                value={token}
                onChange={e => setToken(e.target.value)}
                required
                maxLength="6"
                style={{ ...styles.input, letterSpacing: '0.2em', fontFamily: 'monospace', fontWeight: 800 }}
              />
            </div>

            <button type="submit" disabled={loading} className="lux-pill-cta" style={styles.button}>
              {loading ? 'Verifying Credentials...' : 'Sign In →'}
            </button>

            {/* Optional Security Flowchart Demo */}
            {showDemo && (
              <div style={styles.flowchartContainer}>
                <div style={styles.flowHeader}>
                  <span style={{ color: '#1e3a8a', fontSize: '11px', fontWeight: 800 }}>
                    🛡️ SECURITY VERIFICATION PIPELINE
                  </span>
                  <span onClick={() => { setPipelineStep(0); setAuthStatus(null); }} style={styles.resetText}>
                    Reset
                  </span>
                </div>

                <div style={styles.flowSteps}>
                  <div style={{ ...styles.flowStepBox, borderColor: pipelineStep >= 1 ? '#1d4ed8' : 'rgba(255, 255, 255, 0.5)' }}>
                    <span style={styles.flowStepText}>Pass</span>
                  </div>
                  <span style={styles.arrow}>→</span>
                  <div style={{ ...styles.flowStepBox, borderColor: pipelineStep >= 2 ? '#1d4ed8' : 'rgba(255, 255, 255, 0.5)' }}>
                    <span style={styles.flowStepText}>Salt</span>
                  </div>
                  <span style={styles.arrow}>→</span>
                  <div style={{ ...styles.flowStepBox, borderColor: pipelineStep >= 3 ? '#eab308' : 'rgba(255, 255, 255, 0.5)' }}>
                    <span style={styles.flowStepText}>Pepper</span>
                  </div>
                  <span style={styles.arrow}>→</span>
                  <div style={{ ...styles.flowStepBox, borderColor: pipelineStep >= 4 ? '#15803d' : 'rgba(255, 255, 255, 0.5)' }}>
                    <span style={styles.flowStepText}>Hash</span>
                  </div>
                  <span style={styles.arrow}>→</span>
                  <div style={{ ...styles.flowStepBox, borderColor: pipelineStep >= 5 ? '#0284c7' : 'rgba(255, 255, 255, 0.5)' }}>
                    <span style={styles.flowStepText}>2FA</span>
                  </div>
                  <span style={styles.arrow}>→</span>
                  <div
                    style={{
                      ...styles.flowStepBox,
                      borderColor:
                        pipelineStep === 6
                          ? authStatus === 'valid'
                            ? '#16a34a'
                            : '#dc2626'
                          : 'rgba(255, 255, 255, 0.5)',
                      backgroundColor:
                        pipelineStep === 6
                          ? authStatus === 'valid'
                            ? 'rgba(187, 247, 208, 0.55)'
                            : 'rgba(254, 202, 202, 0.55)'
                          : 'rgba(255, 255, 255, 0.35)'
                    }}
                  >
                    <span
                      style={{
                        color:
                          pipelineStep === 6
                            ? authStatus === 'valid'
                              ? '#14532d'
                              : '#991b1b'
                            : '#1e293b',
                        fontSize: '10px',
                        fontWeight: 800
                      }}
                    >
                      {authStatus === 'valid' ? 'Valid' : authStatus === 'wrong' ? 'Fail' : 'Result'}
                    </span>
                  </div>
                </div>
                <div style={styles.flowFooterStatus}>
                  {pipelineStep === 0 && 'Submit credentials to preview password hashing & 2FA verification.'}
                  {pipelineStep > 0 && pipelineStep < 6 && 'Running salted & peppered verification...'}
                  {pipelineStep === 6 && authStatus === 'valid' && 'Verification Successful! Redirecting to workspace...'}
                  {pipelineStep === 6 && authStatus === 'wrong' && 'Verification Failed! Check email, password, or OTP code.'}
                </div>
              </div>
            )}

            <p style={styles.footerText}>
              Don&apos;t have an account? <Link to="/signup" style={styles.link}>Create an account</Link>
            </p>
          </form>
        ) : (
          /* VIEW 2: FORGOT / RESET PASSWORD FORM */
          <div>
            {step === 1 ? (
              <form onSubmit={handleRequestReset} style={styles.form}>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Your Registered Email</label>
                  <input
                    type="email"
                    className="lux-glass-input"
                    placeholder="name@church.org"
                    value={resetEmail}
                    onChange={e => setResetEmail(e.target.value)}
                    required
                    style={styles.input}
                  />
                </div>
                <button type="submit" disabled={loading} className="lux-pill-cta" style={styles.button}>
                  {loading ? 'Sending Code...' : 'Send Reset Code →'}
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setError(''); setSuccessMsg(''); }}
                  style={styles.backBtn}
                >
                  ← Back to Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmReset} style={styles.form}>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Verification Code (sent to email)</label>
                  <input
                    type="text"
                    className="lux-glass-input"
                    placeholder="Enter 6-digit code"
                    value={resetCode}
                    onChange={e => setResetCode(e.target.value)}
                    required
                    style={styles.input}
                  />
                </div>

                <div style={styles.inputGroup}>
                  <label style={styles.label}>New Password</label>
                  <input
                    type="password"
                    className="lux-glass-input"
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    required
                    style={styles.input}
                  />
                </div>

                <button type="submit" disabled={loading} className="lux-pill-cta" style={styles.button}>
                  {loading ? 'Updating Password...' : 'Reset Password →'}
                </button>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  style={styles.backBtn}
                >
                  ← Resend Code
                </button>
              </form>
            )}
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
    background: 'linear-gradient(160deg, rgba(255, 255, 255, 0.34) 0%, rgba(224, 242, 254, 0.22) 55%, rgba(220, 252, 231, 0.24) 100%)',
    backdropFilter: 'blur(26px)',
    WebkitBackdropFilter: 'blur(26px)',
    borderRadius: '28px',
    border: '1.5px solid rgba(255, 255, 255, 0.82)',
    borderTop: '4px solid rgba(250, 204, 21, 0.92)',
    padding: '32px',
    boxShadow: 'inset 0 1.5px 3px rgba(255, 255, 255, 0.9), 0 24px 56px rgba(15, 23, 42, 0.22)',
    transition: 'all 0.25s ease',
    animation: 'luxGlassEnter 0.35s ease'
  },
  topBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '16px'
  },
  badge: {
    display: 'inline-block',
    padding: '5px 12px',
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
  toggleBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.32)',
    backdropFilter: 'blur(10px)',
    color: '#1e3a8a',
    border: '1px solid rgba(255, 255, 255, 0.75)',
    padding: '6px 12px',
    borderRadius: '999px',
    fontSize: '11px',
    fontWeight: 700,
    cursor: 'pointer'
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
    backgroundColor: 'rgba(254, 226, 226, 0.65)',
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
  successBox: {
    backgroundColor: 'rgba(220, 252, 231, 0.65)',
    backdropFilter: 'blur(12px)',
    border: '1px solid rgba(74, 222, 128, 0.8)',
    color: '#14532d',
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
  textLinkBtn: {
    background: 'none',
    border: 'none',
    color: '#15803d',
    fontSize: '12px',
    cursor: 'pointer',
    padding: 0,
    fontWeight: 800,
    textDecoration: 'underline'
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
  backBtn: {
    background: 'transparent',
    border: 'none',
    color: '#1e3a8a',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
    textAlign: 'center',
    marginTop: '4px'
  },
  flowchartContainer: {
    marginTop: '8px',
    padding: '14px',
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    backdropFilter: 'blur(14px)',
    borderRadius: '18px',
    border: '1px solid rgba(255, 255, 255, 0.72)'
  },
  flowHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '10px'
  },
  resetText: {
    color: '#15803d',
    fontSize: '11px',
    fontWeight: 800,
    cursor: 'pointer',
    textDecoration: 'underline'
  },
  flowSteps: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '4px',
    overflowX: 'auto',
    paddingBottom: '6px'
  },
  flowStepBox: {
    padding: '6px 9px',
    backgroundColor: 'rgba(255, 255, 255, 0.36)',
    border: '1.5px solid',
    borderRadius: '999px',
    textAlign: 'center',
    minWidth: '44px'
  },
  flowStepText: {
    color: '#0f172a',
    fontSize: '10px',
    fontWeight: 800
  },
  arrow: {
    color: '#15803d',
    fontSize: '11px',
    fontWeight: 800
  },
  flowFooterStatus: {
    marginTop: '8px',
    padding: '7px 10px',
    backgroundColor: 'rgba(255, 255, 255, 0.34)',
    borderRadius: '12px',
    textAlign: 'center',
    color: '#0f172a',
    fontSize: '11px',
    fontWeight: 700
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
  }
};