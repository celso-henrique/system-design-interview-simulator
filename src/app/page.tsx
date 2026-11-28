"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Shuffle } from "lucide-react";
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
  const [randomDifficulty, setRandomDifficulty] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { Promise.all([api<{ settings: Settings }>("/api/settings"), api<ProviderStatus[]>("/api/providers")]).then(([s, p]) => { setSettings(s.settings); setProviders(p); }).catch(e => setError(e.message)); }, []);
  useEffect(() => { if (!form?.defaultProvider) return; let active = true; api<ModelOption[]>(`/api/providers/${form.defaultProvider}/models`).then(m => { if (active) { setModels(m); setForm(f => f && ({ ...f, defaultModel: f.defaultModel || m[0]?.id || "" })); } }).catch(() => { if (active) setModels([]); }); return () => { active = false; }; }, [form?.defaultProvider]);
  const available = providers.filter(p => p.available);
  const roleCategories: readonly Category[] | null = settings ? ROLES[settings.role].categories : null;
  const problems = useMemo(() => PROBLEMS.filter(p => p.title.toLowerCase().includes(search.toLowerCase()) && (!category || p.category === category) && (!difficulty || p.difficulty === difficulty)).sort((a,b) => Number(!!roleCategories?.includes(b.category)) - Number(!!roleCategories?.includes(a.category))), [search, category, difficulty, roleCategories]);
  function open(problem: Problem | "random") { if (!settings) return; const provider = available.find(p => p.id === settings.defaultProvider) || available[0]; setForm({ ...settings, level: normalizeLevel(settings.role, settings.level), defaultProvider: provider?.id || null, defaultModel: provider?.id === settings.defaultProvider ? settings.defaultModel : provider?.defaultModel || null }); setSelected(problem); setError(""); }
  async function start() { if (!form) return; setBusy(true); setError(""); try { const { id } = await api<{id:string}>("/api/interviews", jsonRequest("POST", { ...(selected === "random" ? { random: randomDifficulty ? { difficulty: randomDifficulty as Difficulty } : {} } : { problemId: selected?.id }), durationMin: form.durationMin, role: form.role, level: form.level, intensity: form.intensity, language: form.language, provider: form.defaultProvider, model: form.defaultModel })); router.push(`/interview/${id}`); } catch (e) { setError(e instanceof Error ? e.message : "Could not start interview"); setBusy(false); } }
  return <main className="container">
    <div className="hero"><div><p className="eyebrow">A practice room for better thinking</p><h1>Design the system.<br /><em>Find your voice.</em></h1><p className="muted">A realistic system design interview, on your terms. Think out loud, explore trade-offs, and leave with feedback you can use.</p></div><div className="card random-card"><p className="eyebrow" style={{color:"inherit"}}>01 / Take a chance</p><h2>Random interview</h2><label className="field">Problem difficulty<select value={randomDifficulty} onChange={e => setRandomDifficulty(e.target.value)}><option value="">Any difficulty</option>{DIFFICULTIES.map(d => <option key={d} value={d}>{d}</option>)}</select></label><button className="button" style={{marginTop:16,width:"100%"}} disabled={!available.length} onClick={() => open("random")}><Shuffle size={16}/> Start random interview</button></div></div>
    {settings && !available.length && <p className="card">Connect an AI provider in <Link href="/settings"><strong>Settings →</strong></Link> to start practicing.</p>}
    <div className="section-heading"><div><p className="eyebrow">02 / Pick your challenge</p><h2 style={{margin:0}}>Choose a problem</h2></div><span className="muted">{problems.length} problems</span></div>
    <div className="filters"><input aria-label="Search problems" placeholder="Search problems..." value={search} onChange={e => setSearch(e.target.value)}/><select aria-label="Category" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{Object.entries(CATEGORIES).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select><select aria-label="Problem difficulty filter" value={difficulty} onChange={e => setDifficulty(e.target.value)}><option value="">All difficulties</option>{DIFFICULTIES.map(d => <option key={d} value={d}>{d}</option>)}</select></div>
    <div className="grid">{problems.map(p => <button className="card problem-card" key={p.id} disabled={!available.length} onClick={() => open(p)}><span className="eyebrow">{CATEGORIES[p.category]}</span><h3>{p.title}</h3><span className="row card-footer"><span className="badge">{p.difficulty}</span>{roleCategories?.includes(p.category) && <span className="muted" style={{fontSize:".7rem"}}>Recommended for {settings && ROLES[settings.role].label}</span>}</span></button>)}</div>
    {selected && form && <div className="modal-backdrop"><section className="modal stack" role="dialog" aria-modal="true" aria-labelledby="start-title"><div className="row" style={{justifyContent:"space-between"}}><div><p className="eyebrow">Your interview setup</p><h2 id="start-title">{selected === "random" ? "Random interview" : selected.title}</h2></div><button className="button secondary" onClick={() => setSelected(null)} aria-label="Close">✕</button></div>
      <div className="modal-grid"><label className="field">Role<select value={form.role} onChange={e => { const role = e.target.value as Settings["role"]; setForm({...form,role,level:normalizeLevel(role,form.level)}); }}>{ROLE_IDS.map(id => <option key={id} value={id}>{ROLES[id].label}</option>)}</select></label><label className="field">Duration (minutes)<input type="number" min={15} max={90} value={form.durationMin} onChange={e => setForm({...form,durationMin:Number(e.target.value)})}/></label></div>
      <fieldset><legend className="field">Seniority level</legend><div className="segmented">{levelOptions(form.role).map(({ id, label }) => <button key={id} type="button" aria-pressed={form.level===id} onClick={() => setForm({...form,level:id})}>{label}</button>)}</div><p className="muted" style={{fontSize:".8rem",marginTop:8}}>Comparable to {levelInfo(form.role, form.level).ladder}</p></fieldset>
      <fieldset><legend className="field">Interview difficulty</legend><div className="segmented">{INTENSITY_IDS.map(id => <button key={id} type="button" aria-pressed={form.intensity===id} onClick={() => setForm({...form,intensity:id})}>{INTENSITIES[id].label}</button>)}</div><p className="muted" style={{fontSize:".8rem",marginTop:8}}>{INTENSITIES[form.intensity].behavior}</p></fieldset>
      <div className="modal-grid"><label className="field">Interview language<select value={form.language} onChange={e => setForm({...form,language:e.target.value as Settings["language"]})}>{LANGUAGE_IDS.map(id => <option key={id} value={id}>{LANGUAGES[id].label}</option>)}</select></label><label className="field">Provider<select value={form.defaultProvider || ""} onChange={e => { setModels([]); setForm({...form,defaultProvider:e.target.value as Settings["defaultProvider"],defaultModel:null}); }}>{providers.filter(p => p.id !== "fake" || p.available).map(p => <option key={p.id} value={p.id} disabled={!p.available}>{p.available ? p.label : `${p.label} (not connected)`}</option>)}</select></label></div>
      <label className="field">Model{models.length ? <select value={form.defaultModel || ""} onChange={e => setForm({...form,defaultModel:e.target.value})}>{form.defaultModel && !models.some(m => m.id === form.defaultModel) && <option value={form.defaultModel}>{form.defaultModel}</option>}{models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select> : <input value={form.defaultModel || ""} onChange={e => setForm({...form,defaultModel:e.target.value})} placeholder="Loading models… or type a model id" />}</label>
      <p className="muted" style={{fontSize:".8rem",margin:0}}>Missing a provider? <Link href="/settings">Connect ChatGPT, Copilot or another one in Settings →</Link></p>
      {error && <p className="error" role="alert">{error}</p>}<button className="button" disabled={busy || !form.defaultModel || form.durationMin < 15 || form.durationMin > 90} onClick={start}>Start interview <ArrowRight size={16}/></button>
    </section></div>}
  </main>;
}
