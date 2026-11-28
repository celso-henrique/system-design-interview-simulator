export function isAllowedRequest({ method, host, origin }: { method: string; host: string | null; origin: string | null; pathname: string }): boolean {
  if (!host || !/^(127\.0\.0\.1|localhost):\d+$/.test(host)) return false;
  if (method === "GET" || method === "HEAD") return true;
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return parsed.origin === origin && parsed.host === host && (parsed.protocol === "http:" || parsed.protocol === "https:");
  } catch {
    return false;
  }
}
