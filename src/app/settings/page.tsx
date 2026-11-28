"use client";

import Link from "next/link";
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
    <main className="container stack">
      <header className="stack">
        <Link href="/" className="muted">← Back to dashboard</Link>
        <div><p className="eyebrow">Your workspace</p><h1>Settings</h1><p className="muted">Connect an interviewer and make each practice session your own.</p></div>
      </header>
      {(notice || queryNotice) && <p role="status" className="badge">{notice || queryNotice}</p>}
      {(error || queryError) && <p role="alert" className="error">{error || queryError}</p>}

      <section className="stack" aria-labelledby="providers-heading">
        <div><p className="eyebrow">01 / Connections</p><h2 id="providers-heading">Interview providers</h2><p className="muted">Use a subscription, an API key, or a locally configured provider.</p></div>
        {providers.length === 0 && <p className="muted">Provider status is unavailable or loading.</p>}
        <div className="grid">
          {providers.map((provider) => (
            <article className="card stack" key={provider.id}>
              <div className="row"><h3>{provider.label}</h3><span className="badge">{provider.available ? "Connected" : "Not connected"}</span></div>
              <p className="muted">{provider.detail}</p>
              {provider.account && <p className="muted">Account: {provider.account}</p>}
              {provider.keyHint && <p className="muted">Key ending in {provider.keyHint}</p>}
              <div className="row">
                {provider.id === "chatgpt" && <a className="button secondary" href="/api/auth/chatgpt/start">Connect ChatGPT</a>}
                {provider.id === "openrouter" && <a className="button secondary" href="/api/auth/openrouter/start">Connect OpenRouter</a>}
                <button className="button secondary" type="button" disabled={!!busy} onClick={() => testProvider(provider.id)}>{busy === `${provider.id}-test` ? "Testing…" : "Test connection"}</button>
                {provider.id === "chatgpt" && provider.source === "login" && <button className="button secondary" type="button" disabled={!!busy} onClick={() => void action("chatgpt-logout", async () => { await request("/api/auth/chatgpt/logout", { method: "POST" }); await loadProviders(); setNotice("ChatGPT disconnected."); })}>Disconnect</button>}
              </div>
              {keyProviders[provider.id] && <form className="stack" onSubmit={(event) => { event.preventDefault(); changeKey(provider.id, false); }}>
                <label className="field">{provider.label} API key<input type="password" autoComplete="off" value={keys[provider.id] || ""} onChange={(event) => setKeys((previous) => ({ ...previous, [provider.id]: event.target.value }))} placeholder="Enter an API key" /></label>
                <div className="row"><button className="button secondary" type="submit" disabled={!!busy || !keys[provider.id]?.trim()}>Save key</button><button className="button secondary" type="button" disabled={!!busy || provider.source !== "stored"} onClick={() => changeKey(provider.id, true)}>Remove saved key</button></div>
              </form>}
            </article>
          ))}
        </div>
      </section>

      <section className="stack" aria-labelledby="defaults-heading">
        <div><p className="eyebrow">02 / Preferences</p><h2 id="defaults-heading">Session defaults</h2><p className="muted">These are starting points; you can adjust them for each interview.</p></div>
        {settings ? <form className="card stack" onSubmit={saveSettings}>
          <div className="grid">
            <label className="field">Default provider<select value={settings.defaultProvider || ""} onChange={(event) => { setModels([]); setModelError(""); setSettings({ ...settings, defaultProvider: (event.target.value || null) as ProviderId | null, defaultModel: null }); }}><option value="">Choose a provider</option>{providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.label}</option>)}</select></label>
            <label className="field">Default model<select value={settings.defaultModel || ""} disabled={!settings.defaultProvider} onChange={(event) => setSettings({ ...settings, defaultModel: event.target.value || null })}><option value="">Provider default</option>{settings.defaultModel && !models.some((model) => model.id === settings.defaultModel) && <option value={settings.defaultModel}>{settings.defaultModel}</option>}{models.map((model) => <option key={model.id} value={model.id}>{model.label}</option>)}</select></label>
            <label className="field">Role<select value={settings.role} onChange={(event) => { const role = event.target.value as Settings["role"]; setSettings({ ...settings, role, level: normalizeLevel(role, settings.level) }); }}>{ROLE_IDS.map((id) => <option key={id} value={id}>{ROLES[id].label}</option>)}</select></label>
            <label className="field">Level<select value={normalizeLevel(settings.role, settings.level)} onChange={(event) => setSettings({ ...settings, level: event.target.value as Settings["level"] })}>{levelOptions(settings.role).map(({ id, label, ladder }) => <option key={id} value={id}>{`${label} (${ladder})`}</option>)}</select></label>
            <label className="field">Interviewer intensity<select value={settings.intensity} onChange={(event) => setSettings({ ...settings, intensity: event.target.value as Settings["intensity"] })}>{INTENSITY_IDS.map((id) => <option key={id} value={id}>{INTENSITIES[id].label}</option>)}</select></label>
            <label className="field">Language<select value={settings.language} onChange={(event) => setSettings({ ...settings, language: event.target.value as Settings["language"] })}>{LANGUAGE_IDS.map((id) => <option key={id} value={id}>{LANGUAGES[id].label}</option>)}</select></label>
            <label className="field">Duration in minutes<input type="number" min={15} max={90} required value={settings.durationMin} onChange={(event) => setSettings({ ...settings, durationMin: Number(event.target.value) })} /></label>
            <label className="field">Hint limit<input type="number" min={0} max={10} required value={settings.hintLimit} onChange={(event) => setSettings({ ...settings, hintLimit: Number(event.target.value) })} /></label>
          </div>
          {modelError && <p className="error" role="alert">Could not load models: {modelError}</p>}
          <div><p className="eyebrow">Voice</p><h3>Speak naturally</h3><p className="muted">Replies are read with your browser&apos;s voices. The most natural one for the interview language is picked automatically. For a less robotic voice on macOS, download a Premium or Enhanced voice in System Settings → Accessibility → Spoken Content → System voice → Manage voices, then reload this page. In Chrome, the &quot;Google&quot; voices also sound more natural.</p></div>
          {(() => {
            const locale = LANGUAGES[settings.language].speechLocale;
            const ranked = voices.filter((voice) => voiceScore(voice, locale) > -Infinity).sort((a, b) => voiceScore(b, locale) - voiceScore(a, locale));
            const chosen = pickVoice(voices, locale, settings.voice.voiceURI);
            return <div className="row" style={{ alignItems: "end", gap: 8, flexWrap: "wrap" }}>
              <label className="field" style={{ flex: "1 1 280px" }}>Voice for {LANGUAGES[settings.language].label}<select value={settings.voice.voiceURI && ranked.some((voice) => voice.voiceURI === settings.voice.voiceURI) ? settings.voice.voiceURI : ""} onChange={(event) => setSettings({ ...settings, voice: { ...settings.voice, voiceURI: event.target.value || null } })}><option value="">Automatic{ranked[0] ? ` (${ranked[0].name})` : ""}</option>{ranked.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}</select></label>
              <button type="button" className="button secondary" disabled={!ranked.length} onClick={() => { const sample = new SpeechSynthesisUtterance(PREVIEW[settings.language]); sample.lang = locale; if (chosen) sample.voice = chosen; window.speechSynthesis.cancel(); window.speechSynthesis.speak(sample); }}>Preview</button>
            </div>;
          })()}
          <label className="field">Pause before your answer is sent (seconds)<input type="number" min={1.5} max={15} step={0.5} required value={settings.voice.pauseSeconds} onChange={(event) => setSettings({ ...settings, voice: { ...settings.voice, pauseSeconds: Number(event.target.value) } })} /><span className="muted" style={{ fontWeight: 400 }}>How long you can stay silent to think before the microphone stops. Longer pauses suit thinking out loud.</span></label>
          <label><input type="checkbox" checked={settings.voice.autoSpeak} onChange={(event) => setSettings({ ...settings, voice: { ...settings.voice, autoSpeak: event.target.checked } })} /> Read interviewer responses aloud</label>
          <label><input type="checkbox" checked={settings.voice.autoSendAfterSpeech} onChange={(event) => setSettings({ ...settings, voice: { ...settings.voice, autoSendAfterSpeech: event.target.checked } })} /> Send automatically after speech</label>
          <div><button className="button" type="submit" disabled={!!busy}>{busy === "settings" ? "Saving…" : "Save preferences"}</button></div>
        </form> : <p className="muted">Loading preferences…</p>}
      </section>

      <section className="card stack" aria-labelledby="data-heading">
        <div><p className="eyebrow">03 / Your data</p><h2 id="data-heading">Interview history</h2><p className="muted">Permanently delete your saved interviews and evaluations. Your settings and connections will be kept.</p>{dataDir && <p className="muted">Local data: {dataDir}</p>}</div>
        <div><button className="button secondary" type="button" disabled={!!busy} onClick={() => { if (window.confirm("Permanently delete all interview history? This cannot be undone.")) void action("history", async () => { await request("/api/interviews", { method: "DELETE" }); setNotice("Interview history deleted."); }); }}>{busy === "history" ? "Deleting…" : "Delete interview history"}</button></div>
      </section>
    </main>
  );
}
