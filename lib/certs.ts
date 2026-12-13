import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { normUrl } from "./history";

export const DOMAINS = [
  "AI / ML",
  "Cyber Security",
  "Data Science",
  "Web Dev",
  "Cloud / DevOps",
  "Other",
] as const;

export type Domain = (typeof DOMAINS)[number];

export type Cert = {
  id: string;
  url: string;
  title: string;
  host: string;
  domain: Domain;
  tags: string[];
  summary: string;
  level?: string;
  whyBy: "llm" | "template";
  addedAt: number;
};

const KEY = "padho:certs";
const FILE = path.join(process.cwd(), "data", "certs.json");
const MAX = 60;

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

async function readAll(): Promise<Cert[]> {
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
      return JSON.parse(body.result) as Cert[];
    } catch {
      return [];
    }
  }
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as Cert[];
  } catch {
    return [];
  }
}

async function writeAll(list: Cert[]): Promise<void> {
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

export async function listCerts(): Promise<Cert[]> {
  const all = await readAll();
  return all.sort((a, b) => b.addedAt - a.addedAt);
}

export async function findCertByUrl(url: string): Promise<Cert | undefined> {
  const all = await readAll();
  const n = normUrl(url);
  return all.find((c) => normUrl(c.url) === n);
}

export async function addCert(cert: Cert): Promise<void> {
  const all = await readAll();
  all.unshift(cert);
  await writeAll(all.slice(0, MAX));
}

export async function removeCert(id: string): Promise<boolean> {
  const all = await readAll();
  const next = all.filter((c) => c.id !== id);
  if (next.length === all.length) return false;
  await writeAll(next);
  return true;
}

/* ---------------- link fetch ---------------- */

export type CertFacts = {
  title: string;
  description: string;
  h1: string;
  host: string;
  url: string;
};

function normalizeInputUrl(raw: string): string | null {
  let s = raw.trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

function blockedHost(host: string): boolean {
  const h = host.toLowerCase();
  return (
    h === "localhost" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    h === "[::1]" ||
    h === "::1"
  );
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#x27;|&#0?39;/gi, "'")
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCharCode(Number(d)));
}

function clean(s: string): string {
  return decodeEntities(s.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function firstMeta(html: string, key: string): string | null {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${key}["']`,
    "i"
  );
  const m = html.match(re);
  return m ? clean(m[1] ?? m[2] ?? "") : null;
}

export async function fetchPageFacts(rawUrl: string): Promise<CertFacts> {
  const url = normalizeInputUrl(rawUrl);
  if (!url) throw new Error("INVALID_URL");
  const host = new URL(url).hostname.replace(/^www\./, "");
  if (blockedHost(host)) throw new Error("INVALID_URL");

  const res = await fetch(url, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`FETCH_FAILED ${res.status}`);
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("html")) throw new Error("FETCH_FAILED not-html");

  const html = (await res.text()).slice(0, 500_000);

  const title =
    firstMeta(html, "og:title") ||
    firstMeta(html, "twitter:title") ||
    clean((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] ?? "") ||
    host;
  const description =
    firstMeta(html, "og:description") ||
    firstMeta(html, "description") ||
    firstMeta(html, "twitter:description") ||
    "";
  const h1 = clean((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] ?? "");
  const finalHost = new URL(res.url || url).hostname.replace(/^www\./, "");

  return {
    title: title.slice(0, 200),
    description: description.slice(0, 600),
    h1: h1.slice(0, 160),
    host: finalHost,
    url,
  };
}

/* ---------------- enrichment ---------------- */

export type Enrichment = {
  title?: string;
  summary: string;
  tags: string[];
  domain: Domain;
  level?: string;
  whyBy: "llm" | "template";
};

const MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";

const SYSTEM = `Tum "padho" ke cert-librarian ho. Owner ek certification course ka link add karta hai, tum use public library ke liye ready karte ho.

Rules:
- Sirf diye gaye facts use karo. Price, "free", certificate, duration jaise claims tabhi karo jab facts mein likha ho.
- Title fetched page ka generic ho sakta hai (sirf site/platform ka naam). Aisa ho to facts se course ka saaf naam do; naya info mat banao. Theek ho to wahi Title wapas do.
- Summary Hinglish mein: Roman-script Hindi + English tech terms, jaise log WhatsApp pe likhte hain. Max 45 words, plain text, no markdown, no emojis. Kisi ka naam leke shuru mat karo. Aakhir mein ek chhota practical tip.
- Domain sirf inme se ek: "AI / ML", "Cyber Security", "Data Science", "Web Dev", "Cloud / DevOps", "Other".
- Tags: 3-5 chhote lowercase tags (English/tech terms).
- Level sirf tab jab facts se saaf ho: "beginner", "intermediate", "advanced"; warna khaali string.

Sirf ye exact JSON shape return karo:
{"title":"...","summary":"...","tags":["..."],"domain":"...","level":"..."}`;

function parseJsonLoose(text: string): Record<string, unknown> | null {
  const s = text.replace(/```(?:json)?/gi, "").trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(s.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function sanitizeTags(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const t of v) {
    if (typeof t !== "string") continue;
    const tag = t.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 28);
    if (tag && !out.includes(tag)) out.push(tag);
    if (out.length === 5) break;
  }
  return out;
}

const DOMAIN_HINTS: [Domain, RegExp][] = [
  ["Cyber Security", /cyber|security|secure|hack|pentest|penetration|crypto|privacy|soc\b|malware|forensic/i],
  ["Data Science", /data science|data analy|analytics|statistic|sql|pandas|machine learning model|visuali/i],
  ["Cloud / DevOps", /cloud|aws|azure\b|gcp\b|kubernetes|docker|devops|linux|terraform|ci\/cd/i],
  ["Web Dev", /web dev|frontend|front-end|backend|back-end|javascript|typescript|react|node\.?js|html|css/i],
  ["AI / ML", /\bai\b|\bml\b|machine learning|deep learning|neural|llm|genai|generative|prompt|python|agent/i],
];

function guessDomain(text: string): Domain {
  for (const [d, re] of DOMAIN_HINTS) if (re.test(text)) return d;
  return "Other";
}

function fallbackEnrich(facts: CertFacts): Enrichment {
  const desc = facts.description || facts.h1;
  const summary = desc
    ? `${desc.slice(0, 240)}${desc.length > 240 ? "…" : ""}`
    : `${facts.title} — ${facts.host} ka course. Details aur full syllabus link pe check karo.`;
  const domain = guessDomain(`${facts.title} ${desc}`);
  return {
    title: facts.title,
    summary,
    tags: [facts.host, "certification", domain === "Other" ? "course" : domain.toLowerCase()].slice(0, 4),
    domain,
    whyBy: "template",
  };
}

export async function enrichCert(facts: CertFacts): Promise<Enrichment> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return fallbackEnrich(facts);

  const input = [
    `Title: ${facts.title}`,
    `Site: ${facts.host}`,
    facts.h1 ? `Heading: ${facts.h1}` : null,
    facts.description ? `Description: ${facts.description}` : null,
    `URL: ${facts.url}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [{ role: "user", parts: [{ text: input }] }],
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 300,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(15000),
      }
    );
    if (!res.ok) return fallbackEnrich(facts);
    const data = await res.json();
    const text: string | undefined = data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? "")
      .join("");
    const parsed = text ? parseJsonLoose(text) : null;
    if (!parsed) return fallbackEnrich(facts);

    const summary = typeof parsed.summary === "string" ? parsed.summary.trim().slice(0, 420) : "";
    if (!summary) return fallbackEnrich(facts);

    const domain = DOMAINS.includes(parsed.domain as Domain) ? (parsed.domain as Domain) : "Other";
    const level = typeof parsed.level === "string" ? parsed.level.trim().toLowerCase() : "";
    const tags = sanitizeTags(parsed.tags);
    const llmTitle =
      typeof parsed.title === "string" ? parsed.title.trim().replace(/\s+/g, " ").slice(0, 90) : "";

    return {
      title: llmTitle || facts.title,
      summary: summary.replace(/\s+/g, " "),
      tags: tags.length ? tags : fallbackEnrich(facts).tags,
      domain,
      level: ["beginner", "intermediate", "advanced"].includes(level) ? level : undefined,
      whyBy: "llm",
    };
  } catch {
    return fallbackEnrich(facts);
  }
}

export async function createCert(rawUrl: string): Promise<Cert> {
  const facts = await fetchPageFacts(rawUrl);
  const enriched = await enrichCert(facts);
  return {
    id: randomUUID(),
    url: facts.url,
    title: enriched.title || facts.title || facts.host,
    host: facts.host,
    domain: enriched.domain,
    tags: enriched.tags,
    summary: enriched.summary,
    level: enriched.level,
    whyBy: enriched.whyBy,
    addedAt: Date.now(),
  };
}
