"use client";

import { useState } from "react";

export function OwnerGate({ configured }: { configured: boolean }) {
  const [key, setKey] = useState("");
  const [state, setState] = useState<"idle" | "checking" | "wrong">("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim()) return;
    setState("checking");
    try {
      const res = await fetch("/api/owner/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: key.trim() }),
      });
      if (res.ok) {
        window.location.reload();
        return;
      }
      setState("wrong");
    } catch {
      setState("wrong");
    }
  };

  return (
    <div className="owner-wrap">
      <div className="owner-lock">
        <div className="owner-eyebrow">private area</div>
        <h1>Owner panel</h1>
        {configured ? (
          <>
            <p className="owner-sub">Ye page sirf tumhare liye hai — access key daalo.</p>
            <form onSubmit={submit} className="owner-form">
              <input
                type="password"
                value={key}
                onChange={(e) => {
                  setKey(e.target.value);
                  if (state === "wrong") setState("idle");
                }}
                placeholder="owner key"
                autoFocus
                className={state === "wrong" ? "is-bad" : undefined}
                autoComplete="current-password"
              />
              <button className="btn-mini" disabled={state === "checking" || !key.trim()}>
                {state === "checking" ? "checking…" : "enter →"}
              </button>
            </form>
            {state === "wrong" && <div className="owner-note is-bad">Key galat hai — dobara try karo.</div>}
          </>
        ) : (
          <div className="owner-note is-warn">
            Owner key set nahi hai — .env.local mein <code>OWNER_KEY</code> daalo.
          </div>
        )}
      </div>
    </div>
  );
}
