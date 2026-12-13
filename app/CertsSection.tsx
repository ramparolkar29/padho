"use client";

import { useEffect, useMemo, useState } from "react";
import type { Cert, Domain } from "@/lib/certs";

type Data = { certs: Cert[]; domains: Domain[] };

export function CertsSection() {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState("all");

  useEffect(() => {
    let alive = true;
    fetch("/api/certs", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad response"))))
      .then((d: Data) => {
        if (alive) setData(d);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const certs = useMemo(() => data?.certs ?? [], [data]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of certs) m.set(c.domain, (m.get(c.domain) ?? 0) + 1);
    return m;
  }, [certs]);

  if (failed || !data || certs.length === 0) return null;

  const tabs = [
    { key: "all", label: "all", n: certs.length },
    ...data.domains
      .filter((d) => (counts.get(d) ?? 0) > 0)
      .map((d) => ({ key: d, label: d, n: counts.get(d) ?? 0 })),
  ];
  const shown = active === "all" ? certs : certs.filter((c) => c.domain === active);

  return (
    <section className="cert-section" id="certs">
      <div className="section-head">
        <div>
          <div className="eyebrow">free certifications · owner-verified links</div>
          <h2>Apne branch ke hisaab se certs chuno.</h2>
        </div>
        <div className="section-note">// domain tabs se filter karo</div>
      </div>

      <div className="cert-tabs" role="tablist" aria-label="Domain filter">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active === t.key}
            className={`cert-tab ${active === t.key ? "on" : ""}`}
            onClick={() => setActive(t.key)}
          >
            {t.label} <span className="n">{t.n}</span>
          </button>
        ))}
      </div>

      <div className="cert-grid">
        {shown.map((c) => (
          <article className="cert" key={c.id}>
            <div className="cert-top">
              <span className="cert-domain" data-d={c.domain}>
                {c.domain}
              </span>
              {c.level && <span className="cert-level">{c.level}</span>}
              <span className="cert-ai">{c.whyBy === "llm" ? "✦ ai" : "auto"}</span>
            </div>
            <h3>
              <a href={c.url} target="_blank" rel="noreferrer">
                {c.title}
              </a>
            </h3>
            <div className="cert-host">{c.host}</div>
            <p className="cert-summary">{c.summary}</p>
            <div className="cert-foot">
              <div className="cert-tags">
                {c.tags.map((t) => (
                  <span key={t}>#{t}</span>
                ))}
              </div>
              <a className="open" href={c.url} target="_blank" rel="noreferrer">
                open ↗
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
