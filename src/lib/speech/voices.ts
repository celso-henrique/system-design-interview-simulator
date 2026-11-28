/** Default silence, in seconds, after the last recognized word that ends the candidate's turn. */
export const DEFAULT_PAUSE_SECONDS = 4;

/** The subset of SpeechSynthesisVoice the picker reads; lets tests pass plain objects. */
export type VoiceInfo = { voiceURI: string; name: string; lang: string; localService: boolean };

// macOS novelty voices: never pick them automatically.
const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|ralph|fred|junior|kathy|hysterical)\b/i;

const language = (lang: string) => lang.toLowerCase().split(/[-_]/)[0];

/** Higher is more natural-sounding; negative for voices that only match the language loosely. */
export function voiceScore(voice: VoiceInfo, locale: string): number {
  if (language(voice.lang) !== language(locale) || NOVELTY.test(voice.name)) return -Infinity;
  let score = voice.lang.toLowerCase().replace("_", "-") === locale.toLowerCase() ? 10 : 0;
  if (/natural|neural|premium/i.test(voice.name)) score += 8;
  if (/enhanced|siri/i.test(voice.name)) score += 6;
  if (/google|microsoft/i.test(voice.name)) score += 4;
  if (!voice.localService) score += 1;
  return score;
}

/**
 * The voice to read replies with: the user's choice when it speaks the interview language,
 * else the most natural voice for that language, else undefined (browser default).
 */
export function pickVoice<V extends VoiceInfo>(voices: readonly V[], locale: string, preferredURI?: string | null): V | undefined {
  const preferred = voices.find((voice) => voice.voiceURI === preferredURI);
  if (preferred && voiceScore(preferred, locale) > -Infinity) return preferred;
  let best: V | undefined;
  let bestScore = -Infinity;
  for (const voice of voices) {
    const score = voiceScore(voice, locale);
    if (score > bestScore) { best = voice; bestScore = score; }
  }
  return best;
}
