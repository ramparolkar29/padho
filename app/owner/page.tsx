import { cookies } from "next/headers";
import Link from "next/link";
import { PixelCrab } from "@/components/PixelCrab";
import { listCerts } from "@/lib/certs";
import { listDigests } from "@/lib/history";
import { maskEmail } from "@/lib/mail";
import { OWNER_COOKIE, isOwnerToken, ownerToken } from "@/lib/owner";
import { AddCert } from "./AddCert";
import { CertDelete } from "./CertDelete";
import { OwnerGate } from "./OwnerGate";
import { SendDigest } from "./SendDigest";

export const dynamic = "force-dynamic";

function when(at: number): string {
  return new Date(at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default async function OwnerPage() {
  const store = await cookies();
  const ok = isOwnerToken(store.get(OWNER_COOKIE)?.value);

  if (!ok) {
    return <OwnerGate configured={Boolean(ownerToken())} />;
  }

  const digests = await listDigests();
  const certs = await listCerts();
  const mailTo = process.env.MAIL_TO ?? "";

  const config = [
    { label: "gemini llm", on: Boolean(process.env.GEMINI_API_KEY) },
    { label: "resend mail", on: Boolean(process.env.RESEND_API_KEY) },
    { label: "mail to", on: Boolean(mailTo), note: mailTo ? maskEmail(mailTo) : undefined },
    { label: "cron secret", on: Boolean(process.env.CRON_SECRET) },
    {
      label: "history store",
      on: Boolean(process.env.UPSTASH_REDIS_REST_URL) || true,
      note: process.env.UPSTASH_REDIS_REST_URL ? "upstash" : "local file",
    },
    { label: "cert library", on: true, note: `${certs.length} added` },
  ];

  return (
    <div className="owner-wrap">
      <div className="owner-top">
        <div className="owner-brand">
          <PixelCrab size={22} color="#e0613e" />
          padho<span className="brand-dot">.</span>
          <span className="owner-tag">owner panel</span>
        </div>
        <Link className="btn-mini" href="/">
          public site ↗
        </Link>
      </div>

      <div className="owner-hero">
        <div className="owner-eyebrow">private · sirf tumhare liye</div>
        <h1>Agent kya kar raha hai</h1>
        <p className="owner-sub">
          Yahan se digest bhej sakte ho aur dekh sakte ho ki public feed mein kya-kya gaya. Ye page
          kabhi public site se link nahi hota.
        </p>
      </div>

      <section className="owner-card">
        <h2>System status</h2>
        <div className="owner-chips">
          {config.map((c) => (
            <span key={c.label} className={`owner-chip ${c.on ? "is-on" : "is-off"}`}>
              <span className="owner-dot" />
              {c.label}
              {c.note ? ` · ${c.note}` : ""}
            </span>
          ))}
        </div>
      </section>

      <section className="owner-card">
        <h2>Send now</h2>
        <SendDigest />
        <p className="owner-hint">
          button ko ~1 sec dabaye rakho — accidental email nahi jayega · roz 9am IST cron khud bhejta
          hai · manual send par 10 min cooldown.
        </p>
      </section>

      <section className="owner-card">
        <h2>Digest history</h2>
        {digests.length === 0 ? (
          <p className="owner-hint">Abhi tak koi digest record nahi — pehla send karne par yahan dikhega.</p>
        ) : (
          <ol className="digest-list">
            {digests.map((d) => (
              <li key={d.at} className="digest-item">
                <div className="digest-head">
                  <span className="digest-date">{when(d.at)}</span>
                  <span className="digest-count">{d.urls.length} picks</span>
                </div>
                <div className="digest-links">
                  {d.urls.map((u) => (
                    <a key={u} href={`https://${u}`} target="_blank" rel="noreferrer">
                      {u.replace(/^huggingface\.co/, "hf.co")}
                    </a>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="owner-card">
        <h2>Certifications</h2>
        <AddCert />
        <p className="owner-hint">
          link paste karo — app khud page kholega, title / description / tags / domain nikalega, phir
          public certs section mein domain-wise list ho jayega.
        </p>
        {certs.length === 0 ? (
          <p className="owner-hint">Abhi koi cert add nahi — pehla link upar daalo.</p>
        ) : (
          <ul className="cert-rows">
            {certs.map((c) => (
              <li className="cert-row" key={c.id}>
                <div className="cert-row-main">
                  <a className="cert-row-title" href={c.url} target="_blank" rel="noreferrer">
                    {c.title}
                  </a>
                  <span className="cert-row-meta">
                    {c.domain} · {c.host} · {when(c.addedAt)} ·{" "}
                    {c.whyBy === "llm" ? "✦ ai" : "auto"}
                  </span>
                </div>
                <CertDelete id={c.id} title={c.title} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="owner-foot">
        public: padho live feed · private: ye panel + email digest
      </footer>
    </div>
  );
}
