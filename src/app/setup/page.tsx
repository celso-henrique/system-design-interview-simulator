"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, Check, RefreshCw } from "lucide-react";
import type { Settings } from "@/lib/store/settings";
import type { ModelOption, ProviderId, ProviderStatus } from "@/lib/llm/types";
import { INTENSITIES, INTENSITY_IDS, LANGUAGES, LANGUAGE_IDS, ROLES, ROLE_IDS, levelInfo, levelOptions, normalizeLevel } from "@/lib/interview/profile";
import { api, jsonRequest } from "@/lib/client/api";

const keyProviders: Partial<Record<ProviderId, true>> = { openai: true, anthropic: true, google: true, openrouter: true };
const STEPS = ["Provider", "Verify", "Profile"] as const;
const noSubscription = () => () => {};

/**
 * First-run wizard. The home page sends people here until a default provider is saved, and the provider
 * is saved only after a real round trip through it, so the first interview cannot fail on setup.
 */
export default function Setup() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [providers, setProviders] = useState<ProviderStatus[] | null>(null);
  const [chosen, setChosen] = useState<ProviderId | null>(null);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [model, setModel] = useState("");
  const [verified, setVerified] = useState("");
  const [keys, setKeys] = useState<Partial<Record<ProviderId, string>>>({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  function applyProviders(list: ProviderStatus[]) {
    setProviders(list);
    setChosen((current) => current && list.some((p) => p.id === current && p.available) ? current : list.find((p) => p.available && p.id !== "fake")?.id ?? null);
  }
  const loadProviders = async () => applyProviders(await api<ProviderStatus[]>("/api/providers"));
  // Back from an OAuth sign-in started on step 1; the query never changes while the wizard is open.
  const oauthError = useSyncExternalStore(noSubscription, () => new URLSearchParams(window.location.search).get("error") ?? "", () => "");
  useEffect(() => {
    api<{ settings: Settings }>("/api/settings").then((s) => setSettings(s.settings)).catch((e: Error) => setError(e.message));
    api<ProviderStatus[]>("/api/providers").then(applyProviders).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!chosen) return;
    let active = true;
    api<ModelOption[]>(`/api/providers/${chosen}/models`)
      .then((list) => { if (active) { setModels(list); setModel(list[0]?.id ?? ""); } })
      .catch((e: Error) => { if (active) { setModels([]); setModel(""); setError(e.message); } });
    return () => { active = false; };
  }, [chosen]);

  async function run(name: string, work: () => Promise<void>) {
    setBusy(name); setError("");
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(""); }
  }
  const go = (next: number) => { setError(""); setStep(next); };
  const pick = (id: ProviderId) => { setChosen(id); setVerified(""); };
  const saveKey = (id: ProviderId) => run(`${id}-key`, async () => {
    await api(`/api/providers/${id}/key`, jsonRequest("PUT", { apiKey: keys[id] }));
    setKeys((previous) => ({ ...previous, [id]: "" }));
    await loadProviders();
    pick(id);
  });
  const verify = () => run("verify", async () => {
    if (!chosen || !model) return;
    setVerified("");
    const result = await api<{ ok: boolean; sample?: string; error?: string }>(`/api/providers/${chosen}/test`, jsonRequest("POST", { model }));
    if (!result.ok) throw new Error(`The test request failed: ${result.error || "no response"}`);
    setVerified(result.sample?.trim() || "OK");
  });
  const finish = () => run("finish", async () => {
    if (!settings || !chosen || !verified) return;
    await api("/api/settings", jsonRequest("PUT", { ...settings, defaultProvider: chosen, defaultModel: model }));
    router.push("/");
  });

  const list = (providers?.filter((p) => p.id !== "fake" || p.available) ?? []).sort((a, b) => Number(b.available) - Number(a.available));
  const chosenLabel = list.find((p) => p.id === chosen)?.label ?? "";
  return <main className="container" style={{ maxWidth: 760 }}>
    <header className="page-head" style={{ display: "block" }}>
      <ol className="steps" aria-label="Setup progress">
        {STEPS.map((label, index) => <li key={label} aria-current={index === step ? "step" : undefined} data-done={index < step || undefined}>
          <span className="step-index">{index < step ? <Check size={12} /> : index + 1}</span>{label}
        </li>)}
      </ol>
      <h1>{["Connect an interviewer", "Verify the connection", "Your interview profile"][step]}</h1>
      <p className="muted">{[
        "The interviewer runs on an AI provider you already have: a subscription, a local CLI login, or an API key. Pick one.",
        `Sends one short prompt through ${chosenLabel || "the provider"} to make sure it answers before your first interview.`,
        "Defaults for every interview. Each interview can still override them.",
      ][step]}</p>
    </header>
    {(error || (step === 0 && oauthError)) && <p className="error" role="alert">{error || `Sign-in failed: ${oauthError.replaceAll("_", " ")}. Try again or pick another provider.`}</p>}

    {step === 0 && <section className="stack" aria-label="Providers" style={{ gap: 12 }}>
      {!providers && <p className="muted">Detecting providers and local CLIs…</p>}
      {providers && <ul className="list" role="radiogroup" aria-label="Provider">
        {list.map((p) => <li key={p.id} className="provider">
          <label className="row" style={{ gap: 10, alignItems: "start", cursor: p.available ? "pointer" : "default", minWidth: 0, flexWrap: "nowrap" }}>
            <input type="radio" name="provider" value={p.id} checked={chosen === p.id} disabled={!p.available || !!busy} onChange={() => pick(p.id)} style={{ marginTop: 3 }} />
            <span style={{ minWidth: 0 }}>
              <span className="row" style={{ gap: 8 }}><strong>{p.label}</strong><span className={`dot${p.available ? " on" : ""}`} aria-hidden="true" /><span className="muted small">{p.available ? "Detected" : "Not connected"}</span></span>
              <span className="muted small" style={{ display: "block", marginTop: 2 }}>{p.detail}{p.account && <> · <span className="mono">{p.account}</span></>}</span>
            </span>
          </label>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            {p.id === "chatgpt" && !p.available && <a className="button secondary" href="/api/auth/chatgpt/start">Sign in</a>}
            {p.id === "openrouter" && !p.available && <a className="button secondary" href="/api/auth/openrouter/start">Connect with OAuth</a>}
          </div>
          {keyProviders[p.id] && !p.available && <form className="key-form" onSubmit={(event) => { event.preventDefault(); void saveKey(p.id); }}>
            <label className="sr-only" htmlFor={`${p.id}-key`}>{p.label} API key</label>
            <input id={`${p.id}-key`} type="password" autoComplete="off" placeholder="Paste API key" value={keys[p.id] || ""} onChange={(event) => setKeys((previous) => ({ ...previous, [p.id]: event.target.value }))} />
            <button className="button secondary" type="submit" disabled={!!busy || !keys[p.id]?.trim()}>Save key</button>
          </form>}
        </li>)}
      </ul>}
      {providers && !list.some((p) => p.available) && <p className="muted small">Nothing detected. Install or sign in to one of the CLIs above, or paste an API key, then press Recheck.</p>}
      <div className="wizard-foot">
        <button className="button secondary" type="button" disabled={!!busy || !providers} onClick={() => void run("refresh", loadProviders)}><RefreshCw size={14} /> {busy === "refresh" ? "Checking…" : "Recheck"}</button>
        <button className="button" type="button" disabled={!!busy || !chosen} onClick={() => go(1)}>Continue <ArrowRight size={14} /></button>
      </div>
    </section>}

    {step === 1 && <section className="stack" aria-label="Verify">
      <div className="panel stack">
        <p className="small" style={{ margin: 0 }}>Provider <strong>{chosenLabel}</strong></p>
        <label className="field">Model<select value={model} disabled={!models.length || !!busy} onChange={(event) => { setModel(event.target.value); setVerified(""); }}>{!models.length && <option value="">Loading models…</option>}{models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
        <div className="row">
          <button className="button secondary" type="button" disabled={!!busy || !model} onClick={() => void verify()}>{busy === "verify" ? "Waiting for a reply…" : verified ? "Test again" : "Send test prompt"}</button>
          {verified && <span role="status" className="small"><span className="dot on" aria-hidden="true" /> Replied: <span className="mono">{verified.slice(0, 80)}</span></span>}
        </div>
        <p className="muted small" style={{ margin: 0 }}>Local CLIs can take several seconds to start.</p>
      </div>
      <div className="wizard-foot">
        <button className="button secondary" type="button" disabled={!!busy} onClick={() => go(0)}><ArrowLeft size={14} /> Back</button>
        <button className="button" type="button" disabled={!!busy || !verified} onClick={() => go(2)}>Continue <ArrowRight size={14} /></button>
      </div>
    </section>}

    {step === 2 && settings && <section className="stack" aria-label="Profile">
      <div className="panel stack">
        <div className="modal-grid">
          <label className="field">Role<select value={settings.role} onChange={(event) => { const role = event.target.value as Settings["role"]; setSettings({ ...settings, role, level: normalizeLevel(role, settings.level) }); }}>{ROLE_IDS.map((id) => <option key={id} value={id}>{ROLES[id].label}</option>)}</select></label>
          <label className="field">Interview language<select value={settings.language} onChange={(event) => setSettings({ ...settings, language: event.target.value as Settings["language"] })}>{LANGUAGE_IDS.map((id) => <option key={id} value={id}>{LANGUAGES[id].label}</option>)}</select></label>
        </div>
        <fieldset><legend className="field">Seniority level</legend><div className="segmented">{levelOptions(settings.role).map(({ id, label }) => <button key={id} type="button" aria-pressed={normalizeLevel(settings.role, settings.level) === id} onClick={() => setSettings({ ...settings, level: id })}>{label}</button>)}</div><p className="muted small" style={{ marginTop: 6, marginBottom: 0 }}>Comparable to {levelInfo(settings.role, normalizeLevel(settings.role, settings.level)).ladder}</p></fieldset>
        <fieldset><legend className="field">Interviewer</legend><div className="segmented">{INTENSITY_IDS.map((id) => <button key={id} type="button" aria-pressed={settings.intensity === id} onClick={() => setSettings({ ...settings, intensity: id })}>{INTENSITIES[id].label}</button>)}</div><p className="muted small" style={{ marginTop: 6, marginBottom: 0 }}>{INTENSITIES[settings.intensity].behavior}</p></fieldset>
        <label className="field" style={{ maxWidth: 220 }}>Duration (minutes)<input type="number" min={15} max={90} value={settings.durationMin} onChange={(event) => setSettings({ ...settings, durationMin: Number(event.target.value) })} /></label>
      </div>
      <div className="wizard-foot">
        <button className="button secondary" type="button" disabled={!!busy} onClick={() => go(1)}><ArrowLeft size={14} /> Back</button>
        <button className="button" type="button" disabled={!!busy || settings.durationMin < 15 || settings.durationMin > 90} onClick={() => void finish()}>{busy === "finish" ? "Saving…" : "Finish"} <Check size={14} /></button>
      </div>
    </section>}
  </main>;
}
