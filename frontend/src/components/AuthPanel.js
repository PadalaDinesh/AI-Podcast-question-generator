import React, { useState } from 'react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, GoogleAuthProvider, signInWithPopup, updateProfile } from 'firebase/auth';

export function authMessage(error) {
  const messages = {
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/wrong-password': 'The email or password is incorrect.',
    'auth/user-not-found': 'The email or password is incorrect.',
    'auth/email-already-in-use': 'An account with this email already exists. Sign in or reset your password.',
    'auth/weak-password': 'Choose a password with at least 6 characters.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/operation-not-allowed': 'Enable this sign-in provider in Firebase Authentication → Sign-in method.',
    'auth/unauthorized-domain': 'Add this website domain to Firebase Authentication → Settings → Authorized domains.',
    'auth/invalid-api-key': 'The Firebase web API key is invalid. Check the web app configuration.',
    'auth/configuration-not-found': 'Firebase Authentication is not configured for this API key’s project. Open Firebase Console → Authentication → Get started, enable Email/Password, and confirm the web API key belongs to the same project.',
    'auth/network-request-failed': 'Cannot reach Firebase. Check your internet connection and try again.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
    'auth/popup-closed-by-user': 'Google sign-in was closed. Try again when ready.',
    'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups for this site.',
  };
  return messages[error.code] || 'Sign-in could not be completed. Check your Firebase configuration and try again.';
}

export default function AuthPanel({ auth, onClose, onRetry }) {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [name, setName] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function execute(action) {
    setBusy(true); setError(''); setMessage('');
    try { await action(); } catch (problem) { setError(authMessage(problem)); } finally { setBusy(false); }
  }
  function submit(event) {
    event.preventDefault();
    if (mode === 'register' && password !== confirmation) { setError('The passwords do not match.'); return; }
    execute(async () => {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setMessage('If an account exists for this email, a reset link has been sent. Check your inbox and spam folder.');
      } else if (mode === 'register') {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(credential.user, { displayName: name.trim() });
        onClose();
      } else { await signInWithEmailAndPassword(auth, email.trim(), password); onClose(); }
    });
  }
  return <section className="auth panel" aria-labelledby="auth-title"><div className="section-title"><h2 id="auth-title">{mode === 'register' ? 'Create your studio account' : mode === 'reset' ? 'Reset your password' : 'Welcome back'}</h2><button disabled={busy} onClick={onClose}>Close</button></div><p className="muted">Keep your episodes and research together, across devices.</p>
    {!auth ? <div role="status"><p>Firebase sign-in configuration is unavailable.</p><p className="hint">Start the backend and check the Firebase web settings in the single project-root .env. Enable Email/Password in Firebase Authentication. Reload after correcting configuration.</p></div> : <><form onSubmit={submit}><fieldset disabled={busy}>{mode === 'register' && <label className="field">Your name<input value={name} onChange={event => setName(event.target.value)} autoComplete="name" maxLength={100} required /></label>}<label className="field">Email<input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required /></label>{mode !== 'reset' && <><label className="field">Password<input type={visible ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={6} required /></label><label className="check"><input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} />Show password</label></>}{mode === 'register' && <label className="field">Confirm password<input type={visible ? 'text' : 'password'} value={confirmation} onChange={event => setConfirmation(event.target.value)} autoComplete="new-password" minLength={6} required /></label>}<button className="primary" type="submit">{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}</button></fieldset></form><div className="actions auth-actions"><button disabled={busy} onClick={() => { setMode(mode === 'register' ? 'signin' : 'register'); setError(''); setMessage(''); }}>{mode === 'register' ? 'Back to sign in' : 'Create an account'}</button><button disabled={busy} onClick={() => { setMode(mode === 'reset' ? 'signin' : 'reset'); setError(''); setMessage(''); }}>{mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}</button><button disabled={busy} onClick={() => execute(async () => { await signInWithPopup(auth, new GoogleAuthProvider()); onClose(); })}>Continue with Google</button></div></>}
    {!auth && <button onClick={onRetry}>Retry configuration</button>}
    {error && <p role="alert" className="message error">{error}</p>}{message && <p role="status" className="message">{message}</p>}
  </section>;
}
