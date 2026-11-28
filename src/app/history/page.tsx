"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client/api';
import { profileLabel } from '@/lib/interview/profile';
import { HIRE_SIGNAL_LABELS } from '@/lib/evaluation/rubric';
import type { InterviewSummary } from '@/lib/interview/types';
export default function History() {
  const [items, setItems] = useState<InterviewSummary[]>([]); const [error, setError] = useState('');
  useEffect(() => { api<InterviewSummary[]>('/api/interviews').then(setItems).catch(e => setError(e.message)); }, []);
  async function remove(id:string) { if (!window.confirm('Delete this interview? This cannot be undone.')) return; try { const r = await fetch(`/api/interviews/${id}`, {method:'DELETE'}); if (!r.ok) throw new Error('Could not delete interview'); setItems(v => v.filter(i => i.id !== id)); } catch(e) { setError(e instanceof Error ? e.message : 'Could not delete interview'); } }
  return <main className="container"><p className="eyebrow">Your practice archive</p><h1>History</h1><p className="muted">Every session is a step toward a stronger design conversation.</p>{error && <p role="alert" className="error">{error}</p>}<div className="card table-wrap">{items.length ? <table><thead><tr><th>Date</th><th>Problem</th><th>Profile</th><th>Duration</th><th>Provider / model</th><th>Status</th><th>Result</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{items.map(i => <tr key={i.id}><td>{new Date(i.createdAt).toLocaleDateString()}</td><td><Link href={`/interview/${i.id}${i.status === 'in_progress' ? '' : '/report'}`}><strong>{i.title}</strong></Link></td><td>{profileLabel(i)}</td><td>{i.durationMin} min</td><td>{i.provider} / {i.model}</td><td>{i.status.replaceAll('_',' ')}</td><td>{i.hireSignal ? `${HIRE_SIGNAL_LABELS[i.hireSignal]} · ${i.overallScore}/100` : '—'}</td><td><button className="button secondary" onClick={() => remove(i.id)} aria-label={`Delete ${i.title}`}>Delete</button></td></tr>)}</tbody></table> : <p className="muted">No interviews yet. <Link href="/">Choose a problem →</Link></p>}</div></main>;
}
