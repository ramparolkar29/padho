import type { Pick, RawItem } from "./types";
import {
  fetchDevTo,
  fetchFreeCodeCamp,
  fetchHuggingFace,
  fetchMicrosoftLearn,
} from "./sources";
import { hasLLM, llmSummary } from "./writer";
import { normUrl } from "./history";

type Emit = (event: Record<string, unknown>) => void;

// profile: AI/ML student, hackathon builder
const PROFILE: Array<[string, number]> = [
  ["agent", 8],
  ["llm", 7],
  ["machine learning", 7],
  ["deep learning", 6],
  ["python", 6],
  ["prompt", 5],
  ["rag", 5],
  ["generative", 5],
  ["neural", 4],
  ["ai", 4],
  ["automation", 4],
  ["data science", 4],
  ["hackathon", 3],
  ["api", 2],
  ["beginner", 2],
  ["web dev", 2],
  ["react", 2],
];

// "this teaches you something" signals
const LEARN: Array<[string, number]> = [
  ["course", 10],
  ["tutorial", 7],
  ["guide", 6],
  ["learn", 5],
  ["build", 5],
  ["crash", 5],
  ["roadmap", 5],
  ["handbook", 4],
  ["cheatsheet", 4],
  ["introduction", 4],
  ["basics", 4],
  ["from scratch", 4],
  ["hands-on", 4],
  ["project", 3],
  ["tips", 3],
];

// opinion/news noise that isn't a free course
const NOISE: Array<[string, number]> = [
  ["small claims", -12],
  ["court", -10],
  ["hired", -8],
  ["fired", -8],
  ["layoff", -8],
  ["rant", -8],
  ["opinion", -6],
  ["my experience", -6],
  ["salary", -6],
  ["should ai", -6],
  ["windows 11", -12],
  ["accreditation", -10],
  ["licensing", -8],
  ["microsoft 365", -8],
  ["azure management", -8],
  ["management tasks", -8],
  ["admin center", -6],
];

function scoreItem(item: RawItem, maxPop: number): { score: number; matched: string[] } {
  const text = `${item.title} ${item.summary ?? ""} ${item.level ?? ""}`.toLowerCase();
  const matched: string[] = [];
  let score = 6;
  for (const [kw, w] of PROFILE) {
    if (text.includes(kw)) {
      score += w;
      matched.push(kw);
    }
  }
  score = Math.min(score, 52);

  let learn = 0;
  for (const [kw, w] of LEARN) if (text.includes(kw)) learn += w;
  score += Math.min(learn, 22);

  for (const [kw, w] of NOISE) if (text.includes(kw)) score += w;

  const pop = item.popularity ?? 0;
  const popNorm = maxPop > 0 ? pop / maxPop : 0;
  score += Math.min(18, Math.round(popNorm * 16 + Math.log10(1 + pop) * 2));

  if (item.publishedAt) {
    const days = (Date.now() - item.publishedAt) / 86_400_000;
    if (days <= 7) score += 8;
    else if (days <= 30) score += 5;
    else if (days <= 90) score += 2;
  }

  if (item.kind === "course") score += 16;
  if (item.level && /beginner/i.test(item.level)) score += 3;
  if (item.source === "Hugging Face") score += 6;

  return { score: Math.max(4, Math.min(98, Math.round(score))), matched };
}

function whyText(item: RawItem, matched: string[]): string {
  const label = item.kind === "course" ? "Free course" : "Free tutorial";
  const extras = [item.duration, item.level ? `level: ${item.level}` : null]
    .filter(Boolean)
    .join(" · ");
  const head = `${label} · ${item.source}${extras ? ` · ${extras}` : ""}.`;
  const match =
    matched.length > 0
      ? ` Aapke profile se match: ${matched.slice(0, 3).join(", ")}.`
      : " Broad CS/tech — curiosity ke liye.";
  return `${head}${match} Paisa nahi lagega.`;
}

