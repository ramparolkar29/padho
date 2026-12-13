import { NextRequest, NextResponse } from "next/server";
import {
  DOMAINS,
  addCert,
  createCert,
  findCertByUrl,
  listCerts,
  removeCert,
} from "@/lib/certs";
import { cookieIsOwner } from "@/lib/owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const certs = await listCerts();
  return NextResponse.json(
    { certs, domains: DOMAINS },
    {
      headers: {
        "cache-control": "public, max-age=0, s-maxage=120, stale-while-revalidate=600",
      },
    }
  );
}

export async function POST(req: NextRequest) {
  if (!cookieIsOwner(req.headers.get("cookie"))) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  let url = "";
  try {
    const body = (await req.json()) as { url?: string };
    url = typeof body.url === "string" ? body.url.trim() : "";
  } catch {
    return NextResponse.json({ error: "INVALID_URL" }, { status: 400 });
  }
  if (!url || url.length > 500) {
    return NextResponse.json({ error: "INVALID_URL" }, { status: 400 });
  }

  try {
    if (await findCertByUrl(url)) {
      return NextResponse.json({ error: "ALREADY_ADDED" }, { status: 409 });
    }
    const cert = await createCert(url);
    await addCert(cert);
    return NextResponse.json({ cert }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "FETCH_FAILED";
    if (msg === "INVALID_URL") {
      return NextResponse.json({ error: "INVALID_URL" }, { status: 400 });
    }
    return NextResponse.json({ error: "FETCH_FAILED" }, { status: 422 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!cookieIsOwner(req.headers.get("cookie"))) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!id) return NextResponse.json({ error: "MISSING_ID" }, { status: 400 });
  const ok = await removeCert(id);
  if (!ok) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
