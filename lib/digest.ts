import type { Pick } from "./types";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildDigest(picks: Pick[], meta: { scanned: number; free: number; sources: number }) {
  const date = new Date().toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3111";
  const subject = `padho · ${picks.length} free picks · ${date}`;

  const rows = picks
    .map((p, i) => {
      const rank = String(i + 1).padStart(2, "0");
      const metaBits = [p.kind, p.source, p.duration, p.level].filter(Boolean).join(" · ");
      return `
      <tr><td style="padding:0 0 14px 0">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e7e2d6;border-radius:14px">
          <tr><td style="padding:16px 18px">
            <div style="font:600 10px 'Courier New',monospace;color:#6f6a5f;letter-spacing:1.5px;text-transform:uppercase;margin-bottom:6px">
              rank ${rank} · ${esc(metaBits)} · ${p.score}/100
            </div>
            <a href="${esc(p.url)}" style="font:700 17px Arial,sans-serif;color:#17150f;text-decoration:none;line-height:1.35">${esc(p.title)}</a>
            <p style="margin:8px 0 0;font:400 13px/1.55 Arial,sans-serif;color:#5c574d">${esc(p.why)}</p>
            <a href="${esc(p.url)}" style="display:inline-block;margin-top:10px;font:600 12px Arial,sans-serif;color:#e0613e;text-decoration:underline">open course &rarr;</a>
          </td></tr>
        </table>
      </td></tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f2ec">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ec;padding:26px 12px">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">
        <tr><td style="padding:0 4px 18px">
          <div style="font:700 24px Arial,sans-serif;color:#17150f;letter-spacing:-0.5px">padho<span style="color:#e0613e">.</span> 🦀</div>
          <div style="font:600 11px 'Courier New',monospace;color:#6f6a5f;letter-spacing:2px;text-transform:uppercase;margin-top:6px">
            free course scout · ${esc(date)}
          </div>
          <div style="margin-top:12px;font:400 14px/1.5 Arial,sans-serif;color:#17150f">
            Aaj ke ${picks.length} free picks — <b>${meta.scanned}</b> items scan hue, <b>${meta.free}</b> free mile, <b>${meta.sources}/4</b> sources live thi.
          </div>
        </td></tr>
        ${rows}
        <tr><td style="padding:8px 4px 0;font:400 10.5px 'Courier New',monospace;color:#9a948a;line-height:1.7">
          sources: microsoft learn · freecodecamp · hugging face · dev.to — live fetch, koi fake data nahi<br/>
          <a href="${esc(site)}" style="color:#9a948a">${esc(site)}</a> · padho agent · roz 9am IST
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const text = [
    `padho · ${picks.length} free picks · ${date}`,
    `${meta.scanned} scanned / ${meta.free} free / ${meta.sources} of 4 sources live`,
    "",
    ...picks.map(
      (p, i) =>
        `${i + 1}. ${p.title} (${p.source}, ${p.score}/100)\n   ${p.why}\n   ${p.url}`
    ),
    "",
    `sources: Microsoft Learn, freeCodeCamp, Hugging Face, Dev.to — live data only`,
  ].join("\n");

  return { subject, html, text };
}
