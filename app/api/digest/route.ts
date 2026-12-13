import { buildDigest } from "@/lib/digest";
import { freshRun } from "@/lib/collect";
import { getLast } from "@/lib/lastRun";
import { mailConfigStatus, maskEmail, sendMail } from "@/lib/mail";
import { rememberDigest } from "@/lib/history";
import { cookieIsOwner } from "@/lib/owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const g = globalThis as unknown as { __padhoDigestAt?: number };
const TEN_MIN = 10 * 60_000;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") === `Bearer ${secret}`) return true;
  return cookieIsOwner(req.headers.get("cookie"));
}

async function deliver() {
  const status = mailConfigStatus();
  if (!status.ready) {
    return Response.json(
      { ok: false, code: "MAIL_SETUP_PENDING", missing: status.missing },
      { status: 503 }
    );
  }

  const cached = getLast(30 * 60_000);
  const run = cached ?? (await freshRun());
  if (run.picks.length === 0) {
    return Response.json({ ok: false, code: "NO_PICKS" }, { status: 502 });
  }

  const digest = buildDigest(run.picks, {
    scanned: run.scanned,
    free: run.free,
    sources: run.sources,
  });

  try {
    const via = await sendMail(digest);
    g.__padhoDigestAt = Date.now();
    try {
      await rememberDigest(run.picks.map((p) => p.url));
    } catch {}
    return Response.json({
      ok: true,
      to: maskEmail(process.env.MAIL_TO!),
      picks: run.picks.length,
      via,
    });
  } catch (e) {
    return Response.json(
      { ok: false, code: "SEND_FAILED", detail: (e as Error).message.slice(0, 180) },
      { status: 502 }
    );
  }
}

export async function GET(req: Request) {
  if (!authorized(req)) {
    return Response.json({ ok: false, code: "UNAUTHORIZED" }, { status: 401 });
  }
  return deliver();
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) {
    return Response.json({ ok: false, code: "BAD_ORIGIN" }, { status: 403 });
  }
  if (!authorized(req)) {
    return Response.json({ ok: false, code: "UNAUTHORIZED" }, { status: 401 });
  }

  if (g.__padhoDigestAt && Date.now() - g.__padhoDigestAt < TEN_MIN) {
    return Response.json(
      { ok: false, code: "COOLDOWN", retryInSec: Math.ceil((TEN_MIN - (Date.now() - g.__padhoDigestAt)) / 1000) },
      { status: 429 }
    );
  }

  return deliver();
}
