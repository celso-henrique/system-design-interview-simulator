import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { UserFacingError } from "@/lib/errors";

type RunOptions = { bin: string; args: string[]; cwd: string; env: NodeJS.ProcessEnv; stdin: string; signal: AbortSignal; timeoutMs?: number };

export async function* runJsonLines({ bin, args, cwd, env, stdin, signal, timeoutMs = 180_000 }: RunOptions): AsyncIterable<unknown> {
  if (signal.aborted) throw new DOMException("Aborted", "AbortError");
  const child = spawn(bin, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"] });
  let stderr = "";
  let timedOut = false;
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => { stderr = (stderr + chunk).slice(-8192); });
  // A child may exit before accepting stdin.
  child.stdin.on("error", () => {});
  const exit = new Promise<{ code: number | null; error?: NodeJS.ErrnoException }>((resolve) => {
    let error: NodeJS.ErrnoException | undefined;
    child.on("error", (err: NodeJS.ErrnoException) => { error = err; });
    child.on("close", (code) => resolve({ code, error }));
  });
  const abort = () => child.kill("SIGTERM");
  signal.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(() => { timedOut = true; abort(); }, timeoutMs);
  child.stdin.end(stdin);
  try {
    const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
    for await (const line of lines) {
      try { yield JSON.parse(line) as unknown; } catch (error) { if (!(error instanceof SyntaxError)) throw error; }
    }
    const result = await exit;
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
    if (timedOut) throw new UserFacingError(`${bin} timed out`);
    if (result.error?.code === "ENOENT") throw new UserFacingError(`${bin} not found on PATH`);
    if (result.error) throw result.error;
    if (result.code !== 0) throw new UserFacingError(stderr.trim() || `${bin} exited with code ${result.code}`);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGTERM");
  }
}
