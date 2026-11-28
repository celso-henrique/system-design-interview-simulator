"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronRight, Search, Shuffle, X } from "lucide-react";
import { PROBLEMS } from "@/lib/problems/catalog";
import { CATEGORIES, DIFFICULTIES, type Category, type Difficulty, type Problem } from "@/lib/problems/types";
import { INTENSITIES, INTENSITY_IDS, LANGUAGES, LANGUAGE_IDS, ROLES, ROLE_IDS, levelInfo, levelOptions, normalizeLevel } from "@/lib/interview/profile";
import type { Settings } from "@/lib/store/settings";
import type { ModelOption, ProviderStatus } from "@/lib/llm/types";
import { api, jsonRequest } from "@/lib/client/api";

export default function Home() {
  const router = useRouter();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [form, setForm] = useState<Settings | null>(null);
  const [selected, setSelected] = useState<Problem | "random" | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // First run: nothing works without an interviewer, so send people through the setup wizard until a default provider is saved.
  useEffect(() => { api<{ settings: Settings }>("/api/settings").then(async s => { if (!s.settings.defaultProvider) { router.replace("/setup"); return; } setSettings(s.settings); setProviders(await api<ProviderStatus[]>("/api/providers")); }).catch(e => setError(e.message)); }, [router]);
  useEffect(() => { if (!form?.defaultProvider) return; let active = true; api<ModelOption[]>(`/api/providers/${form.defaultProvider}/models`).then(m => { if (active) { setModels(m); setForm(f => f && ({ ...f, defaultModel: f.defaultModel || m[0]?.id || "" })); } }).catch(() => { if (active) setModels([]); }); return () => { active = false; }; }, [form?.defaultProvider]);
  const available = providers.filter(p => p.available);
  const roleCategories: readonly Category[] | null = settings ? ROLES[settings.role].categories : null;
  const problems = useMemo(() => PROBLEMS.filter(p => p.title.toLowerCase().includes(search.toLowerCase()) && (!category || p.category === category) && (!difficulty || p.difficulty === difficulty)).sort((a,b) => Number(!!roleCategories?.includes(b.category)) - Number(!!roleCategories?.includes(a.category))), [search, category, difficulty, roleCategories]);
  function open(problem: Problem | "random") { if (!settings) return; const provider = available.find(p => p.id === settings.defaultProvider) || available[0]; setForm({ ...settings, level: normalizeLevel(settings.role, settings.level), defaultProvider: provider?.id || null, defaultModel: provider?.id === settings.defaultProvider ? settings.defaultModel : provider?.defaultModel || null }); setSelected(problem); setError(""); }
  // A random pick honors the difficulty filter, so "Random" means "any problem matching what I filtered".
  async function start() { if (!form) return; setBusy(true); setError(""); try { const { id } = await api<{id:string}>("/api/interviews", jsonRequest("POST", { ...(selected === "random" ? { random: difficulty ? { difficulty: difficulty as Difficulty } : {} } : { problemId: selected?.id }), durationMin: form.durationMin, role: form.role, level: form.level, intensity: form.intensity, language: form.language, provider: form.defaultProvider, model: form.defaultModel })); router.push(`/interview/${id}`); } catch (e) { setError(e instanceof Error ? e.message : "Could not start interview"); setBusy(false); } }
  return <main className="container">
    <header className="page-head">
      <div><h1>Problems</h1><p className="muted">Pick a problem to start a timed mock interview. The interviewer asks, probes and scores; you design.</p></div>
      <button className="button secondary" disabled={!available.length} onClick={() => open("random")} title={difficulty ? `Random ${difficulty} problem` : "Random problem"}><Shuffle size={14}/> Random{difficulty ? ` ${difficulty}` : ""}</button>
    </header>
    {settings && !available.length && <div className="notice"><span className="dot warn" aria-hidden="true" />No AI provider connected. <Link href="/settings"><strong>Connect one in Settings</strong></Link></div>}
    {error && !selected && <p className="error" role="alert">{error}</p>}
    <div className="filters">
      <div style={{ position: "relative", flex: 1, minWidth: 200, display: "flex" }}><Search size={14} className="muted" style={{ position: "absolute", left: 10, top: 9 }} aria-hidden="true"/><input aria-label="Search problems" placeholder="Search" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 30, width: "100%" }}/></div>
      <select aria-label="Category" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{Object.entries(CATEGORIES).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select>
      <select aria-label="Problem difficulty filter" value={difficulty} onChange={e => setDifficulty(e.target.value)}><option value="">Any difficulty</option>{DIFFICULTIES.map(d => <option key={d} value={d}>{d}</option>)}</select>
      <span className="mono muted">{problems.length}/{PROBLEMS.length}</span>
    </div>
    <ul className="list">{problems.map(p => <li key={p.id}><button className="problem-row" disabled={!available.length} onClick={() => open(p)}>
      <span className="title">{p.title}{roleCategories?.includes(p.category) && <span className="badge" title={settings ? `Common for ${ROLES[settings.role].label}` : undefined}>for your role</span>}</span>
      <span className="muted small category">{CATEGORIES[p.category]}</span>
      <span className="diff" data-level={p.difficulty}>{p.difficulty}</span>
      <ChevronRight size={14} className="chevron" aria-hidden="true"/>
    </button></li>)}</ul>
    {!problems.length && <p className="muted" style={{ marginTop: 12 }}>No problem matches these filters.</p>}
    {selected && form && <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget) setSelected(null); }}><section className="modal stack" role="dialog" aria-modal="true" aria-labelledby="start-title">
      <div className="row" style={{justifyContent:"space-between", alignItems: "flex-start", flexWrap: "nowrap"}}><div><h2 id="start-title" style={{ fontSize: "1.125rem" }}>{selected === "random" ? `Random ${difficulty || ""} problem` : selected.title}</h2><p className="muted small" style={{ margin: 0 }}>{selected === "random" ? "The problem is revealed when the interview starts." : `${CATEGORIES[selected.category]} · ${selected.difficulty}`}</p></div><button className="icon-button" onClick={() => setSelected(null)} aria-label="Close"><X size={16}/></button></div>
      <div className="modal-grid"><label className="field">Role<select value={form.role} onChange={e => { const role = e.target.value as Settings["role"]; setForm({...form,role,level:normalizeLevel(role,form.level)}); }}>{ROLE_IDS.map(id => <option key={id} value={id}>{ROLES[id].label}</option>)}</select></label><label className="field">Duration (minutes)<input type="number" min={15} max={90} value={form.durationMin} onChange={e => setForm({...form,durationMin:Number(e.target.value)})}/></label></div>
      <fieldset><legend className="field">Seniority level</legend><div className="segmented">{levelOptions(form.role).map(({ id, label }) => <button key={id} type="button" aria-pressed={form.level===id} onClick={() => setForm({...form,level:id})}>{label}</button>)}</div><p className="muted small" style={{marginTop:6, marginBottom: 0}}>Comparable to {levelInfo(form.role, form.level).ladder}</p></fieldset>
      <fieldset><legend className="field">Interview difficulty</legend><div className="segmented">{INTENSITY_IDS.map(id => <button key={id} type="button" aria-pressed={form.intensity===id} onClick={() => setForm({...form,intensity:id})}>{INTENSITIES[id].label}</button>)}</div><p className="muted small" style={{marginTop:6, marginBottom: 0}}>{INTENSITIES[form.intensity].behavior}</p></fieldset>
      <div className="modal-grid"><label className="field">Interview language<select value={form.language} onChange={e => setForm({...form,language:e.target.value as Settings["language"]})}>{LANGUAGE_IDS.map(id => <option key={id} value={id}>{LANGUAGES[id].label}</option>)}</select></label><label className="field">Provider<select value={form.defaultProvider || ""} onChange={e => { if (e.target.value === form.defaultProvider) return; setModels([]); setForm({...form,defaultProvider:e.target.value as Settings["defaultProvider"],defaultModel:null}); }}>{providers.filter(p => p.id !== "fake" || p.available).map(p => <option key={p.id} value={p.id} disabled={!p.available}>{p.available ? p.label : `${p.label} (not connected)`}</option>)}</select></label></div>
      <div className="field"><label className="field">Model{models.length ? <select value={form.defaultModel || ""} onChange={e => setForm({...form,defaultModel:e.target.value})}>{form.defaultModel && !models.some(m => m.id === form.defaultModel) && <option value={form.defaultModel}>{form.defaultModel}</option>}{models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select> : <input value={form.defaultModel || ""} onChange={e => setForm({...form,defaultModel:e.target.value})} placeholder="Loading models… or type a model id" />}</label><span className="hint">Provider missing? <Link href="/settings">Connect it in Settings</Link>.</span></div>
      {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}
      <button className="button large" disabled={busy || !form.defaultModel || form.durationMin < 15 || form.durationMin > 90} onClick={start}>{busy ? "Starting…" : "Start interview"} <ArrowRight size={14}/></button>
    </section></div>}
  </main>;
}