export async function runScout(emit: Emit, opts: { skip?: Set<string> } = {}): Promise<void> {
  const log = (text: string) => emit({ type: "log", text });
  const step = (id: number, state: "run" | "done" | "pending", note?: string) =>
    emit({ type: "step", id, state, note });

  // 01 · Scouts
  step(1, "run");
  log("scout.boot · profile=ai-ml-builder · sources=4");
  const defs = [
    { name: "Microsoft Learn", fn: fetchMicrosoftLearn },
    { name: "freeCodeCamp", fn: fetchFreeCodeCamp },
    { name: "Hugging Face", fn: fetchHuggingFace },
    { name: "Dev.to", fn: fetchDevTo },
  ];
  const raw: RawItem[] = [];
  let live = 0;
  await Promise.all(
    defs.map(async (d) => {
      const t0 = Date.now();
      try {
        const items = await d.fn();
        live += 1;
        raw.push(...items);
        emit({
          type: "source",
          name: d.name,
          ok: true,
          count: items.length,
          ms: Date.now() - t0,
        });
        log(`→ ${d.name} · 200 ok · ${items.length} items · ${Date.now() - t0}ms`);
      } catch {
        emit({ type: "source", name: d.name, ok: false, count: 0, ms: Date.now() - t0 });
        log(`✗ ${d.name} unreachable · skipped (live data only, no fake fill)`);
      }
    })
  );
  step(1, "done", `${live}/4 sources live`);
  if (raw.length === 0) {
    log("scout.abort · koi source live nahi — 2 min baad retry karo");
    emit({ type: "done" });
    return;
  }

  // 02 · Free filter (dedupe + skip items already in the last email)
  step(2, "run");
  const seen = new Set<string>();
  const unique: RawItem[] = [];
  for (const item of raw) {
    const key = item.title.trim().toLowerCase();
    if (!item.url || !item.title || seen.has(key)) continue;
    seen.add(key);
    unique.push(item); // all four sources are free-access by rule
  }
  const skip = opts.skip ?? new Set<string>();
  let free = unique.filter((item) => !skip.has(normUrl(item.url)));
  const skipped = unique.length - free.length;
  if (free.length === 0 && unique.length > 0) {
    free = unique;
    log("filter.free · sab items pichhle email mein the → skip relax kiya, full pool use");
  } else if (skipped > 0) {
    log(`filter.free · ${skipped} items pichhle email se skip kiye (kal ke picks repeat nahi)`);
  }
  emit({ type: "stats", scanned: raw.length, free: free.length, picks: 0, sources: live });
  log(`filter.free · ${raw.length} → ${free.length} unique free items`);
  step(2, "done", `${free.length} free, deduped`);

  // 03 · Ranker (profile match + learn-intent + source diversity)
  step(3, "run");
  const maxPop = Math.max(...free.map((i) => i.popularity ?? 0), 1);
  const scored = free
    .map((item) => ({ item, ...scoreItem(item, maxPop) }))
    .sort((a, b) => b.score - a.score);

  const perSource: Record<string, number> = {};
  const chosen: typeof scored = [];
  for (const s of scored) {
    if ((perSource[s.item.source] ?? 0) >= 3) continue;
    perSource[s.item.source] = (perSource[s.item.source] ?? 0) + 1;
    chosen.push(s);
    if (chosen.length === 8) break;
  }

  const picks: Pick[] = chosen.map((s) => ({
    ...s.item,
    score: s.score,
    why: whyText(s.item, s.matched),
    whyBy: "template" as const,
  }));
  log(
    `rank.profile ✓ · learn-intent + diversity · top ${picks.length} of ${free.length} · best: "${picks[0]?.title ?? "-"}" (${picks[0]?.score ?? 0})`
  );
  step(3, "done", `top ${picks.length} / ${free.length}`);

  // Emit template picks immediately so the feed is alive
  emit({ type: "picks", items: picks });

  // 04 · Writer
  step(4, "run");
  if (!hasLLM()) {
    log("writer.template · GEMINI_API_KEY nahi mili — honest fallback, koi fake AI claim nahi");
    step(4, "done", "template · gemini key pending");
  } else {
    log(`writer.llm · gemini · ${picks.length} summaries (real API)`);
    let ok = 0;
    let failed = 0;
    // free tier allows ~15 requests/minute; pace sequential calls to stay under it
    for (let i = 0; i < picks.length; i += 1) {
      if (i > 0) await new Promise((r) => setTimeout(r, 1700));
      const p = picks[i];
      try {
        const why = await llmSummary(p);
        ok += 1;
        emit({ type: "pick-update", id: p.id, why, whyBy: "llm" });
      } catch (e) {
        failed += 1;
        const why = e instanceof Error ? ` · ${e.message}` : "";
        emit({ type: "log", text: `✗ gemini skip${why} · "${p.title.slice(0, 42)}…" (template retained)` });
      }
    }
    log(`writer.llm done · ${ok} ai summaries · ${failed} template fallback`);
    step(4, "done", `${ok}/${picks.length} ai summaries`);
  }

  // 05 · Approval desk (client-side actions)
  step(5, "done", "buttons neeche live · 0 forced taps");
  log("approval.desk · 'Add to plan' buttons neeche ready");

  emit({
    type: "stats",
    scanned: raw.length,
    free: free.length,
    picks: picks.length,
    sources: live,
  });

  // 06 · Deliver
  step(6, "done", "feed live · email on tap + 9am cron");
  log("deliver · feed live · email = '✉ email digest' button ya roz 9am cron");
  log("scout.done · machine idle · dobara run kar sakte ho");
  emit({ type: "done" });
}
