import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, LockKeyhole, Mail, UserRound, X } from 'lucide-react';
import JoinApplication from './JoinApplication.jsx';
import '../authFlipStyles.css';
import { postJson } from '../../../services/api.js';

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
let googleScriptPromise;

const isMobileView = () => window.matchMedia('(max-width: 720px)').matches;
const RESEND_SECONDS = 30;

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

function Envelope() {
  return (
    <svg className="auth-mobile-envelope" viewBox="0 0 96 66" aria-hidden="true">
      <rect width="96" height="66" rx="8" fill="#a52a32" />
      <path d="M2 64 40 32q8-6 16 0l38 32" fill="#7a1f2b" />
      <path d="M2 3 41 36q7 5 14 0L94 3" fill="#D34B2F" />
      <circle cx="48" cy="37" r="11" fill="#fff" />
      <path d="M40 41q8-10 16-8a9 9 0 0 1-16 8Z" fill="#E97832" />
    </svg>
  );
}

function OtpInput({ digits, onChange, style, rolling = false }) {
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
      {digits.map((digit, index) => {
        const field = (
            <input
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
        );
        return rolling ? (
          <span className="auth-otp-cell" key={index}>
            {field}
            {digit && <span className="auth-otp-digit" key={digit} aria-hidden="true">{digit}</span>}
          </span>
        ) : React.cloneElement(field, { key: index });
      })}
    </div>
  );
}

