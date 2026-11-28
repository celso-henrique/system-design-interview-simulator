import { chmodSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export function dataDir(): string {
  return process.env.SDIS_DATA_DIR ?? join(homedir(), ".system-design-interview-simulator");
}

function ensureDir(path: string): string {
  mkdirSync(path, { recursive: true, mode: 0o700 });
  return path;
}

// mkdir's mode only applies to new folders; tighten an existing (e.g. user-created SDIS_DATA_DIR) one once per process.
let securedRoot = "";
function root(): string {
  const dir = ensureDir(dataDir());
  if (securedRoot !== dir) { chmodSync(dir, 0o700); securedRoot = dir; }
  return dir;
}

export const paths = {
  root,
  settings: () => join(paths.root(), "settings.json"),
  credentials: () => join(paths.root(), "credentials.json"),
  host: () => join(paths.root(), "host.json"),
  sessionsDir: () => ensureDir(join(paths.root(), "sessions")),
  session: (id: string) => join(paths.sessionsDir(), `${id}.json`),
  runtimeDir: (name: "claude" | "gemini" | "copilot") => ensureDir(join(paths.root(), "runtime", name)),
};
