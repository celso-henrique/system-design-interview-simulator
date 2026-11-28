import { z } from "zod";
import { INTENSITY_IDS, LANGUAGE_IDS, LEVEL_IDS, ROLE_IDS } from "@/lib/interview/profile";
import { PROVIDER_IDS } from "@/lib/llm/types";
import { readJson, writeJsonAtomic } from "./fsjson";
import { paths } from "./paths";
import { DEFAULT_PAUSE_SECONDS } from "@/lib/speech/voices";

export const SettingsSchema = z.object({
  defaultProvider: z.enum(PROVIDER_IDS).nullable(),
  defaultModel: z.string().nullable(),
  durationMin: z.number().int().min(15).max(90),
  role: z.enum(ROLE_IDS),
  level: z.enum(LEVEL_IDS),
  intensity: z.enum(INTENSITY_IDS),
  language: z.enum(LANGUAGE_IDS),
  hintLimit: z.number().int().min(0).max(10),
  voice: z.object({
    autoSpeak: z.boolean(),
    autoSendAfterSpeech: z.boolean(),
    voiceURI: z.string().nullable(),
    pauseSeconds: z.number().min(1.5).max(15),
  }),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  defaultProvider: null,
  defaultModel: null,
  durationMin: 45,
  role: "backend",
  level: "senior",
  intensity: "standard",
  language: "en",
  hintLimit: 3,
  voice: { autoSpeak: false, autoSendAfterSpeech: false, voiceURI: null, pauseSeconds: DEFAULT_PAUSE_SECONDS },
};

export async function getSettings(): Promise<Settings> {
  const stored = await readJson<Partial<Settings>>(paths.settings(), {});
  return SettingsSchema.parse({
    ...DEFAULT_SETTINGS,
    ...stored,
    voice: { ...DEFAULT_SETTINGS.voice, ...stored.voice },
  });
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  const parsed = SettingsSchema.parse(settings);
  await writeJsonAtomic(paths.settings(), parsed);
  return parsed;
}
