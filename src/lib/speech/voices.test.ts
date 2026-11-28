import { expect, it } from "vitest";
import { pickVoice } from "./voices";

const voice = (name: string, lang: string, localService = true) => ({ voiceURI: name, name, lang, localService });
const voices = [voice("Samantha", "en-US"), voice("Luciana", "pt-BR"), voice("Luciana (Enhanced)", "pt-BR"), voice("Google português do Brasil", "pt-BR", false), voice("Joana", "pt-PT"), voice("Bad News", "en-US")];

it("picks the most natural voice for the interview language", () => {
  expect(pickVoice(voices, "pt-BR")?.name).toBe("Luciana (Enhanced)");
  expect(pickVoice(voices, "en-US")?.name).toBe("Samantha");
});

it("ignores a saved voice that speaks another language", () => {
  expect(pickVoice(voices, "pt-BR", "Samantha")?.name).toBe("Luciana (Enhanced)");
  expect(pickVoice(voices, "pt-BR", "Luciana")?.name).toBe("Luciana");
  expect(pickVoice(voices, "es-ES")).toBeUndefined();
});
