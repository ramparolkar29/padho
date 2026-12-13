import type { Pick } from "./types";
import { runScout } from "./scout";
import { saveLast } from "./lastRun";
import { recentUrls } from "./history";

export async function freshRun(): Promise<{
  picks: Pick[];
  scanned: number;
  free: number;
  sources: number;
}> {
  let picks: Pick[] = [];
  let scanned = 0;
  let free = 0;
  let sources = 0;

  let skip = new Set<string>();
  try {
    skip = await recentUrls();
  } catch {}

  await runScout((ev) => {
    if (ev.type === "picks") picks = ev.items as Pick[];
    if (ev.type === "pick-update") {
      picks = picks.map((p) =>
        p.id === ev.id ? { ...p, why: ev.why as string, whyBy: ev.whyBy as "llm" | "template" } : p
      );
    }
    if (ev.type === "stats") {
      scanned = Math.max(scanned, ev.scanned as number);
      free = Math.max(free, ev.free as number);
      sources = Math.max(sources, ev.sources as number);
    }
  }, { skip });

  saveLast({ picks, scanned, free, sources });
  return { picks, scanned, free, sources };
}
