import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import JoinApplication from './JoinApplication.jsx';
import '../authFlipStyles.css';
import { postJson } from '../../../services/api.js';

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
let googleScriptPromise;

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label="Google">
      <path fill="#4285F4" d="M43.6 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11a9.4 9.4 0 0 1-4.1 6.2v5.2h6.7c3.9-3.6 6-8.9 6-15.4Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.2c-1.8 1.2-4 2-6.8 2-5.2 0-9.6-3.5-11.2-8.2H5.9v5.4A20 20 0 0 0 24 44Z" />
      <path fill="#FBBC05" d="M12.8 27.7a12 12 0 0 1 0-7.4v-5.4H5.9a20 20 0 0 0 0 18.2l6.9-5.4Z" />
      <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.9-5.9A19.7 19.7 0 0 0 24 4 20 20 0 0 0 5.9 14.9l6.9 5.4c1.6-4.7 6-8.2 11.2-8.2Z" />
    </svg>
  );
}

function OtpInput({ digits, onChange, style }) {
  const inputRefs = React.useRef([]);

  const updateDigits = (index, enteredDigits) => {
    const nextDigits = [...digits];
    enteredDigits.slice(0, 6 - index).forEach((digit, offset) => {
      nextDigits[index + offset] = digit;
    });
    onChange(nextDigits);
    inputRefs.current[Math.min(index + enteredDigits.length, 5)]?.focus();
  };

  return (
    <div className="auth-otp item" style={style} role="group" aria-label="Enter one-time password">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => { inputRefs.current[index] = element; }}
          className="auth-otp-input"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={index === 0 ? 6 : 1}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`OTP digit ${index + 1} of 6`}
          value={digit}
          required
          onChange={(event) => {
            const enteredDigits = event.target.value.replace(/\D/g, '');
            if (enteredDigits.length > 1) {
              updateDigits(index, enteredDigits);
              return;
            }
            const nextDigits = [...digits];
            nextDigits[index] = enteredDigits;
            onChange(nextDigits);
            if (enteredDigits && index < 5) inputRefs.current[index + 1]?.focus();
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft' && index > 0) inputRefs.current[index - 1]?.focus();
            if (event.key === 'ArrowRight' && index < 5) inputRefs.current[index + 1]?.focus();
            if (event.key === 'Backspace' && !digit && index > 0) inputRefs.current[index - 1]?.focus();
          }}
          onPaste={(event) => {
            const pastedDigits = event.clipboardData.getData('text').replace(/\D/g, '');
            if (!pastedDigits) return;
            event.preventDefault();
            updateDigits(index, pastedDigits);
          }}
        />
      ))}
    </div>
  );
}

