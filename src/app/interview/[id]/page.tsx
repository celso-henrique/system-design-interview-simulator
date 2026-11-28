"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LANGUAGES, profileLabel } from "@/lib/interview/profile";
import { formatClock, getPhase, PHASES } from "@/lib/interview/timeline";
import type { EndReason, InterviewRecord, Message, Scene, TurnStreamEvent } from "@/lib/interview/types";
import { sentenceBoundary, useSpeech } from "@/lib/speech/useSpeech";
import { DEFAULT_PAUSE_SECONDS } from "@/lib/speech/voices";
import type { Settings } from "@/lib/store/settings";
import { ArrowUp, AudioLines, Keyboard, Lightbulb, Mic, Volume2 } from "lucide-react";

const Whiteboard = dynamic(() => import("@/components/canvas/Whiteboard"), {
  ssr: false,
  loading: () => <p className="muted">Loading whiteboard…</p>,
});

type TurnKind = "start" | "message" | "hint_request";
type VoiceSettings = Settings["voice"];
type LiveInterview = InterviewRecord & { problemTitle: string; problemPrompt: string };
const defaultVoice: VoiceSettings = { autoSpeak: false, autoSendAfterSpeech: false, voiceURI: null, pauseSeconds: DEFAULT_PAUSE_SECONDS };
const joinSpeech = (before: string, spoken: string) => [before.trim(), spoken].filter(Boolean).join(" ");

async function responseError(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "error" in body && typeof body.error === "string") return body.error;
    if (body && typeof body === "object" && "message" in body && typeof body.message === "string") return body.message;
  } catch { /* The server may return a non-JSON error. */ }
  return `Request failed (${response.status}).`;
}