function AuthModal() {
  const googleLoginButton = React.useRef(null);
  const googleSignupButton = React.useRef(null);
  const googleMobileButton = React.useRef(null);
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
  const [checkingOtp, setCheckingOtp] = useState(false);
  const [verified, setVerified] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [resendIn, setResendIn] = useState(RESEND_SECONDS);
  const pendingFinish = React.useRef(null);
  const mobileOtpForm = React.useRef(null);
  const modeRef = React.useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    if (step !== 'otp') return undefined;
    setResendIn(RESEND_SECONDS);
    const timer = setInterval(() => setResendIn((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearInterval(timer);
  }, [step]);

  useEffect(() => {
    if (step === 'otp' && !busy && !verified && isMobileView() && otp.every(Boolean)) {
      mobileOtpForm.current?.requestSubmit();
    }
  }, [otp]);

  useEffect(() => {
    if ((mode !== 'login' && mode !== 'signup') || step === 'otp') return undefined;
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
            window.location.assign('/checkout');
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
          [googleMobileButton.current, mode === 'signup' ? 'signup_with' : 'signin_with'],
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
      googleMobileButton.current?.replaceChildren();
    };
  }, [mode, step]);

  useEffect(() => {
    const open = (event) => {
      const nextMode = event.detail === 'join' ? 'join' : event.detail;
      setMode(nextMode);
      setStep('identifier');
      setLoginMethod('otp');
      setOtpPurpose(event.detail === 'signup' ? 'signup' : 'login');
      setError('');
      setOtp(Array(6).fill(''));
      setPassword('');
      setCheckingOtp(false);
      setVerified(false);
    };
    window.addEventListener('scs-auth', open);
    if (new URLSearchParams(window.location.search).get('join') === '1') setMode('join');
    return () => window.removeEventListener('scs-auth', open);
  }, []);

  const close = () => {
    if (pendingFinish.current) {
      const finish = pendingFinish.current;
      pendingFinish.current = null;
      finish();
      return;
    }
    setVerified(false);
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
    setCheckingOtp(false);
    setVerified(false);
  };

  const requestCode = () => {
    setBusy(true);
    setError('');
    postJson('/api/auth/request-otp', { identifier, name, purpose: mode })
      .then((result) => {
        setStep('otp');
        setOtp(Array(6).fill(''));
        setResendIn(RESEND_SECONDS);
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
          window.location.assign('/checkout');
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
    setCheckingOtp(true);
    setError('');
    const mobile = isMobileView();
    // Mobile par animation dikhne ke liye kam se kam 1.6s
    const minimumWait = new Promise((resolve) => setTimeout(resolve, mobile ? 1600 : 0));
    Promise.allSettled([
      postJson('/api/auth/verify-otp', { identifier, name, otp: otp.join(''), purpose: otpPurpose || mode }),
      minimumWait,
    ]).then(([response]) => {
      setBusy(false);
      setCheckingOtp(false);
      if (response.status === 'rejected') {
        setError(response.reason.message);
        if (mobile) setOtp(Array(6).fill(''));
        return;
      }
      const result = response.value;
      localStorage.setItem('scs_session_token', result.token);
      localStorage.setItem('scs_user', JSON.stringify(result.user));
      const finish = () => {
        window.dispatchEvent(new CustomEvent('scs-auth-state', { detail: result.user }));
        const shouldRedirectToCheckout = localStorage.getItem('scs_checkout_redirect') === '1';
        localStorage.removeItem('scs_checkout_redirect');
        if (shouldRedirectToCheckout) {
          window.location.assign('/checkout');
          return;
        }
        close();
        setNotice('');
      };
      if (mobile && modeRef.current) {
        pendingFinish.current = finish;
        setVerified(true);
        return;
      }
      finish();
    });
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
            <p className="auth-register-legal item" style={{ '--i': 7 }}>By signing up, you agree to our <a href="/terms-and-conditions">Terms of Use</a> and <a href="/privacy-policy">Privacy Policy</a>.</p>
          </form>
          <div className="auth-flip-panel is-info is-register-info" aria-hidden={mode !== 'signup'}><img className="auth-flip-illustration item" src="/videos/Login.svg" alt="" /><h2 className="auth-flip-hello item" style={{ '--i': 1 }}>Build your future</h2><p className="auth-flip-copy item" style={{ '--i': 2 }}>Create an account to explore practical, industry-focused learning programs.</p></div>
        </section>
        <section className={`auth-mobile${mode === 'signup' ? ' is-register' : ''}${step === 'otp' ? ' is-otp' : ''}`} role="dialog" aria-modal="true" aria-labelledby="auth-mobile-title">
          {step === 'otp' ? (
            <form className="auth-mobile-otp" ref={mobileOtpForm} onSubmit={verify}>
              {!checkingOtp && !verified && (
                <button className="auth-mobile-back" type="button" onClick={() => { setStep('identifier'); setOtp(Array(6).fill('')); setError(''); }} aria-label="Back to sign in form">
                  <ArrowLeft size={18} /> Back
                </button>
              )}
              <button className="auth-close auth-mobile-close" aria-label="Close dialog" onClick={close} type="button"><X size={18} /></button>
              <Envelope />
              <h2 id="auth-mobile-title" aria-live="polite">
                {verified ? 'You’re verified' : checkingOtp ? 'Checking your code' : error ? 'Let’s try again' : identifier.includes('@') ? 'Check your email' : 'Check your phone'}
              </h2>
              {verified && <p>{identifier.includes('@') ? 'Your email is confirmed.' : 'Your number is confirmed.'}</p>}
              {!verified && !checkingOtp && (error
                ? <p className="auth-error" role="alert">{error}</p>
                : <p>Enter the code sent to<br /><strong>{identifier}</strong></p>)}
              {checkingOtp || verified ? (
                <div className={`auth-mobile-loader${verified ? ' is-done' : ''}`} aria-hidden="true">
                  <div className="auth-mobile-petals">
                    {otp.map((_, index) => <span key={index} style={{ '--n': index }} />)}
                  </div>
                  {verified && <span className="auth-mobile-badge"><Check size={46} strokeWidth={3} /></span>}
                </div>
              ) : (
                <>
                  <div className={`auth-mobile-code${error ? ' is-error' : ''}`}>
                    <OtpInput digits={otp} onChange={(digits) => { setOtp(digits); setError(''); }} rolling />
                  </div>
                  {otpPurpose !== 'two-factor-login' && (
                    resendIn > 0
                      ? <p className="auth-mobile-resend">Resend code in {resendIn}s</p>
                      : <button className="auth-mobile-method auth-mobile-resend" type="button" disabled={busy} onClick={requestCode}>Resend code</button>
                  )}
                </>
              )}
              {verified && <button className="auth-mobile-submit auth-mobile-done" type="button" onClick={close}>Continue</button>}
            </form>
          ) : (
            <>
              <header className="auth-mobile-hero">
                <button className="auth-close auth-mobile-close" aria-label="Close dialog" onClick={close} type="button"><X size={18} /></button>
                <a className="auth-mobile-brand" href="/" aria-label="SCS Academy home" onClick={close}>
                  <img src="/images/logo.png" alt="SCS Academy" />
                </a>
                <svg className="auth-mobile-waves" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
                  <path fill="#A52A32" d="M0 60C70 12 130 92 215 54S330 -38 400 -24V300H0Z" />
                  <path fill="#D34B2F" d="M0 92C80 42 140 117 225 82S335 4 400 18V300H0Z" />
                  <path fill="#E97832" d="M0 118C85 74 150 140 235 110S340 50 400 60V300H0Z" />
                  <path fill="#681923" d="M0 138C90 100 160 164 250 138S350 98 400 104V300H0Z" />
                  <path fill="#fff" d="M0 276C80 246 150 300 245 284S345 248 400 256V300H0Z" />
                </svg>
                <div className="auth-mobile-welcome">
                  <h2 id="auth-mobile-title">{mode === 'signup' ? 'Create Account' : 'Welcome Back'}</h2>
                  <p>{mode === 'signup' ? 'Start your learning journey.' : 'Pick up right where you left off.'}</p>
                </div>
              </header>
              <div className="auth-mobile-body">
                {mode === 'signup' ? (
                  <form key="signup" className="auth-mobile-form" onSubmit={step === 'otp' ? verify : submit}>
                    <label className="auth-mobile-field">
                      <UserRound size={18} aria-hidden="true" />
                                            <input id="auth-mobile-name" name="name" value={name} onChange={(event) => setName(event.target.value)} type="text" autoComplete="name" placeholder=" " required />
                      <span className="auth-mobile-float">Full name</span>
                    </label>
                    <label className="auth-mobile-field">
                      <Mail size={18} aria-hidden="true" />
                                            <input id="auth-mobile-signup-identifier" name="identifier" value={identifier} onChange={(event) => setIdentifier(event.target.value)} type="text" autoComplete="email" placeholder=" " required />
                      <span className="auth-mobile-float">Email or phone number</span>
                    </label>
                    {error && <p className="auth-error" role="alert">{error}</p>}
                    <button className="auth-mobile-submit" type="submit" disabled={busy}>{busy ? 'Sending code…' : 'Send OTP'}</button>
                    <div className="auth-mobile-divider"><span>Other sign up options</span></div>
                    {googleClientId
                      ? <div ref={googleMobileButton} className="auth-google-button auth-mobile-google" />
                      : <button className="auth-login-google auth-mobile-google" type="button" disabled><GoogleMark /><span>Sign up with Google</span></button>}
                    <p className="auth-mobile-switch">Already have an account? <button type="button" onClick={() => switchMode('login')}>Login</button></p>
                    <p className="auth-register-legal">By signing up, you agree to our <a href="/terms-and-conditions">Terms of Use</a> and <a href="/privacy-policy">Privacy Policy</a>.</p>
                  </form>
                ) : (
                  <form key="login" className="auth-mobile-form" onSubmit={step === 'otp' ? verify : loginMethod === 'password' ? loginWithPassword : submit}>
                    <label className="auth-mobile-field">
                      <Mail size={18} aria-hidden="true" />
                                            <input id="auth-mobile-login-identifier" name="identifier" value={identifier} onChange={(event) => setIdentifier(event.target.value)} type="text" autoComplete="username" placeholder=" " required />
                      <span className="auth-mobile-float">Email or phone number</span>
                    </label>
                    {loginMethod === 'password' && (
                      <label className="auth-mobile-field">
                        <LockKeyhole size={18} aria-hidden="true" />
                                                <input id="auth-mobile-password" value={password} onChange={(event) => setPassword(event.target.value)} type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder=" " required />
                      <span className="auth-mobile-float">Password</span>
                        <button className="auth-mobile-eye" type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                          {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                        </button>
                      </label>
                    )}
                    {error && <p className="auth-error" role="alert">{error}</p>}
                    <button className="auth-mobile-submit" type="submit" disabled={busy}>{busy ? (loginMethod === 'password' ? 'Logging in…' : 'Sending code…') : loginMethod === 'password' ? 'Log in' : 'Send OTP'}</button>
                    <button className="auth-mobile-method" type="button" onClick={() => { setLoginMethod((method) => method === 'otp' ? 'password' : 'otp'); setPassword(''); setError(''); }}>
                      Use {loginMethod === 'otp' ? 'password' : 'OTP'} instead
                    </button>
                    <div className="auth-mobile-divider"><span>Other log in options</span></div>
                    {googleClientId
                      ? <div ref={googleMobileButton} className="auth-google-button auth-mobile-google" />
                      : <button className="auth-login-google auth-mobile-google" type="button" disabled><GoogleMark /><span>Sign in with Google</span></button>}
                    <p className="auth-mobile-switch">Don’t have an account? <button type="button" onClick={() => switchMode('signup')}>Sign Up</button></p>
                  </form>
                )}
              </div>
            </>
          )}
        </section>
      </div>
      {notice && <div className="marketing-toast">{notice}</div>}
    </>
  );
}

export default AuthModal;