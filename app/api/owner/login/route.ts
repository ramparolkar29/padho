import { OWNER_COOKIE, isOwnerToken, ownerToken, tokenFor } from "@/lib/owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60_000;
const MAX_FAILS = 5;

const g = globalThis as unknown as {
  __padhoOwnerFails?: Map<string, { n: number; until: number }>;
};

function ipOf(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local"
  );
}

export async function POST(req: Request) {
  if (!ownerToken()) {
    return Response.json({ ok: false, code: "OWNER_KEY_PENDING" }, { status: 503 });
  }

  const ip = ipOf(req);
  const fails = (g.__padhoOwnerFails ??= new Map());
  const rec = fails.get(ip);
  if (rec && rec.until > Date.now()) {
    return Response.json(
      { ok: false, code: "TOO_MANY_ATTEMPTS", retryInSec: Math.ceil((rec.until - Date.now()) / 1000) },
      { status: 429 }
    );
  }

  let key = "";
  try {
    const body = (await req.json()) as { key?: string };
    key = (body.key ?? "").trim();
  } catch {}

  if (!key || !isOwnerToken(tokenFor(key))) {
    const next = { n: (rec?.n ?? 0) + 1, until: 0 };
    if (next.n >= MAX_FAILS) next.until = Date.now() + WINDOW_MS;
    fails.set(ip, next);
    return Response.json({ ok: false, code: "WRONG_KEY" }, { status: 401 });
  }

  fails.delete(ip);
  const token = ownerToken()!;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return Response.json(
    { ok: true },
    {
      headers: {
        "Set-Cookie": `${OWNER_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}${secure}`,
      },
    }
  );
}
