"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const HOLD_MS = 900;

export function SendDigest() {
  const [phase, setPhase] = useState<"idle" | "sending" | "ok" | "cooldown" | "fail">("idle");
  const [msg, setMsg] = useState("");
  const [hold, setHold] = useState(0);
  const raf = useRef<number | null>(null);
  const started = useRef(0);

  const stopHold = useCallback(() => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
    setHold(0);
  }, []);

  useEffect(() => stopHold, [stopHold]);

  const send = async () => {
    setHold(0);
    setPhase("sending");
    setMsg("");
    try {
      const res = await fetch("/api/digest", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.ok) {
        setPhase("ok");
        setMsg(`${data.picks} picks bheje → ${data.to}`);
      } else if (data.code === "COOLDOWN") {
        setPhase("cooldown");
        setMsg(`abhi bheja tha · ${data.retryInSec}s baad`);
      } else if (data.code === "MAIL_SETUP_PENDING") {
        setPhase("fail");
        setMsg(`mail setup pending: ${(data.missing as string[]).join(", ")}`);
      } else if (data.code === "NO_PICKS") {
        setPhase("fail");
        setMsg("aaj koi pick nahi mila");
      } else {
        setPhase("fail");
        setMsg(data.code === "SEND_FAILED" ? `send fail: ${data.detail}` : "kuch galat hua · dobara");
      }
    } catch {
      setPhase("fail");
      setMsg("network issue · dobara try karo");
    }
  };

  const beginHold = () => {
    if (phase === "sending" || raf.current !== null) return;
    started.current = performance.now();
    const loop = (t: number) => {
      const p = Math.min(1, (t - started.current) / HOLD_MS);
      setHold(p);
      if (p >= 1) {
        raf.current = null;
        void send();
        return;
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
  };

  return (
    <div className="owner-action">
      <button
        className={`btn-mini owner-send ${hold > 0 ? "is-hold" : ""}`}
        onPointerDown={beginHold}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            beginHold();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") stopHold();
        }}
        onContextMenu={(e) => e.preventDefault()}
        disabled={phase === "sending"}
        aria-label="Hold to send digest"
      >
        <span className="owner-fill" style={{ width: `${Math.round(hold * 100)}%` }} />
        <span className="owner-send-label">
          {phase === "sending" ? "✉ sending…" : hold > 0 ? "hold…" : "✉ hold to send"}
        </span>
      </button>
      {msg && (
        <span className={`owner-note is-${phase === "ok" ? "good" : phase === "sending" ? "warn" : "bad"}`}>
          {msg}
        </span>
      )}
    </div>
  );
}
