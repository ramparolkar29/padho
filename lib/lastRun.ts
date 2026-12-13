import type { Pick } from "./types";

type LastRun = {
  picks: Pick[];
  scanned: number;
  free: number;
  sources: number;
  at: number;
};

const g = globalThis as unknown as { __padhoLast?: LastRun };

export function saveLast(data: Omit<LastRun, "at">): void {
  g.__padhoLast = { ...data, at: Date.now() };
}

export function getLast(maxAgeMs: number): LastRun | null {
  const d = g.__padhoLast;
  if (!d) return null;
  return Date.now() - d.at <= maxAgeMs ? d : null;
}
