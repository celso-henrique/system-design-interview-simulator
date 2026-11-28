"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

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

const subscribe = () => () => {};
const unsupported = () => false;
const hasRecognition = () => {
  const browser = window as SpeechWindow;
  return Boolean(browser.SpeechRecognition || browser.webkitSpeechRecognition);
};
const hasSynthesis = () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

export function useSpeech(locale: string, onTranscript: (text: string) => void) {
  const supported = useSyncExternalStore(subscribe, hasRecognition, unsupported);
  const speakingSupported = useSyncExternalStore(subscribe, hasSynthesis, unsupported);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const recognition = useRef<Recognition | null>(null);
  const callback = useRef(onTranscript);
  useEffect(() => { callback.current = onTranscript; }, [onTranscript]);

  useEffect(() => {
    return () => {
      recognition.current?.abort();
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
    instance.continuous = false;
    instance.interimResults = false;
    let transcript = "";
    instance.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) transcript += event.results[i][0].transcript;
      }
    };
    instance.onerror = (event) => setError(`Speech recognition: ${event.error}`);
    instance.onend = () => {
      recognition.current = null;
      setListening(false);
      if (transcript.trim()) callback.current(transcript.trim());
    };
    setError("");
    try {
      instance.start();
      setListening(true);
    } catch (err) {
      recognition.current = null;
      setError(err instanceof Error ? err.message : "Could not start speech recognition.");
    }
  }, [locale]);

  const stop = useCallback(() => recognition.current?.stop(), []);
  const speak = useCallback((text: string, voiceURI?: string | null) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;
    const voice = window.speechSynthesis.getVoices().find((item) => item.voiceURI === voiceURI);
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  }, [locale]);
  const stopSpeaking = useCallback(() => window.speechSynthesis?.cancel(), []);

  return { supported, speakingSupported, listening, error, start, stop, speak, stopSpeaking };
}
