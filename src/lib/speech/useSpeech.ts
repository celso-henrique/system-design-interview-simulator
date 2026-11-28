"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DEFAULT_PAUSE_SECONDS, pickVoice } from "./voices";

type RecognitionResult = { isFinal: boolean; [index: number]: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionConstructor = new () => Recognition;
type SpeechWindow = Window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };

export type SpeechHandlers = {
  /** Live transcript of the current utterance (final + interim words). */
  onInterim?: (text: string) => void;
  /** Recognition stopped. `text` is the final transcript (may be empty); `fatal` means listening cannot continue (e.g. mic permission denied). */
  onEnd?: (text: string, fatal: boolean) => void;
  /** Every queued utterance finished playing. */
  onSpeechEnd?: () => void;
};

/** Errors that only mean "nothing was said" or "we stopped it"; not shown to the user. */
const BENIGN_ERRORS: Record<string, true> = { "no-speech": true, aborted: true };
const FATAL_ERRORS: Record<string, true> = { "not-allowed": true, "service-not-allowed": true, "audio-capture": true };

const subscribe = () => () => {};
const unsupported = () => false;
const hasRecognition = () => {
  const browser = window as SpeechWindow;
  return Boolean(browser.SpeechRecognition || browser.webkitSpeechRecognition);
};
const hasSynthesis = () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

/** `pauseSeconds`: silence after the last recognized word that ends listening. */
export function useSpeech(locale: string, handlers: SpeechHandlers, pauseSeconds = DEFAULT_PAUSE_SECONDS) {
  const supported = useSyncExternalStore(subscribe, hasRecognition, unsupported);
  const speakingSupported = useSyncExternalStore(subscribe, hasSynthesis, unsupported);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState("");
  const recognition = useRef<Recognition | null>(null);
  /** Recognition stopped by cancel(): it ends without reporting its transcript. */
  const discarded = useRef<Recognition | null>(null);
  const handlersRef = useRef(handlers);
  // Speech queue: a generation counter invalidates callbacks of cancelled utterances.
  const generation = useRef(0);
  const pending = useRef(0);
  // Chrome drops `onend` for utterances that were garbage-collected; keep them referenced.
  const live = useRef(new Set<SpeechSynthesisUtterance>());
  useEffect(() => { handlersRef.current = handlers; }, [handlers]);

  useEffect(() => {
    const current = generation;
    return () => {
      recognition.current?.abort();
      current.current++;
      window.speechSynthesis?.cancel();
    };
  }, []);

  const start = useCallback(() => {
    const browser = window as SpeechWindow;
    const Constructor = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Constructor || recognition.current) return;
    const instance = new Constructor();
    recognition.current = instance;
    instance.lang = locale;
    instance.continuous = true;
    instance.interimResults = true;
    let finalText = "";
    let fatal = false;
    let silence: ReturnType<typeof setTimeout> | undefined;
    instance.onresult = (event) => {
      finalText = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        if (event.results[i].isFinal) finalText += event.results[i][0].transcript;
        else interim += event.results[i][0].transcript;
      }
      handlersRef.current.onInterim?.(`${finalText}${interim}`.trim());
      clearTimeout(silence);
      silence = setTimeout(() => instance.stop(), pauseSeconds * 1000);
    };
    instance.onerror = (event) => {
      if (BENIGN_ERRORS[event.error]) return;
      fatal = !!FATAL_ERRORS[event.error];
      setError(fatal ? "Microphone access was blocked. Allow it in the browser to talk to the interviewer." : `Speech recognition: ${event.error}`);
    };
    instance.onend = () => {
      clearTimeout(silence);
      if (discarded.current === instance) { discarded.current = null; return; }
      recognition.current = null;
      setListening(false);
      handlersRef.current.onEnd?.(finalText.trim(), fatal);
    };
    setError("");
    try {
      instance.start();
      setListening(true);
    } catch (err) {
      recognition.current = null;
      setError(err instanceof Error ? err.message : "Could not start speech recognition.");
    }
  }, [locale, pauseSeconds]);

  /** Ends listening and reports the transcript through onEnd. */
  const stop = useCallback(() => recognition.current?.stop(), []);
  /** Ends listening and throws the transcript away. */
  const cancel = useCallback(() => {
    const instance = recognition.current;
    if (!instance) return;
    discarded.current = instance;
    recognition.current = null;
    setListening(false);
    instance.abort();
  }, []);

  const stopSpeaking = useCallback(() => {
    generation.current++;
    pending.current = 0;
    live.current.clear();
    setSpeaking(false);
    window.speechSynthesis?.cancel();
  }, []);

  /** Queues text after whatever is already playing. */
  const enqueue = useCallback((text: string, voiceURI?: string | null) => {
    if (!text.trim() || !("speechSynthesis" in window)) return;
    const current = generation.current;
    const utterance = new SpeechSynthesisUtterance(text.trim());
    utterance.lang = locale;
    const voice = pickVoice(window.speechSynthesis.getVoices(), locale, voiceURI);
    if (voice) utterance.voice = voice;
    const finish = () => {
      live.current.delete(utterance);
      if (current !== generation.current) return;
      pending.current = Math.max(0, pending.current - 1);
      if (pending.current === 0) {
        setSpeaking(false);
        handlersRef.current.onSpeechEnd?.();
      }
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    live.current.add(utterance);
    pending.current++;
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, [locale]);

  /** Replaces anything playing with `text`. */
  const speak = useCallback((text: string, voiceURI?: string | null) => {
    stopSpeaking();
    enqueue(text, voiceURI);
  }, [enqueue, stopSpeaking]);

  /** True while utterances are queued or playing. */
  const isSpeaking = useCallback(() => pending.current > 0, []);

  return { supported, speakingSupported, listening, speaking, error, start, stop, cancel, speak, enqueue, stopSpeaking, isSpeaking };
}

/**
 * Returns the index just past the last complete sentence in `text` after `from`,
 * or `from` when no sentence has finished yet. Used to speak a reply while it streams.
 */
export function sentenceBoundary(text: string, from: number): number {
  const pattern = /[.!?…]["')\]]*\s+|\n+/g;
  pattern.lastIndex = from;
  let end = from;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) end = match.index + match[0].length;
  return end;
}