function AuthModal() {
  const navigate = useNavigate();
  const googleLoginButton = React.useRef(null);
  const googleSignupButton = React.useRef(null);
  const googleSignInInProgress = React.useRef(false);
  const [mode, setMode] = useState('');
  const [notice, setNotice] = useState('');
  const [step, setStep] = useState('identifier');
  const [loginMethod, setLoginMethod] = useState('otp');
  const [otpPurpose, setOtpPurpose] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [otp, setOtp] = useState(() => Array(6).fill(''));
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== 'login' && mode !== 'signup') return undefined;
    if (!googleClientId) {
      setError('Google sign-in is not configured. Add VITE_GOOGLE_CLIENT_ID to the frontend and GOOGLE_CLIENT_ID to the backend.');
      return undefined;
    }

    let active = true;
    const loadGoogleIdentityServices = () => {
      if (window.google?.accounts?.id) return Promise.resolve(window.google);
      if (!googleScriptPromise) {
        googleScriptPromise = new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://accounts.google.com/gsi/client';
          script.async = true;
          script.defer = true;
          script.onload = () => {
            if (window.google?.accounts?.id) resolve(window.google);
            else {
              googleScriptPromise = null;
              reject(new Error('Google sign-in could not be initialized.'));
            }
          };
          script.onerror = () => {
            googleScriptPromise = null;
            reject(new Error('Google sign-in could not be loaded.'));
          };
          document.head.appendChild(script);
        });
      }
      return googleScriptPromise;
    };

    const completeGoogleSignIn = (credential) => {
      if (googleSignInInProgress.current) return;
      if (!credential) {
        setError('Google did not return a sign-in credential. Please try again.');
        return;
      }
      googleSignInInProgress.current = true;
      setBusy(true);
      setError('');
      postJson('/api/auth/google', { credential })
        .then((result) => {
          localStorage.setItem('scs_session_token', result.token);
          localStorage.setItem('scs_user', JSON.stringify(result.user));
          window.dispatchEvent(new CustomEvent('scs-auth-state', { detail: result.user }));
          const shouldRedirectToCheckout = localStorage.getItem('scs_checkout_redirect') === '1';
          localStorage.removeItem('scs_checkout_redirect');
          if (shouldRedirectToCheckout) {
            navigate('/checkout');
            return;
          }
          close();
          setNotice('');
        })
        .catch((requestError) => setError(requestError.message))
        .finally(() => {
          googleSignInInProgress.current = false;
          setBusy(false);
        });
    };

    loadGoogleIdentityServices()
      .then((google) => {
        if (!active) return;
        google.accounts.id.initialize({
          client_id: googleClientId,
          callback: (response) => completeGoogleSignIn(response.credential),
          auto_select: false,
        });
        [
          [googleLoginButton.current, 'signin_with'],
          [googleSignupButton.current, 'signup_with'],
        ].forEach(([container, text]) => {
          if (!container) return;
          container.replaceChildren();
          google.accounts.id.renderButton(container, {
            theme: 'outline',
            size: 'large',
            shape: 'rectangular',
            text,
            width: Math.min(400, Math.max(200, Math.floor(container.getBoundingClientRect().width))),
          });
        });
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      });

    return () => {
      active = false;
      googleLoginButton.current?.replaceChildren();
      googleSignupButton.current?.replaceChildren();
    };
  }, [mode]);

  useEffect(() => {
    const open = (event) => {
      setMode(event.detail === 'join' ? 'join' : event.detail);
      setStep('identifier');
      setLoginMethod('otp');
      setOtpPurpose(event.detail === 'signup' ? 'signup' : 'login');
      setError('');
      setOtp(Array(6).fill(''));
      setPassword('');
    };
    window.addEventListener('scs-auth', open);
    if (new URLSearchParams(window.location.search).get('join') === '1') setMode('join');
    return () => window.removeEventListener('scs-auth', open);
  }, []);

  const close = () => {
    localStorage.removeItem('scs_checkout_redirect');
    setMode('');
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setStep('identifier');
    setLoginMethod('otp');
    setOtpPurpose(nextMode);
    setOtp(Array(6).fill(''));
    setPassword('');
    setError('');
  };

  const requestCode = () => {
    setBusy(true);
    setError('');
    postJson('/api/auth/request-otp', { identifier, name, purpose: mode })
      .then((result) => {
        setStep('otp');
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setBusy(false));
  };
  const submit = (event) => {
    event.preventDefault();
    requestCode();
  };
  const loginWithPassword = (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    postJson('/api/auth/password-login', { identifier, password })
      .then((result) => {
        if (result.requiresOtp) {
          setIdentifier(result.identifier);
          setOtpPurpose('two-factor-login');
          setStep('otp');
          return;
        }
        localStorage.setItem('scs_session_token', result.token);
        localStorage.setItem('scs_user', JSON.stringify(result.user));
        window.dispatchEvent(new CustomEvent('scs-auth-state', { detail: result.user }));
        const shouldRedirectToCheckout = localStorage.getItem('scs_checkout_redirect') === '1';
        localStorage.removeItem('scs_checkout_redirect');
        if (shouldRedirectToCheckout) {
          navigate('/checkout');
          return;
        }
        close();
        setNotice('');
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setBusy(false));
  };
  const verify = (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    postJson('/api/auth/verify-otp', { identifier, name, otp: otp.join(''), purpose: otpPurpose || mode })
      .then((result) => {
        localStorage.setItem('scs_session_token', result.token);
        localStorage.setItem('scs_user', JSON.stringify(result.user));
        window.dispatchEvent(new CustomEvent('scs-auth-state', { detail: result.user }));
        const shouldRedirectToCheckout = localStorage.getItem('scs_checkout_redirect') === '1';
        localStorage.removeItem('scs_checkout_redirect');
        if (shouldRedirectToCheckout) {
          navigate('/checkout');
          return;
        }
        close();
        setNotice('');
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setBusy(false));
  };
  if (mode === 'join') return <JoinApplication onClose={close} onComplete={(message) => { close(); setNotice(message); }} />;
  if (mode !== 'login' && mode !== 'signup') return notice ? <div className="marketing-toast">{notice}</div> : null;

  return (
    <>
      <div className="auth-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
        <section className={`auth-flip${mode === 'signup' ? ' is-register' : ''}`} role="dialog" aria-modal="true" aria-labelledby={`auth-title-${mode}`}>
          <button className="auth-close" aria-label="Close dialog" onClick={close}><X size={17} /></button>
          <div className="auth-flip-shape" aria-hidden="true" />
          <form className="auth-flip-panel is-form is-login-form" aria-hidden={mode !== 'login'} onSubmit={step === 'otp' ? verify : loginMethod === 'password' ? loginWithPassword : submit}>
            <h2 id="auth-title-login" className="auth-flip-title auth-login-title item" style={{ '--i': 0 }}>Log in to continue your learning journey</h2>
            {step === 'otp' ? <OtpInput digits={otp} onChange={setOtp} style={{ '--i': 1 }} /> : <div className="auth-login-field item" style={{ '--i': 1 }}><input className="auth-login-identifier" id="auth-login-identifier" value={identifier} onChange={(event) => setIdentifier(event.target.value)} name="identifier" type="text" autoComplete="username" placeholder=" " aria-label="Email or Phone Number" required /><label className="auth-login-label" htmlFor="auth-login-identifier">Email or Phone Number</label></div>}
            {step !== 'otp' && loginMethod === 'password' && <div className="auth-login-field item" style={{ '--i': 2 }}><input className="auth-login-identifier" id="auth-login-password" value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="current-password" placeholder=" " aria-label="Password" required /><label className="auth-login-label" htmlFor="auth-login-password">Password</label></div>}
            <button className="auth-flip-submit auth-login-continue item" style={{ '--i': 2 }} type="submit" disabled={busy}>{busy ? 'Please wait...' : step === 'otp' ? 'Verify OTP' : loginMethod === 'password' ? 'Log in' : 'Send OTP'}</button>
            {step !== 'otp' && <p className="auth-flip-switch item" style={{ '--i': 3 }}>Use <button type="button" onClick={() => setLoginMethod((method) => method === 'otp' ? 'password' : 'otp')}>{loginMethod === 'otp' ? 'password' : 'OTP'} instead</button></p>}
            {error && <p className="auth-error item" role="alert">{error}</p>}
            <p className="auth-login-divider item" style={{ '--i': 3 }}>Other log in options</p>
            {googleClientId
              ? <div ref={googleLoginButton} className="auth-google-button item" style={{ '--i': 4 }} />
              : <button className="auth-login-google item" style={{ '--i': 4 }} type="button" disabled><GoogleMark /><span>Sign in with Google</span></button>}
            <p className="auth-flip-switch item" style={{ '--i': 5 }}>Don’t have an account? <button type="button" onClick={() => switchMode('signup')}>Sign Up</button></p>
          </form>
          <div className="auth-flip-panel is-info is-login-info" aria-hidden={mode !== 'login'}><img className="auth-flip-illustration item" src="/videos/Login.svg" alt="" /><h2 className="auth-flip-hello item" style={{ '--i': 1 }}>Welcome back</h2><p className="auth-flip-copy item" style={{ '--i': 2 }}>Continue your learning journey with expert-led BIM and computational design training.</p></div>
          <form className="auth-flip-panel is-form is-register-form" aria-hidden={mode !== 'signup'} onSubmit={step === 'otp' ? verify : submit}>
            <h2 id="auth-title-signup" className="auth-flip-title auth-register-title item" style={{ '--i': 0 }}>Sign up with email</h2>
            {step !== 'otp' && <div className="auth-register-field item" style={{ '--i': 1 }}><input className="auth-register-input" id="auth-name" name="name" value={name} onChange={(event) => setName(event.target.value)} type="text" autoComplete="name" placeholder=" " aria-label="Full name" required /><label className="auth-register-label" htmlFor="auth-name">Full name</label></div>}
            {step === 'otp' ? <OtpInput digits={otp} onChange={setOtp} style={{ '--i': 2 }} /> : <div className="auth-register-field item" style={{ '--i': 2 }}><input className="auth-register-input" id="auth-identifier" name="identifier" value={identifier} onChange={(event) => setIdentifier(event.target.value)} type="text" autoComplete="email" placeholder=" " aria-label="Email or Phone Number" required /><label className="auth-register-label" htmlFor="auth-identifier">Email or Phone Number</label></div>}
            <button className="auth-flip-submit auth-register-continue item" style={{ '--i': 3 }} type="submit" disabled={busy}>{busy ? 'Please wait...' : step === 'otp' ? 'Verify OTP' : 'Send OTP'}</button>
            {error && <p className="auth-error item" role="alert">{error}</p>}
            <p className="auth-login-divider item" style={{ '--i': 4 }}>Other sign up options</p>
            {googleClientId
              ? <div ref={googleSignupButton} className="auth-google-button item" style={{ '--i': 5 }} />
              : <button className="auth-login-google item" style={{ '--i': 5 }} type="button" disabled><GoogleMark /><span>Sign up with Google</span></button>}
            <p className="auth-flip-switch item" style={{ '--i': 6 }}>Already have an account? <button type="button" onClick={() => switchMode('login')}>Login</button></p>
            <p className="auth-register-legal item" style={{ '--i': 7 }}>By signing up, you agree to our <Link to="/terms-and-conditions">Terms of Use</Link> and <Link to="/privacy-policy">Privacy Policy</Link>.</p>
          </form>
          <div className="auth-flip-panel is-info is-register-info" aria-hidden={mode !== 'signup'}><img className="auth-flip-illustration item" src="/videos/Login.svg" alt="" /><h2 className="auth-flip-hello item" style={{ '--i': 1 }}>Build your future</h2><p className="auth-flip-copy item" style={{ '--i': 2 }}>Create an account to explore practical, industry-focused learning programs.</p></div>
        </section>
      </div>
      {notice && <div className="marketing-toast">{notice}</div>}
    </>
  );
}

export default AuthModal;