export default function InterviewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [interview, setInterview] = useState<LiveInterview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [partial, setPartial] = useState("");
  const [ending, setEnding] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [voice, setVoice] = useState<VoiceSettings>(defaultVoice);
  const [conversation, setConversation] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const warnedHalf = useRef(false);
  const warnedFive = useRef(false);
  const scene = useRef<Scene | undefined>(undefined);
  const saveTimer = useRef<NodeJS.Timeout | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const dirty = useRef(false);
  const started = useRef(false);
  const busy = useRef(false);
  const endingRef = useRef(false);
  const timeoutAttempted = useRef(false);
  const turnRef = useRef<(kind: TurnKind, text?: string) => Promise<void>>(async () => {});
  const draftRef = useRef(draft);
  const interviewRef = useRef(interview);
  const voiceRef = useRef(voice);
  const conversationRef = useRef(conversation);
  /** Draft text that existed before the microphone started; speech is appended to it. */
  const draftBeforeSpeech = useRef("");
  const listenRef = useRef<() => void>(() => {});
  const chatLog = useRef<HTMLDivElement>(null);
  const speech = useSpeech(interview ? LANGUAGES[interview.language].speechLocale : "en-US", useMemo(() => ({
    onInterim: (text: string) => setDraft(joinSpeech(draftBeforeSpeech.current, text)),
    onEnd: (text: string, fatal: boolean) => {
      const combined = joinSpeech(draftBeforeSpeech.current, text);
      setDraft(combined);
      if (fatal) { setConversation(false); return; }
      if (text && (conversationRef.current || voiceRef.current.autoSendAfterSpeech)) void turnRef.current("message", combined);
      else if (!text && conversationRef.current) setTimeout(() => listenRef.current(), 250);
    },
    onSpeechEnd: () => { if (conversationRef.current) listenRef.current(); },
  }), []), voice.pauseSeconds);
  const { stopSpeaking, enqueue: enqueueSpeech, isSpeaking, cancel: cancelListening, start: startListening } = speech;
  useEffect(() => {
    draftRef.current = draft;
    interviewRef.current = interview;
    voiceRef.current = voice;
    conversationRef.current = conversation;
  }, [draft, interview, voice, conversation]);
  const base = `/api/interviews/${encodeURIComponent(id)}`;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch(base, { cache: "no-store" });
        if (!response.ok) throw new Error(await responseError(response));
        const record: LiveInterview = await response.json();
        if (!active) return;
        scene.current = record.scene;
        setInterview(record);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load interview.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    void fetch("/api/settings").then((response) => response.ok ? response.json() : null).then((data) => {
      if (active && data?.settings?.voice) setVoice(data.settings.voice);
    }).catch(() => {});
    return () => { active = false; };
  }, [base]);

  useEffect(() => {
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (!interview || interview.status !== "in_progress") return;
      const remaining = Date.parse(interview.endsAt) - current;
      const duration = Date.parse(interview.endsAt) - Date.parse(interview.startedAt);
      if (remaining <= duration / 2 && !warnedHalf.current) {
        warnedHalf.current = true;
        setNotice("Half of your interview time has passed.");
      }
      if (remaining <= 5 * 60_000 && !warnedFive.current) {
        warnedFive.current = true;
        setNotice("Five minutes remaining.");
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [interview]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (confirmEnd && !element.open) element.showModal();
    else if (!confirmEnd && element.open) element.close();
  }, [confirmEnd, loading]);

  const saveScene = useCallback(() => {
    clearTimeout(saveTimer.current ?? undefined);
    saveTimer.current = null;
    if (!dirty.current || !scene.current) return saveQueue.current;
    const snapshot = scene.current;
    dirty.current = false;
    saveQueue.current = saveQueue.current.catch(() => {}).then(async () => {
      const response = await fetch(`${base}/scene`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(snapshot),
      });
      if (!response.ok) throw new Error(await responseError(response));
      setSaveError("");
    }).catch((err) => {
      dirty.current = true;
      setSaveError(err instanceof Error ? err.message : "Could not save whiteboard.");
      throw err;
    });
    return saveQueue.current;
  }, [base]);

  const onSceneChange = useCallback((next: Scene) => {
    const serialized = JSON.stringify(next);
    if (serialized === JSON.stringify(scene.current)) return;
    scene.current = next;
    dirty.current = true;
    clearTimeout(saveTimer.current ?? undefined);
    saveTimer.current = setTimeout(() => { void saveScene().catch(() => {}); }, 3000);
  }, [saveScene]);

  useEffect(() => () => {
    clearTimeout(saveTimer.current ?? undefined);
    if (dirty.current) void saveScene().catch(() => {});
  }, [saveScene]);

  const turn = useCallback(async (kind: TurnKind, text?: string) => {
    const current = interviewRef.current;
    const content = text?.trim() ?? "";
    if (!current || current.status !== "in_progress" || busy.current || endingRef.current || (kind === "message" && !content)) return;
    busy.current = true;
    cancelListening();
    stopSpeaking();
    setStreaming(true);
    setError("");
    setPartial("");
    const optimisticId = `pending-${Date.now()}`;
    if (kind === "message") {
      setDraft("");
      const candidate: Message = { id: optimisticId, role: "candidate", content, at: new Date().toISOString() };
      setInterview((record) => record ? { ...record, messages: [...record.messages, candidate] } : record);
    }
    // Speak the reply sentence by sentence while it streams, so the interviewer starts talking sooner.
    const speakAloud = voiceRef.current.autoSpeak || conversationRef.current;
    let full = "";
    let spoken = 0;
    let succeeded = false;
    let completed: Message | undefined;
    try {
      // The server reads the whiteboard from the saved scene, so flush pending edits first.
      await saveScene().catch(() => {});
      const response = await fetch(`${base}/messages`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, ...(kind === "message" ? { text: content } : {}) }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      if (!response.body) throw new Error("The interviewer returned an empty stream.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const consume = (line: string) => {
        if (!line.trim()) return;
        const event: TurnStreamEvent = JSON.parse(line);
        if (event.t === "delta") {
          full += event.v;
          setPartial(full);
          if (speakAloud) {
            const end = sentenceBoundary(full, spoken);
            if (end > spoken) { enqueueSpeech(full.slice(spoken, end), voiceRef.current.voiceURI); spoken = end; }
          }
        }
        else if (event.t === "done") completed = event.message;
        else if (event.t === "error") throw new Error(event.message);
      };
      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        lines.forEach(consume);
        if (done) break;
      }
      if (buffer.trim()) consume(buffer);
      if (!completed) throw new Error("The interviewer response ended before it was saved.");
      const answer: Message = completed;
      setPartial("");
      setInterview((record) => record ? {
        ...record,
        hintsUsed: record.hintsUsed + (kind === "hint_request" ? 1 : 0),
        messages: [...record.messages, answer],
      } : record);
      if (speakAloud) enqueueSpeech(answer.content.slice(spoken), voiceRef.current.voiceURI);
      succeeded = true;
      // Refresh server-authored candidate and hint messages without disturbing the canvas.
      try {
        const updated = await fetch(base, { cache: "no-store" });
        if (updated.ok) setInterview(await updated.json());
      } catch { /* The completed turn remains visible and will reload on refresh. */ }
    } catch (err) {
      setPartial("");
      if (kind === "message") {
        setInterview((record) => record ? { ...record, messages: record.messages.filter((message) => message.id !== optimisticId) } : record);
        setDraft((existing) => existing ? `${content}\n${existing}` : content);
      }
      setError(err instanceof Error ? err.message : "Could not send your response.");
    } finally {
      busy.current = false;
      setStreaming(false);
    }
    // In conversation mode the microphone reopens once the interviewer stops talking (see onSpeechEnd).
    if (succeeded && conversationRef.current && !isSpeaking()) listenRef.current();
  }, [base, cancelListening, enqueueSpeech, isSpeaking, saveScene, stopSpeaking]);
  useEffect(() => { turnRef.current = turn; }, [turn]);

  const listen = useCallback(() => {
    const current = interviewRef.current;
    if (!current || current.status !== "in_progress" || busy.current || endingRef.current) return;
    draftBeforeSpeech.current = draftRef.current;
    startListening();
  }, [startListening]);
  useEffect(() => { listenRef.current = listen; }, [listen]);

  // Keep the newest message in view, including the streaming reply and the live transcript.
  const liveTranscript = conversation && speech.listening ? draft : "";
  useEffect(() => {
    chatLog.current?.scrollTo({ top: chatLog.current.scrollHeight });
  }, [interview?.messages.length, partial, liveTranscript]);

  useEffect(() => {
    if (interview && interview.status === "in_progress" && interview.messages.length === 0 && !started.current) {
      started.current = true;
      void turn("start");
    }
  }, [interview, turn]);

  const endInterview = useCallback(async (reason: EndReason) => {
    if (endingRef.current) return;
    endingRef.current = true;
    setEnding(true);
    setError("");
    stopSpeaking();
    cancelListening();
    setConversation(false);
    try {
      await saveScene();
      const response = await fetch(`${base}/end`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      router.push(`/interview/${encodeURIComponent(id)}/report`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not end interview.");
      endingRef.current = false;
      setEnding(false);
    }
  }, [base, cancelListening, id, router, saveScene, stopSpeaking]);

  const toggleConversation = () => {
    const next = !conversation;
    conversationRef.current = next;
    setConversation(next);
    if (next) { if (!busy.current && !isSpeaking()) listen(); }
    else { speech.stop(); stopSpeaking(); }
  };

  useEffect(() => {
    if (interview && interview.status === "in_progress" && now >= Date.parse(interview.endsAt) && !busy.current && !endingRef.current && !timeoutAttempted.current) {
      timeoutAttempted.current = true;
      void endInterview("timeout");
    }
  }, [interview, now, streaming, endInterview]);

  if (loading) return <main className="container"><p>Loading interview…</p></main>;
  if (!interview) return <main className="container stack"><p className="error" role="alert">{error || "Interview not found."}</p><Link href="/">Return home</Link></main>;
  if (interview.status !== "in_progress") return <main className="container stack"><h1>Interview ended</h1><p>Your interview is {interview.status.replaceAll("_", " ")}.</p><Link className="button" href={`/interview/${encodeURIComponent(id)}/report`}>View report</Link></main>;

  const duration = Date.parse(interview.endsAt) - Date.parse(interview.startedAt);
  const elapsed = Math.max(0, now - Date.parse(interview.startedAt));
  const phase = getPhase(elapsed, duration).phase;
  const remaining = Math.max(0, Date.parse(interview.endsAt) - now);
  const disabled = streaming || ending || remaining <= 0;
  const hintsLeft = Math.max(0, interview.hintLimit - interview.hintsUsed);

  return (
    <main className="container stack" style={{ maxWidth: 1600 }}>
      <header className="row" style={{ justifyContent: "space-between", alignItems: "start", flexWrap: "wrap", gap: 16 }}>
        <div><p className="eyebrow">Live interview / {interview.problemId}</p><h1>{interview.problemTitle}</h1><p>{interview.problemPrompt}</p><p className="muted">{profileLabel(interview)} · {interview.durationMin} minutes</p></div>
        <div className="row" style={{ alignItems: "center", gap: 16 }}><div><span className="eyebrow">Time remaining</span><div aria-live="off" style={{ fontSize: "2rem", fontVariantNumeric: "tabular-nums", fontWeight: 700, color: remaining <= duration * 0.1 ? "#c02d2d" : remaining <= duration * 0.25 ? "#a96100" : undefined }}>{formatClock(remaining)}</div></div><button className="button secondary" disabled={ending || streaming} onClick={() => setConfirmEnd(true)}>{ending ? "Ending…" : "End interview"}</button></div>
      </header>
      <nav aria-label="Interview phases" className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        {PHASES.map((item, index) => <span key={item.id} className="badge" aria-current={item.id === phase.id ? "step" : undefined} style={{ opacity: item.id === phase.id ? 1 : 0.55 }}>{String(index + 1).padStart(2, "0")} · {item.label}</span>)}
      </nav>
      {error && <div className="error" role="alert">{error}{interview.messages.length === 0 && !streaming && <button className="button secondary" onClick={() => void turn("start")}>Retry opening</button>}{remaining <= 0 && !ending && <button className="button secondary" onClick={() => void endInterview("timeout")}>Retry ending</button>}</div>}
      {notice && <div role="status" className="card row" style={{ justifyContent: "space-between" }}>{notice}<button type="button" className="button secondary" onClick={() => setNotice("")}>Dismiss</button></div>}
      <dialog ref={dialog} aria-labelledby="end-title" aria-describedby="end-description" onCancel={() => setConfirmEnd(false)} onClose={() => setConfirmEnd(false)} className="card">
        <h2 id="end-title">End interview?</h2><p id="end-description">Your interview will end and your report will be generated.</p>
        <div className="row"><button className="button secondary" type="button" onClick={() => setConfirmEnd(false)}>Cancel</button><button className="button" type="button" onClick={() => { setConfirmEnd(false); void endInterview("candidate_ended"); }}>Confirm end interview</button></div>
      </dialog>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "start", gap: 20 }}>
        <section className="card stack" aria-label="Design whiteboard" style={{ flex: "1 1 500px", minWidth: 0 }}><div><p className="eyebrow">Working space</p><h2>Whiteboard</h2><p className="muted">Sketch your design. Once you draw something, the interviewer sees it with each response. It saves automatically.</p></div>{saveError && <p className="error" role="alert">Whiteboard not saved: {saveError} <button className="button secondary" onClick={() => void saveScene().catch(() => {})}>Retry save</button></p>}<Whiteboard initialScene={interview.scene} onChange={onSceneChange} readOnly={ending} /></section>
        <section className="card stack" aria-label="Interview conversation" style={{ flex: "0 1 400px", width: "min(100%, 400px)", minWidth: 0 }}>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}><div><p className="eyebrow">Conversation</p><h2>Interviewer</h2></div><span className="badge">{phase.label}</span></div>
          <div ref={chatLog} className="chat-log" aria-live="polite" aria-relevant="additions">
            {interview.messages.map((message) => message.kind === "hint_request"
              ? <p key={message.id} className="chat-note"><Lightbulb size={13} /> You asked for a hint</p>
              : message.role === "candidate"
                ? <article key={message.id} className="msg you"><span className="sr-only">You: </span>{message.content}</article>
                : <article key={message.id} className="msg ai"><span className="sr-only">Interviewer: </span>{message.content}{!conversation && speech.speakingSupported && <div className="msg-actions"><button type="button" className="icon-button small" title="Read aloud" aria-label="Read aloud" onClick={() => speech.speak(message.content, voice.voiceURI)}><Volume2 size={15} /></button></div>}</article>)}
            {liveTranscript && <article className="msg you pending" aria-hidden="true">{liveTranscript}</article>}
            {streaming && <article className="msg ai"><span className="sr-only">Interviewer: </span>{partial || <span className="typing" aria-label="Thinking"><i /><i /><i /></span>}</article>}
          </div>
          {conversation ? <div className="voice-panel">
            <button type="button" className={`voice-orb${speech.listening ? " listening" : speech.speaking ? " speaking" : ""}`} disabled={streaming || ending} aria-label={speech.speaking ? "Interrupt the interviewer" : speech.listening ? "Send now" : "Start talking"} onClick={() => { if (speech.speaking) { stopSpeaking(); listen(); } else if (speech.listening) speech.stop(); else listen(); }}>{speech.speaking ? <AudioLines size={32} /> : <Mic size={32} />}</button>
            <p role="status" className="muted" style={{ margin: 0, textAlign: "center", fontSize: ".85rem" }}>{streaming ? "Interviewer is thinking…" : speech.speaking ? "Interviewer is speaking · tap to interrupt" : speech.listening ? `Listening · pause ${voice.pauseSeconds}s or tap to send` : "Tap to talk"}</p>
            <div className="row" style={{ gap: 8, justifyContent: "center" }}>
              <button className="pill" type="button" aria-label={`Hint (${hintsLeft} left)`} disabled={disabled || hintsLeft === 0} onClick={() => void turn("hint_request")}><Lightbulb size={15} /> Hint · {hintsLeft}</button>
              <button className="pill" type="button" onClick={toggleConversation}><Keyboard size={15} /> Type instead</button>
            </div>
            {speech.error && <p className="error" role="alert">{speech.error}</p>}
          </div> : <form className="composer" onSubmit={(event) => { event.preventDefault(); void turn("message", draft); }}>
            <label htmlFor="answer" className="sr-only">Message</label>
            <textarea id="answer" rows={1} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (!disabled && draft.trim()) void turn("message", draft); } }} disabled={disabled} placeholder={speech.listening ? "Listening…" : "Reply to the interviewer"} />
            <div className="composer-bar">
              <button className="pill" type="button" title="Ask the interviewer for a nudge" aria-label={`Hint (${hintsLeft} left)`} disabled={disabled || hintsLeft === 0} onClick={() => void turn("hint_request")}><Lightbulb size={15} /> Hint · {hintsLeft}</button>
              <span style={{ flex: 1 }} />
              {speech.supported && <button className={`icon-button${speech.listening ? " active" : ""}`} type="button" title={speech.listening ? "Stop dictation" : "Dictate"} aria-label={speech.listening ? "Stop microphone" : "Microphone"} aria-pressed={speech.listening} disabled={disabled} onClick={speech.listening ? speech.stop : listen}><Mic size={18} /></button>}
              {draft.trim() || !speech.supported || !speech.speakingSupported
                ? <button className="send-button" type="submit" title="Send (Enter)" aria-label="Send response" disabled={disabled || !draft.trim()}><ArrowUp size={18} /></button>
                : <button className="send-button" type="button" title="Voice mode: talk hands-free" aria-label="Conversation mode" disabled={ending} onClick={toggleConversation}><AudioLines size={18} /></button>}
            </div>
            {speech.error && <p className="error" role="alert" style={{ margin: 0 }}>{speech.error}</p>}
          </form>}
        </section>
      </div>
    </main>
  );
}
