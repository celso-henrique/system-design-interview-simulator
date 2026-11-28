"use client";
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client/api';
import { DIMENSIONS, HIRE_SIGNAL_LABELS } from '@/lib/evaluation/rubric';
import { profileLabel } from '@/lib/interview/profile';
import { formatClock } from '@/lib/interview/timeline';
import type { InterviewRecord } from '@/lib/interview/types';
import { getProblem } from '@/lib/problems/catalog';
import { getResource } from '@/lib/resources/catalog';
import { interviewToMarkdown } from '@/lib/report/markdown';
const Whiteboard = dynamic(() => import('@/components/canvas/Whiteboard'), { ssr: false });
export default function Report() {
  const { id } = useParams<{id:string}>(); const [record, setRecord] = useState<InterviewRecord | null>(null); const [error, setError] = useState('');
  const load = useCallback(() => api<InterviewRecord>(`/api/interviews/${id}`).then(setRecord).catch(e => setError(e.message)), [id]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (record?.status !== 'evaluating') return; const timer = setInterval(() => void load(), 2000); return () => clearInterval(timer); }, [record?.status, load]);
  async function retry() { setError(''); try { const response = await fetch(`/api/interviews/${id}/evaluate`, {method:'POST'}); if (!response.ok) throw new Error((await response.json()).error || 'Could not retry evaluation'); await load(); } catch(e) { setError(e instanceof Error ? e.message : 'Could not retry evaluation'); } }
  function download() { if (!record) return; const url = URL.createObjectURL(new Blob([interviewToMarkdown(record)], {type:'text/markdown'})); const a = document.createElement('a'); a.href = url; a.download = `interview-${record.problemId}-${record.createdAt.slice(0,10)}.md`; a.click(); URL.revokeObjectURL(url); }
  if (!record) return <main className="container">{error || 'Loading interview…'}</main>;
  const evaluation = record.evaluation; const problem = getProblem(record.problemId);
  return <main className="container stack" style={{maxWidth:1050}}><div className="section-heading"><div><p className="eyebrow">Interview report</p><h1>{problem?.title || record.problemId}</h1><p className="muted">{profileLabel(record)} · {record.durationMin} minutes</p></div>{evaluation && <button className="button secondary" onClick={download}>Export Markdown</button>}</div>
    {error && <p className="error" role="alert">{error}</p>}{record.status === 'evaluating' && <div className="card"><h2>Generating feedback…</h2><p className="muted">Reviewing your interview and gathering study material.</p></div>}{record.status === 'evaluation_failed' && <div className="card"><h2>Feedback could not be generated</h2><p className="error">{record.evaluationError}</p><button className="button" onClick={retry}>Retry evaluation</button></div>}{record.status === 'in_progress' && <p>This interview is still in progress. <Link href={`/interview/${id}`}>Return to interview →</Link></p>}
    {evaluation && <><section className="card"><div className="row" style={{justifyContent:'space-between'}}><div><p className="eyebrow">Overall assessment</p><h2>{HIRE_SIGNAL_LABELS[evaluation.hireSignal]}</h2></div><strong style={{font:'normal 3rem Georgia,serif'}}>{evaluation.overallScore}<span className="muted" style={{fontSize:'1rem'}}>/100</span></strong></div><p>{evaluation.summary}</p></section>
    <section className="card table-wrap"><p className="eyebrow">The scorecard</p><h2>Dimensions</h2><table><thead><tr><th>Dimension</th><th>Score</th><th>Feedback & evidence</th></tr></thead><tbody>{evaluation.dimensions.map(d => <tr key={d.id}><td><strong>{DIMENSIONS.find(x => x.id === d.id)?.label}</strong></td><td>{d.score === 'not_assessed' ? 'Not assessed' : `${d.score} / 4`}</td><td>{d.feedback}{d.evidence.map((q,i) => <blockquote className="muted" key={i}>“{q}”</blockquote>)}</td></tr>)}</tbody></table></section>
    <section className="card"><p className="eyebrow">Keep building on</p><h2>Strengths</h2><ul className="prose-list">{evaluation.strengths.map((v,i) => <li key={i}>{v}</li>)}</ul></section>
    <section className="card"><h2>Improvements</h2>{evaluation.improvements.map((v,i) => <div key={i}><h3>{v.title}</h3><p>{v.detail}</p><p className="muted">Example: {v.example}</p></div>)}</section>
    <section className="card"><p className="eyebrow">Room to grow</p><h2>Missed topics</h2><ul className="prose-list">{evaluation.missedTopics.map((v,i) => <li key={i}>{v}</li>)}</ul></section>
    <section className="card"><h2>What a strong answer covers</h2><ul className="prose-list">{evaluation.idealDesignOutline.map((v,i) => <li key={i}>{v}</li>)}</ul></section>
    <section className="card"><p className="eyebrow">Continue learning</p><h2>Study material</h2><div className="stack">{evaluation.resourceIds.map(getResource).filter(r => r !== undefined).map(r => <div className="row" key={r.id}><span className="badge">{r.type}</span><a href={r.url} target="_blank" rel="noreferrer">{r.title} ↗</a></div>)}</div></section>
    <section className="card"><h2>Final whiteboard</h2><div style={{height:450}}><Whiteboard initialScene={record.scene} onChange={() => {}} readOnly /></div></section><details className="card"><summary><strong>Transcript</strong></summary><div className="stack" style={{marginTop:24}}>{record.messages.map(m => <div key={m.id}><p className="eyebrow">{formatClock(Date.parse(m.at)-Date.parse(record.startedAt))} · {m.role}</p><p style={{whiteSpace:'pre-wrap'}}>{m.content}</p></div>)}</div></details></>}
  </main>;
}
