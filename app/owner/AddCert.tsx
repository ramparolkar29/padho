"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import type { Cert } from "@/lib/certs";

export function AddCert() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "good" | "bad"; text: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!url.trim() || busy) return;
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/certs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = (await res.json().catch(() => ({}))) as { cert?: Cert; error?: string };
      if (res.ok && data.cert) {
        const c = data.cert;
        setNote({ tone: "good", text: `add ho gaya · ${c.domain} · ${c.title.slice(0, 64)}` });
        setUrl("");
        router.refresh();
      } else if (data.error === "ALREADY_ADDED") {
        setNote({ tone: "bad", text: "Ye link pehle se list mein hai." });
      } else if (data.error === "INVALID_URL") {
        setNote({ tone: "bad", text: "URL sahi nahi lag raha — https:// ke saath pura link daalo." });
      } else if (res.status === 401) {
        setNote({ tone: "bad", text: "Owner session expire ho gaya — page reload karke dobara login karo." });
      } else {
        setNote({ tone: "bad", text: "Link khul nahi paya (site block kar rahi hai?) — dobara try karo." });
      }
    } catch {
      setNote({ tone: "bad", text: "Network issue — dobara try karo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="cert-form" onSubmit={submit}>
      <input
        className="cert-input"
        type="text"
        inputMode="url"
        placeholder="https://… certification course ka link"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        disabled={busy}
        aria-label="Certification course link"
      />
      <button className="btn-mini owner-send" type="submit" disabled={busy || !url.trim()}>
        {busy ? "reading link…" : "add + enrich"}
      </button>
      {busy && (
        <p className="owner-hint cert-note">
          page khul raha hai · title, description, tags, domain generate ho rahe hain…
        </p>
      )}
      {note && !busy && (
        <p className={`owner-note cert-note ${note.tone === "good" ? "is-good" : "is-bad"}`}>
          {note.text}
        </p>
      )}
    </form>
  );
}
