import fs from "node:fs/promises";
import path from "node:path";

type DigestEntry = { at: number; urls: string[] };

const KEY = "padho:recent-digests";
const FILE = path.join(process.cwd(), "data", "recent-digests.json");
const KEEP = 3;

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

export function normUrl(u: string): string {
  try {
    const x = new URL(u);
    const host = x.hostname.replace(/^www\./, "");
    const pathname = x.pathname.replace(/\/+$/, "");
    return `${host}${pathname}`.toLowerCase();
  } catch {
    return u.trim().toLowerCase();
  }
}

async function readAll(): Promise<DigestEntry[]> {
  if (UPSTASH_URL && UPSTASH_TOKEN) {
    const res = await fetch(`${UPSTASH_URL}/get/${KEY}`, {
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { result?: string | null };
    if (!body.result) return [];
    try {
      return JSON.parse(body.result) as DigestEntry[];
    } catch {
      return [];
    }
  }
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as DigestEntry[];
  } catch {
    return [];
  }
}

async function writeAll(list: DigestEntry[]): Promise<void> {
  if (UPSTASH_URL && UPSTASH_TOKEN) {
    await fetch(`${UPSTASH_URL}/set/${KEY}/${encodeURIComponent(JSON.stringify(list))}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` },
      signal: AbortSignal.timeout(5000),
    });
    return;
  }
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(list, null, 1));
}

// URLs from the most recent digest — skipped on the next day's run
export async function recentUrls(): Promise<Set<string>> {
  const all = await readAll();
  const last = all[0];
  return new Set(last ? last.urls.map(normUrl) : []);
}

export async function listDigests(): Promise<DigestEntry[]> {
  return readAll();
}

export async function rememberDigest(urls: string[]): Promise<void> {
  const all = await readAll();
  all.unshift({ at: Date.now(), urls: urls.map(normUrl) });
  await writeAll(all.slice(0, KEEP));
}
