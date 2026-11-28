"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import type { Settings } from "@/lib/store/settings";
import type { ModelOption, ProviderId, ProviderStatus } from "@/lib/llm/types";
import { INTENSITIES, INTENSITY_IDS, LANGUAGES, LANGUAGE_IDS, ROLES, ROLE_IDS, levelOptions, normalizeLevel } from "@/lib/interview/profile";
import { pickVoice, voiceScore } from "@/lib/speech/voices";

const keyProviders: Partial<Record<ProviderId, true>> = { openai: true, anthropic: true, google: true, openrouter: true };
const PREVIEW: Record<Settings["language"], string> = {
  en: "Let's start with requirements. Who are the users, and what scale should we design for?",
  "pt-BR": "Vamos começar pelos requisitos. Quem são os usuários e para qual escala devemos projetar?",
  es: "Empecemos por los requisitos. ¿Quiénes son los usuarios y para qué escala debemos diseñar?",
};
async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(typeof data?.error === "string" ? data.error : `Request failed (${response.status})`);
  return data as T;
}

function subscribeToLocation(callback: () => void) {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [dataDir, setDataDir] = useState("");
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [keys, setKeys] = useState<Partial<Record<ProviderId, string>>>({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [modelError, setModelError] = useState("");
  const [queryDismissed, setQueryDismissed] = useState(false);
  const search = useSyncExternalStore(subscribeToLocation, () => window.location.search, () => "");
  const params = new URLSearchParams(search);
  const connected = params.get("connected");
  const authError = params.get("error");
  const queryNotice = !queryDismissed && connected ? `${connected === "chatgpt" ? "ChatGPT" : "OpenRouter"} connected successfully.` : "";
  const queryError = !queryDismissed && authError ? `Connection failed: ${authError.replaceAll("_", " ")}. Please try again.` : "";

  async function loadProviders() {
    setProviders(await request<ProviderStatus[]>("/api/providers"));
  }

  useEffect(() => {
    request<{ settings: Settings; dataDir: string }>("/api/settings")
      .then((data) => { setSettings(data.settings); setDataDir(data.dataDir); })
      .catch((err: Error) => setError(err.message));
    request<ProviderStatus[]>("/api/providers").then(setProviders).catch((err: Error) => setError(err.message));
    if ("speechSynthesis" in window) {
      const updateVoices = () => setVoices(window.speechSynthesis.getVoices());
      void Promise.resolve().then(updateVoices);
      window.speechSynthesis.addEventListener("voiceschanged", updateVoices);
      return () => window.speechSynthesis.removeEventListener("voiceschanged", updateVoices);
    }
  }, []);

  useEffect(() => {
    if (!settings?.defaultProvider) return;
    let active = true;
    request<ModelOption[]>(`/api/providers/${settings.defaultProvider}/models`)
      .then((items) => { if (active) { setModels(items); setModelError(""); } })
      .catch((err: Error) => { if (active) { setModels([]); setModelError(err.message); } });
    return () => { active = false; };
  }, [settings?.defaultProvider]);

  async function action(name: string, work: () => Promise<void>) {
    setBusy(name); setError(""); setNotice(""); setQueryDismissed(true);
    try { await work(); } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong."); }
    finally { setBusy(""); }
  }

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings) return;
    void action("settings", async () => {
      const data = await request<{ settings: Settings; dataDir: string }>("/api/settings", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings),
      });
      setSettings(data.settings); setDataDir(data.dataDir); setNotice("Settings saved.");
    });
  }

  function changeKey(id: ProviderId, remove: boolean) {
    void action(`${id}-key`, async () => {
      await request(`/api/providers/${id}/key`, remove ? { method: "DELETE" } : {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apiKey: keys[id] }),
      });
      setKeys((previous) => ({ ...previous, [id]: "" }));
      await loadProviders();
      setNotice(remove ? "API key removed." : "API key saved.");
    });
  }

  function testProvider(id: ProviderId) {
    void action(`${id}-test`, async () => {
      const result = await request<{ ok: boolean; sample?: string; error?: string }>(`/api/providers/${id}/test`, { method: "POST" });
      if (!result.ok) throw new Error(result.error || "Connection test failed.");
      setNotice(`Connection successful${result.sample ? `: ${result.sample}` : "."}`);
      await loadProviders();
    });
  }

  return (
    <main className="container" style={{ maxWidth: 880 }}>
      <header className="page-head">
        <div><h1>Settings</h1><p className="muted">Providers, interview defaults and voice. Stored locally{dataDir ? <> in <code>{dataDir}</code></> : null}.</p></div>
      </header>
      {(notice || queryNotice) && <div role="status" className="notice"><span className="dot on" aria-hidden="true" />{notice || queryNotice}</div>}
      {(error || queryError) && <p role="alert" className="error">{error || queryError}</p>}

      <section className="stack" aria-labelledby="providers-heading" style={{ gap: 12 }}>
        <header><h2 id="providers-heading">Providers</h2><p className="muted small">Sign in with a subscription, use a local CLI login, or paste an API key. Keys are stored on this machine only.</p></header>
        {providers.length === 0 && <p className="muted">Loading provider status…</p>}
        <ul className="list">
          {providers.map((provider) => (
            <li className="provider" key={provider.id}>
              <div style={{ minWidth: 0 }}>
                <div className="row" style={{ gap: 8 }}><span className={`dot${provider.available ? " on" : ""}`} aria-hidden="true" /><h3 style={{ margin: 0 }}>{provider.label}</h3><span className="muted small">{provider.available ? "Connected" : "Not connected"}</span></div>
                <p className="muted small" style={{ marginTop: 2 }}>{provider.detail}{provider.account && <> · <span className="mono">{provider.account}</span></>}{provider.keyHint && <> · key <span className="mono">…{provider.keyHint}</span></>}</p>
              </div>
              <div className="row" style={{ justifyContent: "flex-end" }}>
                {provider.id === "chatgpt" && provider.source !== "login" && <a className="button" href="/api/auth/chatgpt/start">Sign in</a>}
                {provider.id === "openrouter" && <a className="button secondary" href="/api/auth/openrouter/start">Connect with OAuth</a>}
                <button className="button secondary" type="button" disabled={!!busy} onClick={() => testProvider(provider.id)}>{busy === `${provider.id}-test` ? "Testing…" : "Test"}</button>
                {provider.id === "chatgpt" && provider.source === "login" && <button className="button secondary" type="button" disabled={!!busy} onClick={() => void action("chatgpt-logout", async () => { await request("/api/auth/chatgpt/logout", { method: "POST" }); await loadProviders(); setNotice("ChatGPT disconnected."); })}>Sign out</button>}
              </div>
              {keyProviders[provider.id] && <form className="key-form" onSubmit={(event) => { event.preventDefault(); changeKey(provider.id, false); }}>
                <label className="sr-only" htmlFor={`${provider.id}-key`}>{provider.label} API key</label>
                <input id={`${provider.id}-key`} type="password" autoComplete="off" value={keys[provider.id] || ""} onChange={(event) => setKeys((previous) => ({ ...previous, [provider.id]: event.target.value }))} placeholder={provider.source === "stored" ? "Replace saved API key" : "Paste API key"} />
                <button className="button secondary" type="submit" disabled={!!busy || !keys[provider.id]?.trim()}>Save key</button>
                {provider.source === "stored" && <button className="button danger" type="button" disabled={!!busy} onClick={() => changeKey(provider.id, true)}>Remove key</button>}
              </form>}
            </li>
          ))}
        </ul>
      </section>

      {settings ? <form className="stack" onSubmit={saveSettings} style={{ gap: 0 }}>
        <section className="section" aria-labelledby="defaults-heading">
          <header><h2 id="defaults-heading">Interview defaults</h2><p className="muted small">Prefilled when you start an interview; each one can override them.</p></header>
          <div className="panel grid">
            <label className="field">Provider<select value={settings.defaultProvider || ""} onChange={(event) => { setModels([]); setModelError(""); setSettings({ ...settings, defaultProvider: (event.target.value || null) as ProviderId | null, defaultModel: null }); }}><option value="">Choose a provider</option>{providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.label}</option>)}</select></label>
            <label className="field">Model<select value={settings.defaultModel || ""} disabled={!settings.defaultProvider} onChange={(event) => setSettings({ ...settings, defaultModel: event.target.value || null })}><option value="">Provider default</option>{settings.defaultModel && !models.some((model) => model.id === settings.defaultModel) && <option value={settings.defaultModel}>{settings.defaultModel}</option>}{models.map((model) => <option key={model.id} value={model.id}>{model.label}</option>)}</select></label>
            <label className="field">Role<select value={settings.role} onChange={(event) => { const role = event.target.value as Settings["role"]; setSettings({ ...settings, role, level: normalizeLevel(role, settings.level) }); }}>{ROLE_IDS.map((id) => <option key={id} value={id}>{ROLES[id].label}</option>)}</select></label>
            <label className="field">Level<select value={normalizeLevel(settings.role, settings.level)} onChange={(event) => setSettings({ ...settings, level: event.target.value as Settings["level"] })}>{levelOptions(settings.role).map(({ id, label, ladder }) => <option key={id} value={id}>{`${label} (${ladder})`}</option>)}</select></label>
            <label className="field">Interviewer intensity<select value={settings.intensity} onChange={(event) => setSettings({ ...settings, intensity: event.target.value as Settings["intensity"] })}>{INTENSITY_IDS.map((id) => <option key={id} value={id}>{INTENSITIES[id].label}</option>)}</select></label>
            <label className="field">Language<select value={settings.language} onChange={(event) => setSettings({ ...settings, language: event.target.value as Settings["language"] })}>{LANGUAGE_IDS.map((id) => <option key={id} value={id}>{LANGUAGES[id].label}</option>)}</select></label>
            <label className="field">Duration (minutes)<input type="number" min={15} max={90} required value={settings.durationMin} onChange={(event) => setSettings({ ...settings, durationMin: Number(event.target.value) })} /></label>
            <label className="field">Hint limit<input type="number" min={0} max={10} required value={settings.hintLimit} onChange={(event) => setSettings({ ...settings, hintLimit: Number(event.target.value) })} /></label>
          </div>
          {modelError && <p className="error" role="alert">Could not load models: {modelError}</p>}
        </section>

        <section className="section" aria-labelledby="voice-heading">
          <header><h2 id="voice-heading">Voice</h2><p className="muted small">Uses the browser&apos;s speech voices; the most natural one for the interview language is picked automatically. On macOS, Premium and Enhanced voices sound far less robotic: System Settings → Accessibility → Spoken Content → System voice → Manage voices, then reload. In Chrome, the &quot;Google&quot; voices are also good.</p></header>
          <div className="panel stack">
            {(() => {
              const locale = LANGUAGES[settings.language].speechLocale;
              const ranked = voices.filter((voice) => voiceScore(voice, locale) > -Infinity).sort((a, b) => voiceScore(b, locale) - voiceScore(a, locale));
              const chosen = pickVoice(voices, locale, settings.voice.voiceURI);
              return <div className="row" style={{ alignItems: "end", gap: 8 }}>
                <label className="field" style={{ flex: "1 1 280px" }}>Voice for {LANGUAGES[settings.language].label}<select value={settings.voice.voiceURI && ranked.some((voice) => voice.voiceURI === settings.voice.voiceURI) ? settings.voice.voiceURI : ""} onChange={(event) => setSettings({ ...settings, voice: { ...settings.voice, voiceURI: event.target.value || null } })}><option value="">Automatic{ranked[0] ? ` (${ranked[0].name})` : ""}</option>{ranked.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}</select></label>
                <button type="button" className="button secondary" disabled={!ranked.length} onClick={() => { const sample = new SpeechSynthesisUtterance(PREVIEW[settings.language]); sample.lang = locale; if (chosen) sample.voice = chosen; window.speechSynthesis.cancel(); window.speechSynthesis.speak(sample); }}>Preview</button>
              </div>;
            })()}
            <label className="field" style={{ maxWidth: 280 }}>Pause before sending (seconds)<input type="number" min={1.5} max={15} step={0.5} required value={settings.voice.pauseSeconds} onChange={(event) => setSettings({ ...settings, voice: { ...settings.voice, pauseSeconds: Number(event.target.value) } })} /><span className="hint">Silence that ends your spoken answer. Raise it if you pause to think.</span></label>
            <div className="stack" style={{ gap: 8 }}>
              <label className="small"><input type="checkbox" checked={settings.voice.autoSpeak} onChange={(event) => setSettings({ ...settings, voice: { ...settings.voice, autoSpeak: event.target.checked } })} />Read interviewer responses aloud</label>
              <label className="small"><input type="checkbox" checked={settings.voice.autoSendAfterSpeech} onChange={(event) => setSettings({ ...settings, voice: { ...settings.voice, autoSendAfterSpeech: event.target.checked } })} />Send automatically after speech</label>
            </div>
          </div>
        </section>
        <div style={{ marginTop: 16 }}><button className="button" type="submit" disabled={!!busy}>{busy === "settings" ? "Saving…" : "Save settings"}</button></div>
      </form> : <p className="muted">Loading settings…</p>}

      <section className="section" aria-labelledby="data-heading">
        <header><h2 id="data-heading">Data</h2></header>
        <div className="panel row" style={{ justifyContent: "space-between" }}>
          <p className="small" style={{ margin: 0 }}>Delete every saved interview and report. Settings and connections stay.</p>
          <button className="button danger" type="button" disabled={!!busy} onClick={() => { if (window.confirm("Permanently delete all interview history? This cannot be undone.")) void action("history", async () => { await request("/api/interviews", { method: "DELETE" }); setNotice("Interview history deleted."); }); }}>{busy === "history" ? "Deleting…" : "Delete history"}</button>
        </div>
      </section>
    </main>
  );
}
