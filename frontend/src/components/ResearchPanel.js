import React, { useState } from 'react';
import { api } from '../services/api';

export default function ResearchPanel({ episode, onChange, user, disabled, onBusy }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  async function research(event) {
    event.preventDefault(); setBusy(true); onBusy(true); setError('');
    try {
      const result = await api('/api/podcasts/research', { method: 'POST', body: { data: episode.settings, query: query.trim() || episode.settings.topic } }, user);
      onChange(result);
    } catch (problem) { setError(problem.message); } finally { setBusy(false); onBusy(false); }
  }
  const result = episode.research;
  return <aside className="panel research-panel" aria-label="Episode research"><span className="eyebrow">BUILD THE STORY ON SOURCES</span><h2>Research desk</h2><p className="muted">Find Wikipedia background sources, then turn them into a brief in your episode’s language. This is a starting point, not a fact-check.</p><form onSubmit={research}><label className="field">Research topic<input value={query} onChange={event => setQuery(event.target.value)} placeholder={episode.settings.topic} maxLength={300} disabled={busy || disabled} /></label><button className="primary" disabled={busy || disabled}>{busy ? 'Finding sources and preparing brief…' : result ? 'Research again' : 'Research this topic'}</button></form>{error && <p role="alert" className="message error">{error}</p>}{result && <><p className="hint">Retrieved {new Date(result.retrievedAt).toLocaleString()} · Wikipedia</p><h3>Research brief</h3><p>{result.summary}</p><h3>Key findings</h3>{result.findings.map((finding, index) => <div className="finding" key={index}><p>{finding.text}</p><div>{finding.sourceIds.map(id => { const source = result.sources.find(item => item.id === id); return source ? <a key={id} href={source.url} target="_blank" rel="noreferrer">[{id}] {source.title}</a> : null; })}</div></div>)}<h3>Check before recording</h3><ul>{result.verificationQuestions.map((question, index) => <li key={index}>{question}</li>)}</ul><h3>Sources</h3>{result.sources.map(source => <details key={source.id}><summary>[{source.id}] {source.title}</summary><p>{source.excerpt}</p><a href={source.url} target="_blank" rel="noreferrer">Read source ↗</a></details>)}<label className="field">Your research notes<textarea rows={5} value={result.notes || ''} onChange={event => onChange({ ...result, notes: event.target.value })} maxLength={10000} /></label><p className="hint">Research and notes are included when you save or export this episode.</p></>}</aside>;
}
