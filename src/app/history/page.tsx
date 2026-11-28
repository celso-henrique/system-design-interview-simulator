"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from '@/lib/client/api';
import { profileLabel } from '@/lib/interview/profile';
import { HIRE_SIGNAL_LABELS } from '@/lib/evaluation/rubric';
import type { InterviewSummary } from '@/lib/interview/types';
export default function History() {
  const [items, setItems] = useState<InterviewSummary[] | null>(null); const [error, setError] = useState('');
  useEffect(() => { api<InterviewSummary[]>('/api/interviews').then(setItems).catch(e => setError(e.message)); }, []);
  async function remove(id:string) { if (!window.confirm('Delete this interview? This cannot be undone.')) return; try { const r = await fetch(`/api/interviews/${id}`, {method:'DELETE'}); if (!r.ok) throw new Error('Could not delete interview'); setItems(v => v && v.filter(i => i.id !== id)); } catch(e) { setError(e instanceof Error ? e.message : 'Could not delete interview'); } }
  return <main className="container">
    <header className="page-head"><div><h1>History</h1><p className="muted">Past interviews and their reports, stored on this machine.</p></div>{items && <span className="mono muted">{items.length} interview{items.length === 1 ? '' : 's'}</span>}</header>
    {error && <p role="alert" className="error">{error}</p>}
    {items && (items.length ? <div className="table-wrap"><table><thead><tr><th>Date</th><th>Problem</th><th>Profile</th><th>Length</th><th>Model</th><th>Status</th><th>Result</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{items.map(i => <tr key={i.id}>
      <td className="mono muted">{new Date(i.createdAt).toLocaleDateString()}</td>
      <td><Link href={`/interview/${i.id}${i.status === 'in_progress' ? '' : '/report'}`}><strong>{i.title}</strong></Link></td>
      <td>{profileLabel(i)}</td>
      <td className="mono">{i.durationMin}m</td>
      <td className="mono muted">{i.provider}/{i.model}</td>
      <td><span className="row" style={{ flexWrap: 'nowrap' }}><span className={`dot${i.status === 'in_progress' ? ' on' : i.status === 'evaluation_failed' ? ' warn' : ''}`} aria-hidden="true" />{i.status.replaceAll('_',' ')}</span></td>
      <td>{i.hireSignal ? <><span className="mono">{i.overallScore}/100</span> <span className="muted">{HIRE_SIGNAL_LABELS[i.hireSignal]}</span></> : <span className="muted">—</span>}</td>
      <td><button className="icon-button" onClick={() => remove(i.id)} aria-label={`Delete ${i.title}`} title="Delete"><Trash2 size={14} /></button></td>
    </tr>)}</tbody></table></div> : <div className="panel"><p className="muted" style={{ margin: 0 }}>No interviews yet. <Link href="/">Pick a problem</Link> to run your first one.</p></div>)}
  </main>;
}
