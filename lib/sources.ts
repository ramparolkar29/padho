import type { RawItem } from "./types";

const UA = "Mozilla/5.0 (compatible; padho-scout/1.0)";

function stripTags(s: string): string {
  return s
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function minutesToHuman(min: number): string {
  if (min < 60) return `${min} min`;
  const h = min / 60;
  return `${h % 1 === 0 ? h : h.toFixed(1)}h`;
}

export async function fetchMicrosoftLearn(): Promise<RawItem[]> {
  const res = await fetch(
    "https://learn.microsoft.com/api/catalog/?locale=en-us&type=learningPaths",
    { signal: AbortSignal.timeout(9000), headers: { "User-Agent": UA } }
  );
  if (!res.ok) throw new Error(`microsoft-learn ${res.status}`);
  const data = await res.json();
  const paths: any[] = data.learningPaths ?? [];
  return paths.slice(0, 60).map((p) => ({
    id: `ms-${p.uid}`,
    title: p.title,
    url: p.url?.startsWith("http")
      ? p.url
      : `https://learn.microsoft.com${p.url ?? ""}`,
    source: "Microsoft Learn",
    kind: "course" as const,
    summary: typeof p.summary === "string" ? stripTags(p.summary) : undefined,
    level: Array.isArray(p.levels) ? p.levels.join(", ") : undefined,
    duration:
      typeof p.duration_in_minutes === "number"
        ? minutesToHuman(p.duration_in_minutes)
        : undefined,
    popularity: typeof p.popularity === "number" ? p.popularity : 0,
  }));
}

export async function fetchFreeCodeCamp(): Promise<RawItem[]> {
  const res = await fetch("https://www.freecodecamp.org/news/rss/", {
    signal: AbortSignal.timeout(9000),
    headers: { "User-Agent": UA },
  });
  if (!res.ok) throw new Error(`freecodecamp ${res.status}`);
  const xml = await res.text();
  const items: RawItem[] = [];
  const re = /<item>([\s\S]*?)<\/item>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) && items.length < 12) {
    const block = m[1];
    const title = decodeEntities(
      stripTags(block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "")
    );
    const link = stripTags(block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? "");
    const desc = decodeEntities(
      stripTags(block.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? "")
    ).slice(0, 180);
    const pub = Date.parse(
      stripTags(block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? "")
    );
    if (!title || !link) continue;
    items.push({
      id: `fcc-${link}`,
      title,
      url: link,
      source: "freeCodeCamp",
      kind: "tutorial",
      summary: desc || undefined,
      publishedAt: Number.isNaN(pub) ? undefined : pub,
    });
  }
  return items;
}

function prettifySlug(slug: string): string {
  const upper = new Set(["llm", "mcp", "rag", "rl", "ai", "nlp", "cv", "tts", "asr"]);
  return slug
    .split("-")
    .map((w) => (upper.has(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

export async function fetchHuggingFace(): Promise<RawItem[]> {
  const res = await fetch("https://huggingface.co/learn", {
    signal: AbortSignal.timeout(9000),
    headers: { "User-Agent": UA },
  });
  if (!res.ok) throw new Error(`huggingface ${res.status}`);
  const html = await res.text();
  const re = /<a[^>]*href="\/learn\/([a-z0-9-]+)"[^>]*>([\s\S]*?)<\/a>/g;
  const seen = new Set<string>();
  const items: RawItem[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const slug = m[1];
    if (slug.length < 3 || seen.has(slug)) continue;
    seen.add(slug);
    const anchorText = decodeEntities(stripTags(m[2]));
    const title = prettifySlug(slug);
    items.push({
      id: `hf-${slug}`,
      title,
      url: `https://huggingface.co/learn/${slug}`,
      source: "Hugging Face",
      kind: "course",
      summary:
        anchorText.length > title.length + 6 && anchorText.length < 180
          ? anchorText
          : "Official Hugging Face course — free, no paywall.",
      popularity: 50,
    });
    if (items.length >= 10) break;
  }
  return items;
}

export async function fetchDevTo(): Promise<RawItem[]> {
  const urls = [
    "https://dev.to/api/articles?tag=ai&top=30&per_page=20",
    "https://dev.to/api/articles?tag=beginners&top=30&per_page=20",
  ];
  const results = await Promise.all(
    urls.map(async (u) => {
      const res = await fetch(u, {
        signal: AbortSignal.timeout(9000),
        headers: { "User-Agent": UA },
      });
      if (!res.ok) throw new Error(`devto ${res.status}`);
      return (await res.json()) as any[];
    })
  );
  const seen = new Set<number>();
  const items: RawItem[] = [];
  for (const list of results) {
    for (const a of list) {
      if (seen.has(a.id)) continue;
      seen.add(a.id);
      items.push({
        id: `devto-${a.id}`,
        title: a.title,
        url: a.url,
        source: "Dev.to",
        kind: "tutorial",
        summary: (a.description ?? "").slice(0, 180) || undefined,
        duration: a.reading_time_minutes
          ? `${a.reading_time_minutes} min read`
          : undefined,
        popularity: a.public_reactions_count ?? 0,
        publishedAt: a.published_at ? Date.parse(a.published_at) : undefined,
      });
    }
  }
  return items;
}
