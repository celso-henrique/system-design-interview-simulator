"use client";
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '@/lib/client/api';
import { DIMENSIONS, HIRE_SIGNAL_LABELS } from '@/lib/evaluation/rubric';
import { profileLabel } from '@/lib/interview/profile';
import { formatClock } from '@/lib/interview/timeline';
import type { InterviewRecord } from '@/lib/interview/types';
import { getProblem } from '@/lib/problems/catalog';
import { getResource } from '@/lib/resources/catalog';
import { interviewToMarkdown } from '@/lib/report/markdown';
const Whiteboard = dynamic(() => import('@/components/canvas/Whiteboard'), { ssr: false });
const Meter = ({ score }: { score: string }) => <span className="meter" aria-hidden="true">{[1, 2, 3, 4].map(n => <i key={n} className={n <= Number(score) ? 'on' : undefined} />)}</span>;
export default function Report() {
  const { id } = useParams<{id:string}>(); const [record, setRecord] = useState<InterviewRecord | null>(null); const [error, setError] = useState('');
  const load = useCallback(() => api<InterviewRecord>(`/api/interviews/${id}`).then(setRecord).catch(e => setError(e.message)), [id]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (record?.status !== 'evaluating') return; const timer = setInterval(() => void load(), 2000); return () => clearInterval(timer); }, [record?.status, load]);
  async function retry() { setError(''); try { const response = await fetch(`/api/interviews/${id}/evaluate`, {method:'POST'}); if (!response.ok) throw new Error((await response.json()).error || 'Could not retry evaluation'); await load(); } catch(e) { setError(e instanceof Error ? e.message : 'Could not retry evaluation'); } }
  function download() { if (!record) return; const url = URL.createObjectURL(new Blob([interviewToMarkdown(record)], {type:'text/markdown'})); const a = document.createElement('a'); a.href = url; a.download = `interview-${record.problemId}-${record.createdAt.slice(0,10)}.md`; a.click(); URL.revokeObjectURL(url); }
  if (!record) return <main className="container"><p className={error ? 'error' : 'muted'}>{error || 'Loading interview…'}</p></main>;
  const evaluation = record.evaluation; const problem = getProblem(record.problemId);
  return <main className="container" style={{maxWidth:960}}>
    <header className="page-head"><div><h1>{problem?.title || record.problemId}</h1><p className="muted">{profileLabel(record)} · <span className="mono">{record.durationMin}m · {record.provider}/{record.model} · {new Date(record.createdAt).toLocaleString()}</span></p></div>{evaluation && <button className="button secondary" onClick={download}><Download size={14} /> Export Markdown</button>}</header>
    {error && <p className="error" role="alert">{error}</p>}
    {record.status === 'evaluating' && <div className="panel row"><span className="dot on" aria-hidden="true" /><div><h2>Generating feedback…</h2><p className="muted" style={{ margin: 0 }}>The interviewer is reviewing the transcript and whiteboard. This page refreshes on its own.</p></div></div>}
    {record.status === 'evaluation_failed' && <div className="panel stack"><div><h2>Feedback could not be generated</h2><p className="error" style={{ margin: 0 }}>{record.evaluationError}</p></div><div><button className="button" onClick={retry}>Retry evaluation</button></div></div>}
    {record.status === 'in_progress' && <p>This interview is still in progress. <Link href={`/interview/${id}`}>Return to interview</Link></p>}
    {evaluation && <div className="stack" style={{ gap: 0 }}>
      <section className="panel row" style={{ alignItems: 'flex-start', gap: 24, flexWrap: 'nowrap' }}><div style={{ flex: 'none' }}><div className="score">{evaluation.overallScore}<span className="muted" style={{ fontSize: '1rem' }}>/100</span></div><p className="small" style={{ margin: '6px 0 0', fontWeight: 600 }}>{HIRE_SIGNAL_LABELS[evaluation.hireSignal]}</p></div><p style={{ margin: 0 }}>{evaluation.summary}</p></section>
      <section className="section"><h2>Scorecard</h2><div className="table-wrap"><table><thead><tr><th>Dimension</th><th>Score</th><th>Feedback and evidence</th></tr></thead><tbody>{evaluation.dimensions.map(d => <tr key={d.id}><td><strong>{DIMENSIONS.find(x => x.id === d.id)?.label}</strong></td><td className="mono" style={{ whiteSpace: 'nowrap' }}>{d.score === 'not_assessed' ? <span className="muted">n/a</span> : <><Meter score={d.score} />{d.score}/4</>}</td><td>{d.feedback}{d.evidence.map((q,i) => <blockquote className="muted" key={i}>“{q}”</blockquote>)}</td></tr>)}</tbody></table></div></section>
      <div className="section" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <section className="panel"><h2>Strengths</h2><ul className="prose-list">{evaluation.strengths.map((v,i) => <li key={i}>{v}</li>)}</ul></section>
        <section className="panel"><h2>Missed topics</h2><ul className="prose-list">{evaluation.missedTopics.map((v,i) => <li key={i}>{v}</li>)}</ul></section>
      </div>
      <section className="section"><h2>Improvements</h2><div className="list">{evaluation.improvements.map((v,i) => <div key={i} style={{ padding: '12px 16px', borderTop: i ? '1px solid var(--line)' : 0 }}><h3>{v.title}</h3><p style={{ margin: '0 0 4px' }}>{v.detail}</p><p className="muted small" style={{ margin: 0 }}>Example: {v.example}</p></div>)}</div></section>
      <section className="section"><h2>What a strong answer covers</h2><div className="panel"><ul className="prose-list">{evaluation.idealDesignOutline.map((v,i) => <li key={i}>{v}</li>)}</ul></div></section>
      <section className="section"><h2>Study material</h2><ul className="list">{evaluation.resourceIds.map(getResource).filter(r => r !== undefined).map(r => <li key={r.id} className="row" style={{ padding: '10px 16px', flexWrap: 'nowrap' }}><span className="badge">{r.type}</span><a href={r.url} target="_blank" rel="noreferrer">{r.title} ↗</a></li>)}</ul></section>
      <section className="section"><h2>Final whiteboard</h2><div className="panel" style={{ height: 450, padding: 0, overflow: 'hidden' }}><Whiteboard initialScene={record.scene} onChange={() => {}} readOnly /></div></section>
      <details className="section panel"><summary><strong>Transcript</strong> <span className="muted small">({record.messages.length} messages)</span></summary><div className="stack" style={{marginTop:16}}>{record.messages.map(m => <div key={m.id}><p className="mono muted" style={{ margin: '0 0 2px', fontSize: '.75rem' }}>{formatClock(Date.parse(m.at)-Date.parse(record.startedAt))} · {m.role}</p><p style={{whiteSpace:'pre-wrap', margin: 0}}>{m.content}</p></div>)}</div></details>
    </div>}
  </main>;
}
