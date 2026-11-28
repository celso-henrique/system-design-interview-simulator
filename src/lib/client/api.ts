import type { TurnStreamEvent } from '@/lib/interview/types';

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error || `Request failed (${response.status})`); }
  return response.json() as Promise<T>;
}
export function jsonRequest(method: string, body?: unknown): RequestInit { return { method, headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }; }
export async function readTurnStream(response: Response, onEvent: (event: TurnStreamEvent) => void): Promise<void> {
  if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.error || `Request failed (${response.status})`); }
  if (!response.body) throw new Error('Streaming is unavailable');
  const reader = response.body.getReader(); const decoder = new TextDecoder(); let pending = '';
  try { while (true) { const { value, done } = await reader.read(); pending += decoder.decode(value, { stream: !done }); const lines = pending.split('\n'); pending = lines.pop() || ''; for (const line of lines) if (line.trim()) onEvent(JSON.parse(line) as TurnStreamEvent); if (done) break; } if (pending.trim()) onEvent(JSON.parse(pending) as TurnStreamEvent); } finally { reader.releaseLock(); }
}
