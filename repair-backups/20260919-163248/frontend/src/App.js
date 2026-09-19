import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import { initializeAuth } from './firebase';
import { api } from './services/api';
import { downloadScript, scriptText } from './script';

const languages = ['English', 'Telugu', 'Hindi', 'Tamil', 'Kannada', 'Malayalam', 'Auto', 'Other'];
const defaults = { podcastName: '', topic: '', tone: 'Conversational', hosts: 1, includeGuest: false, guestName: '', language: 'English', otherLanguage: '' };
const draftKey = 'ai-podcast-draft-v1';

function readDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    return draft?.segments?.length && draft.settings && Array.isArray(draft.guestQuestions) ? draft : null;
  } catch { return null; }
}

function Field({ label, children }) { return <label className="field"><span>{label}</span>{children}</label>; }

export default function App() {
  const [form, setForm] = useState(defaults);
  const [episode, setEpisode] = useState(readDraft);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [config, setConfig] = useState(null);
  const [auth, setAuth] = useState(null);
  const [user, setUser] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [library, setLibrary] = useState(null);
  const [editing, setEditing] = useState(true);
  const currentUser = useRef(null);

  useEffect(() => {
    let unsubscribe;
    let active = true;
    api('/api/config').then(async result => {
      if (!active) return;
      setConfig(result);
      const instance = await initializeAuth(result.firebase);
      if (!active) return;
      setAuth(instance);
      if (instance) unsubscribe = onAuthStateChanged(instance, account => {
        currentUser.current = account?.uid || null;
        setUser(account);
        setLibrary(null);
      });
    }).catch(problem => { if (active) setError(problem.message); });
    return () => { active = false; if (unsubscribe) unsubscribe(); };
  }, []);

  useEffect(() => {
    try {
      if (episode) localStorage.setItem(draftKey, JSON.stringify(episode));
      else localStorage.removeItem(draftKey);
    } catch { setNotice('Browser storage is full or disabled. Download your script to keep a copy.'); }
  }, [episode]);

  async function perform(name, action) {
    setBusy(name); setError(''); setNotice('');
    try { await action(); } catch (problem) { setError(problem.message); } finally { setBusy(''); }
  }

  function updateForm(event) {
    const { name, value, checked, type } = event.target;
    setForm(previous => ({ ...previous, [name]: type === 'checkbox' ? checked : name === 'hosts' ? Number(value) : value }));
  }

  function updateSegment(index, key, value) {
    setEpisode(previous => ({ ...previous, segments: previous.segments.map((segment, position) => position === index ? { ...segment, [key]: value, ...(key !== 'deepDive' ? { deepDive: undefined } : {}) } : segment) }));
  }

  async function generate(event) {
    event.preventDefault();
    if (episode && !window.confirm('Replace the current draft? Download or save it first if you want to keep it.')) return;
    const settings = { ...form, language: form.language === 'Other' ? form.otherLanguage.trim() : form.language };
    await perform('Generating your outline', async () => {
      const result = await api('/api/podcasts/generate', { method: 'POST', body: { data: settings, language: settings.language } }, user);
      setEpisode({ ...result, settings }); setLibrary(null); setEditing(true);
      setNotice('Your outline is ready. Edit any field, then explore a segment with Deep Dive.');
    });
  }

  async function deepDive(index) {
    if (episode.segments[index].deepDive) { setNotice('This segment already has a Deep Dive. Edit its title or points to generate a new one.'); return; }
    await perform(`Exploring segment ${index + 1}`, async () => {
      const result = await api('/api/podcasts/expand', { method: 'POST', body: { data: episode.settings, segment: episode.segments[index] } }, user);
      updateSegment(index, 'deepDive', result);
    });
  }

  async function save() {
    if (!user) { setShowAuth(true); setNotice('Sign in to save across devices. Your draft remains in this browser.'); return; }
    await perform('Saving episode', async () => {
      const result = await api('/api/podcasts/save', { method: 'POST', body: { scriptData: episode } }, user);
      setEpisode(previous => ({ ...previous, id: result.id })); setNotice('Saved to your library.');
    });
  }

  async function loadLibrary() {
    if (!user) { setShowAuth(true); return; }
    const accountId = user.uid;
    await perform('Loading library', async () => {
      const result = await api('/api/podcasts/my-podcasts', {}, user);
      if (currentUser.current === accountId) setLibrary(result);
    });
  }

  async function authenticate(event) {
    event.preventDefault();
    await perform(register ? 'Creating account' : 'Signing in', async () => {
      await (register ? createUserWithEmailAndPassword(auth, email, password) : signInWithEmailAndPassword(auth, email, password));
      setShowAuth(false); setPassword(''); setNotice('You are signed in. Your library is ready.');
    });
  }

  return <>
    <header className="topbar"><a className="brand" href="/" aria-label="AI Podcast Studio home"><span className="brand-icon">◉</span><span>AI Podcast <strong>Studio</strong></span></a><nav><button disabled={!!busy} onClick={loadLibrary}>My library</button><button className="dark" disabled={!!busy} onClick={() => user ? perform('Signing out', async () => { await signOut(auth); setEpisode(null); setNotice('Signed out. The local draft has been cleared.'); }) : setShowAuth(true)}>{user ? 'Sign out' : 'Sign in'}</button></nav></header>
    <main>
      <section className="hero"><div><span className="eyebrow">YOUR NEXT GREAT CONVERSATION STARTS HERE</span><h1>Big ideas.<br /><em>Ready to record.</em></h1><p>Turn a topic into a thoughtful episode. Shape the story,<br className="desktop" /> find the right questions, and make it your own.</p></div><div className="hero-art" aria-hidden="true"><div className="wave">▂ ▅ ▃ █ ▆ ▂ ▅ █ ▃ ▆ ▂</div><span>FROM IDEA TO EPISODE</span><div className="art-bottom"><b>01 — YOUR VOICE</b><span>∞ possibilities</span></div></div></section>
      <div className="status-area" aria-live="polite">{error && <div role="alert" className="message error">{error}<button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}{notice && <div className="message">{notice}</div>}{busy && <div className="message progress"><span className="spinner" />{busy}…</div>}</div>
      {showAuth && <section className="auth panel" aria-labelledby="auth-title"><div className="section-title"><h2 id="auth-title">{register ? 'Create your account' : 'Welcome back'}</h2><button onClick={() => setShowAuth(false)}>Close</button></div>{auth ? <form onSubmit={authenticate}><Field label="Email"><input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required /></Field><Field label="Password"><input type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={6} value={password} onChange={event => setPassword(event.target.value)} required /></Field><div className="actions"><button className="primary" disabled={!!busy}>{register ? 'Create account' : 'Sign in'}</button><button type="button" onClick={() => setRegister(!register)}>{register ? 'I already have an account' : 'Create an account'}</button><button type="button" disabled={!!busy || !email} onClick={() => perform('Sending reset email', async () => { await sendPasswordResetEmail(auth, email); setNotice('If this account exists, check your email for reset instructions.'); })}>Reset password</button></div></form> : <p>Sign-in needs the Firebase web configuration. Follow the setup guide to add it; you can still edit and export a local draft.</p>}</section>}
      {library !== null && <section className="panel library"><div className="section-title"><h2>Your library</h2><button onClick={() => setLibrary(null)}>Close</button></div>{!library.length ? <p>No saved episodes yet. Create an outline and select Save to library.</p> : <div className="library-grid">{library.map(item => <button key={item.id} disabled={!!busy} onClick={() => { if (episode && !window.confirm('Replace the current draft with this saved episode?')) return; setEpisode(item); setForm({ ...defaults, ...item.settings, language: languages.includes(item.settings.language) ? item.settings.language : 'Other', otherLanguage: languages.includes(item.settings.language) ? '' : item.settings.language }); setLibrary(null); }}><strong>{item.episodeTitle}</strong><span>{item.settings.language} · {item.estimatedTotalDuration}</span></button>)}</div>}</section>}
      <div className="workspace"><aside className="panel brief"><div className="section-title"><h2>Episode brief</h2><span className="step">01</span></div><p className="muted">A little direction. A lot of possibility.</p><form onSubmit={generate}>
        <fieldset disabled={!!busy}>
          <Field label="Podcast name"><input name="podcastName" value={form.podcastName} onChange={updateForm} maxLength={120} placeholder="e.g. The Curious Mind" required /></Field>
          <Field label="What are we talking about?"><textarea name="topic" value={form.topic} onChange={updateForm} minLength={5} maxLength={2000} rows={4} placeholder="e.g. How AI is changing the way we learn" required /></Field>
          <div className="pair"><Field label="Tone"><select name="tone" value={form.tone} onChange={updateForm}>{['Conversational', 'Educational', 'Humorous', 'Professional', 'Inspirational', 'Investigative'].map(tone => <option key={tone}>{tone}</option>)}</select></Field><Field label="Hosts"><select name="hosts" value={form.hosts} onChange={updateForm}>{[1, 2, 3, 4].map(count => <option key={count} value={count}>{count} {count === 1 ? 'host' : 'hosts'}</option>)}</select></Field></div>
          <Field label="Episode language"><select name="language" value={form.language} onChange={updateForm}>{languages.map(language => <option key={language}>{language}</option>)}</select></Field>
          {form.language === 'Other' && <Field label="Language name"><input name="otherLanguage" value={form.otherLanguage} onChange={updateForm} maxLength={60} required placeholder="e.g. Bengali" /></Field>}
          <p className="hint">Applies to your entire script, including Deep Dives and questions. Auto follows your topic’s language.</p>
          <label className="check"><input type="checkbox" name="includeGuest" checked={form.includeGuest} onChange={updateForm} /> Invite a guest into the conversation</label>
          {form.includeGuest && <Field label="Guest name / expertise"><input name="guestName" value={form.guestName} onChange={updateForm} maxLength={200} placeholder="e.g. Dr. Rao, education researcher" required /></Field>}
          <button className="primary generate" type="submit">✦ Generate outline <span>→</span></button>
          <p className="hint centered">5–8 segments · Editable script · Your voice</p>
        </fieldset>
      </form>{config && !config.aiConfigured && <div className="configuration-note">AI generation needs a server-side Groq or LLM API key. Your existing .env file is not changed.</div>}</aside>
      <section className="editor" aria-label="Episode outline">
        {!episode ? <div className="empty panel"><span className="empty-icon">✦</span><span className="eyebrow">A BLANK PAGE, FULL OF POTENTIAL</span><h2>What’s your next story?</h2><p>Give your episode a topic and a tone.<br />We’ll help you find its shape.</p><div className="empty-steps"><span>01 &nbsp; Set the brief</span><span>02 &nbsp; Make it yours</span><span>03 &nbsp; Hit record</span></div></div> : <>
          <div className="outline-header"><div><span className="eyebrow">YOUR EPISODE OUTLINE</span><h2>{episode.episodeTitle}</h2><p className="muted">{episode.settings.language} · {episode.segments.length} segments · {episode.estimatedTotalDuration}</p></div><span className="pill">Browser draft</span></div>
          <div className="toolbar"><button disabled={!!busy} onClick={() => setEditing(!editing)}>{editing ? 'Preview' : 'Edit script'}</button><button disabled={!!busy} onClick={save}>Save to library</button><button onClick={() => downloadScript(episode, 'md')}>Markdown ↓</button><button onClick={() => downloadScript(episode, 'txt')}>TXT ↓</button><button onClick={() => window.print()}>Print / Save PDF</button></div>
          <fieldset disabled={!!busy}>
            {editing && <div className="panel episode-meta"><Field label="Episode title"><input value={episode.episodeTitle} maxLength={300} onChange={event => setEpisode({ ...episode, episodeTitle: event.target.value })} /></Field><Field label="Estimated total duration"><input value={episode.estimatedTotalDuration} maxLength={80} onChange={event => setEpisode({ ...episode, estimatedTotalDuration: event.target.value })} /></Field></div>}
            {episode.segments.map((segment, index) => <details open key={index} className="panel segment"><summary><span className="segment-number">{String(index + 1).padStart(2, '0')}</span><span>{segment.title}</span><span className="duration">{segment.duration}</span></summary><div className="segment-body">{editing ? <><div className="segment-fields"><Field label="Segment title"><input value={segment.title} maxLength={300} onChange={event => updateSegment(index, 'title', event.target.value)} /></Field><Field label="Duration"><input value={segment.duration} maxLength={80} onChange={event => updateSegment(index, 'duration', event.target.value)} /></Field></div><Field label="Talking points (one per line)"><textarea rows={4} value={segment.talkingPoints.join('\n')} onChange={event => updateSegment(index, 'talkingPoints', event.target.value.split('\n'))} /></Field><Field label="Transition to the next segment"><textarea rows={2} value={segment.transition} onChange={event => updateSegment(index, 'transition', event.target.value)} /></Field></> : <><ul>{segment.talkingPoints.map((point, position) => <li key={position}>{point}</li>)}</ul><p className="transition"><strong>Transition</strong>{segment.transition}</p></>}
              <button className="deep-button" type="button" onClick={() => deepDive(index)}>✦ {segment.deepDive ? 'Deep Dive saved' : 'Deep Dive'}</button>
              {segment.deepDive && <div className="deep-dive"><h3>Deep Dive</h3><p className="hint">AI-generated research notes. Verify factual claims before recording.</p>{editing ? <>{[['researchNotes', 'Research notes'], ['additionalPoints', 'Additional points'], ['followUpQuestions', 'Follow-up questions']].map(([key, label]) => <Field key={key} label={`${label} (one per line)`}><textarea rows={3} value={segment.deepDive[key].join('\n')} onChange={event => updateSegment(index, 'deepDive', { ...segment.deepDive, [key]: event.target.value.split('\n') })} /></Field>)}</> : <>{segment.deepDive.researchNotes.map((paragraph, position) => <p key={position}>{paragraph}</p>)}<h4>Additional points</h4><ul>{segment.deepDive.additionalPoints.map((point, position) => <li key={position}>{point}</li>)}</ul><h4>Follow-up questions</h4><ul>{segment.deepDive.followUpQuestions.map((question, position) => <li key={position}>{question}</li>)}</ul></>}</div>}
            </div></details>)}
            {episode.settings.includeGuest && <section className="panel questions"><div className="section-title"><h2>Guest questions</h2><button type="button" onClick={() => perform('Generating guest questions', async () => { const result = await api('/api/podcasts/questions', { method: 'POST', body: { data: episode.settings } }, user); setEpisode(previous => ({ ...previous, guestQuestions: result.guestQuestions })); })}>Regenerate</button></div>{episode.guestQuestions.map((question, index) => editing ? <div className="question" key={index}><input aria-label={`Guest question ${index + 1}`} value={question} onChange={event => setEpisode({ ...episode, guestQuestions: episode.guestQuestions.map((old, position) => position === index ? event.target.value : old) })} /><button aria-label={`Delete question ${index + 1}`} onClick={() => setEpisode({ ...episode, guestQuestions: episode.guestQuestions.filter((_, position) => position !== index) })}>×</button></div> : <p key={index}>{index + 1}. {question}</p>)}{editing && <button type="button" onClick={() => setEpisode({ ...episode, guestQuestions: [...episode.guestQuestions, ''] })}>+ Add question</button>}</section>}
          </fieldset>
        </>}
      </section></div>
      <footer><span>AI Podcast Studio</span><span>Made for thoughtful conversations.</span></footer>
    </main>
    {episode && <article className="print-script"><pre>{scriptText(episode, false)}</pre></article>}
  </>;
}
