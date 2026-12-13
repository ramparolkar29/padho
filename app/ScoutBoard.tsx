"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PixelCrab } from "@/components/PixelCrab";
import { BootScreen } from "@/components/BootScreen";
import { DotField } from "@/components/DotField";
import { IntroReel } from "@/components/IntroReel";
import { ScoutCursor } from "@/components/ScoutCursor";
import { bootDone } from "@/lib/boot";
import { setSfxMuted, sfx } from "@/lib/sfx";
import type { Pick } from "@/lib/types";
import { CertsSection } from "./CertsSection";

type StageState = "idle" | "run" | "done" | "pending";

interface Stage {
  id: number;
  title: string;
  sub: string;
  note: string;
  state: StageState;
  tint: string;
  crab: string;
}

const INITIAL_STAGES: Stage[] = [
  { id: 1, title: "Scouts", sub: "4 real sources", note: "waiting", state: "idle", tint: "#e4f4ec", crab: "#2f9e6e" },
  { id: 2, title: "Free Filter", sub: "free-only rule", note: "waiting", state: "idle", tint: "#e7efff", crab: "#4a7dff" },
  { id: 3, title: "Ranker", sub: "profile match", note: "waiting", state: "idle", tint: "#ffefe4", crab: "#e0613e" },
  { id: 4, title: "Writer", sub: "hinglish 3-liner", note: "waiting", state: "idle", tint: "#efeaff", crab: "#8a63ff" },
  { id: 5, title: "Approval Desk", sub: "1 tap · optional", note: "waiting", state: "idle", tint: "#ffe9f0", crab: "#e2568b" },
  { id: 6, title: "Deliver", sub: "email + live feed", note: "waiting", state: "idle", tint: "#fff4dd", crab: "#d99a12" },
];

type Ev =
  | { type: "step"; id: number; state: StageState; note?: string }
  | { type: "source"; name: string; ok: boolean; count: number; ms: number }
  | { type: "stats"; scanned: number; free: number; picks: number; sources: number }
  | { type: "picks"; items: Pick[] }
  | { type: "pick-update"; id: string; why: string; whyBy: "llm" | "template" }
  | { type: "log"; text: string }
  | { type: "done" };

const STATUS_LABEL: Record<StageState, string> = {
  idle: "waiting",
  run: "running…",
  done: "done",
  pending: "setup pending",
};

const SRC_ABBR: Record<string, { letter: string; bg: string; fg: string }> = {
  "Microsoft Learn": { letter: "M", bg: "#e7efff", fg: "#2f5bd6" },
  freeCodeCamp: { letter: "f", bg: "#e4f4ec", fg: "#1f7a50" },
  "Hugging Face": { letter: "H", bg: "#fff4dd", fg: "#a06c00" },
  "Dev.to": { letter: "D", bg: "#efeaff", fg: "#5b3fd6" },
};

const TICKER = [
  "4 live sources",
  "microsoft learn",
  "freecodecamp",
  "hugging face learn",
  "dev.to",
  "free-only rule",
  "profile · ai/ml builder",
  "email digest · 9am ist",
  "0 logins",
];

function time(): string {
  return new Date().toLocaleTimeString("en-GB", { hour12: false });
}

export function ScoutBoard() {
  const [stages, setStages] = useState<Stage[]>(INITIAL_STAGES);
  const [logs, setLogs] = useState<string[]>([]);
  const [stats, setStats] = useState<{ scanned: number; free: number; picks: number; sources: number } | null>(null);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [plan, setPlan] = useState<Record<string, true>>({});
  const [runSeq, setRunSeq] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [mission, setMission] = useState(false);
  const [flash, setFlash] = useState(false);
  const [hud, setHud] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const consoleRef = useRef<HTMLDivElement | null>(null);
  const burstRef = useRef<HTMLDivElement | null>(null);
  const autoRan = useRef(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("padho.plan");
      if (raw) setPlan(JSON.parse(raw));
    } catch {}
  }, []);

  useEffect(() => {
    try {
      if (localStorage.getItem("padho.sound") === "off") {
        setSoundOn(false);
        setSfxMuted(true);
      }
    } catch {}
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest("button, a");
      if (!el || el.closest("[data-sfx]")) return;
      sfx.click();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const toggleSound = () => {
    const next = !soundOn;
    if (next) {
      setSfxMuted(false);
      sfx.click();
    } else {
      sfx.click();
      setSfxMuted(true);
    }
    setSoundOn(next);
    try {
      localStorage.setItem("padho.sound", next ? "on" : "off");
    } catch {}
  };

  useEffect(() => {
    if (consoleRef.current) consoleRef.current.scrollTop = consoleRef.current.scrollHeight;
  }, [logs]);

  const handle = useCallback((ev: Ev) => {
    switch (ev.type) {
      case "step":
        setStages((s) =>
          s.map((st) => (st.id === ev.id ? { ...st, state: ev.state, note: ev.note ?? st.note } : st))
        );
        if (ev.state === "done") sfx.stage(ev.id);
        break;
      case "log":
        setLogs((l) => [...l.slice(-60), `${time()}  ${ev.text}`]);
        break;
      case "stats":
        setStats({ scanned: ev.scanned, free: ev.free, picks: ev.picks, sources: ev.sources });
        break;
      case "picks":
        setPicks(ev.items);
        break;
      case "pick-update":
        setPicks((ps) =>
          ps.map((p) => (p.id === ev.id ? { ...p, why: ev.why, whyBy: ev.whyBy } : p))
        );
        break;
      case "done":
        setRunning(false);
        sfx.chime();
        setMission(true);
        setFlash(true);
        if (flashTimer.current) clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => setFlash(false), 1000);
        break;
    }
  }, []);

  const run = useCallback(async () => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setStarted(true);
    setRunning(true);
    setRunSeq((n) => n + 1);
    setStages(INITIAL_STAGES.map((s) => ({ ...s })));
    setStats(null);
    setPicks([]);
    setMission(false);
    setFlash(false);
    setLogs([`${time()}  padho@scout:~$ run scout --live`]);

    try {
      const res = await fetch("/api/scout", { signal: ctrl.signal });
      if (!res.ok || !res.body) throw new Error(`status ${res.status}`);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let idx: number;
        while ((idx = buf.indexOf("\n\n")) >= 0) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const line = chunk.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          try {
            handle(JSON.parse(line.slice(6)) as Ev);
          } catch {}
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setLogs((l) => [...l, `${time()}  ✗ connection lost · run again`]);
      }
    } finally {
      if (!ctrl.signal.aborted) setRunning(false);
    }
  }, [handle]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    void bootDone.then(() => {
      if (cancelled || autoRan.current) return;
      autoRan.current = true;
      timer = setTimeout(() => run(), 280);
    });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [run]);

  useEffect(() => {
    const onScroll = () => setHud(window.scrollY > 620);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    };
  }, []);

  const burst = (x: number, y: number) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const host = burstRef.current;
    if (!host) return;
    const colors = ["#e0613e", "#2f9e6e", "#8a63ff", "#d99a12"];
    for (let i = 0; i < 12; i++) {
      const s = document.createElement("span");
      s.className = "burst-p";
      const a = Math.random() * Math.PI * 2;
      const d = 26 + Math.random() * 36;
      s.style.left = `${x}px`;
      s.style.top = `${y}px`;
      s.style.background = colors[i % colors.length];
      s.style.setProperty("--dx", `${Math.cos(a) * d}px`);
      s.style.setProperty("--dy", `${Math.sin(a) * d}px`);
      s.style.animationDelay = `${Math.random() * 60}ms`;
      host.appendChild(s);
      setTimeout(() => s.remove(), 800);
    }
  };

  const togglePlan = (id: string, e?: React.MouseEvent<HTMLButtonElement>) => {
    const adding = !plan[id];
    setPlan((p) => {
      const next = { ...p };
      if (next[id]) delete next[id];
      else next[id] = true;
      try {
        localStorage.setItem("padho.plan", JSON.stringify(next));
      } catch {}
      return next;
    });
    if (adding) {
      sfx.pop();
      if (e) burst(e.clientX, e.clientY);
    } else {
      sfx.click();
    }
  };

  const doneCount = stages.filter((s) => s.state === "done").length;

  return (
    <>
      <DotField />
      <div className="film-vignette" aria-hidden />
      <div className="film-grain" aria-hidden />
      <ScoutCursor />
      <BootScreen />
      <IntroReel />
      <div className="container">
      <nav className="top">
        <div className="brand">
          <PixelCrab size={24} color="#e0613e" />
          padho<span className="brand-dot">.</span>
        </div>
        <div className="nav-right">
          <div className="chips">
            <span className="chip">
              <span className="chip-dot" /> agent live
            </span>
            <span className="chip">6 stages · 0 logins</span>
          </div>
          <button
            className={`chip sound-toggle ${soundOn ? "is-on" : "is-off"}`}
            onClick={toggleSound}
            data-sfx="mute"
            aria-pressed={soundOn}
            aria-label={soundOn ? "Sound on — mute karo" : "Sound off — unmute karo"}
            title="sound effects"
          >
            <span className="chip-dot" /> sfx {soundOn ? "on" : "off"}
          </button>
        </div>
      </nav>

      <div className={`hud ${hud ? "is-on" : ""}`} aria-hidden>
        <div className="hud-inner">
          <span className="hud-dot" /> {running ? "scouting" : "idle"}
          <span>{picks.length} picks</span>
          <span>{stats ? `${stats.sources}/4` : "—"} src</span>
          <span className="hud-segs">
            {stages.map((st) => (
              <i key={st.id} className={st.state === "done" ? "done" : st.state === "run" ? "run" : ""} />
            ))}
          </span>
        </div>
      </div>

      <header className="hero">
        <div className="hero-ghost" aria-hidden>
          FREE COURSES
        </div>
        <div className="eyebrow">free course scout · built for you</div>
        <h1 className="hero-title">
          Free courses,
          <br />
          roz <span className="mark">apne aap</span>.
        </h1>
        <div className="hero-row">
          <button className="btn-primary" onClick={run} disabled={running}>
            {running ? "🦀 scouting…" : started ? "▶ Run again" : "▶ Run scout now"}
          </button>
          <span className="hero-note">// page khulte hi bhi khud chalta hai · sab real</span>
        </div>
        <div className="hero-mascot">
          <PixelCrab size={96} color="#e0613e" className="float" />
          <svg className="doodle" viewBox="0 0 120 90" fill="none">
            <path
              d="M10 14 C 44 2, 96 10, 104 54"
              stroke="#17150f"
              strokeWidth="2.5"
              strokeDasharray="7 6"
              strokeLinecap="round"
            />
            <path d="M96 46 L106 56 L90 60" stroke="#17150f" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </header>

      <div className="ticker" aria-hidden>
        <div className="ticker-track">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i} className="ticker-item">
              {t}
            </span>
          ))}
        </div>
      </div>

      <div className={`console ${flash ? "is-flash" : ""}`}>
        <div className="console-head">
          <span>live · scout.log</span>
          <span>{running ? "RUNNING" : started ? "IDLE" : "BOOT"}</span>
        </div>
        <div className="console-body" ref={consoleRef}>
          {logs.map((l, i) => (
            <div key={i} className={l.includes("✗") ? "lvl-err" : undefined}>
              {l}
            </div>
          ))}
        </div>
      </div>

      {mission && picks.length > 0 && (
        <div className="mission-band" role="status">
          <div className="mission-stamp">PICKS LOCKED</div>
          <div className="mission-copy">
            <b>{picks.length} picks ready</b>
            <span className="mission-meta">
              {stats?.scanned ?? "—"} scanned · {stats?.sources ?? "—"}/4 sources · live feed public · email private
            </span>
          </div>
        </div>
      )}

      <div className="stats">
        <div className="stat stat-dark">
          <div className="n">{stats ? stats.scanned.toLocaleString() : "—"}</div>
          <div className="l">items scanned</div>
        </div>
        <div className="stat">
          <div className="n">{stats ? stats.free.toLocaleString() : "—"}</div>
          <div className="l">free & unique</div>
        </div>
        <div className="stat">
          <div className="n">{stats ? stats.picks : "—"}</div>
          <div className="l">aaj ke picks</div>
        </div>
        <div className="stat">
          <div className="n">{stats ? `${stats.sources}/4` : "—"}</div>
          <div className="l">sources live</div>
        </div>
      </div>

      <section className={`machine ${running ? "is-running" : ""}`}>
        <div className="scan-beam" aria-hidden />
        <div className="section-head">
          <div>
            <div className="eyebrow">the machine</div>
            <h2>Chhe kekde, ek kaam.</h2>
          </div>
          <div className="section-note">// har stage real chalti hai, costume nahi</div>
        </div>
        <div className="progress-meta">
          <span>pipeline progress</span>
          <span>
            {doneCount}/6 stages
          </span>
        </div>
        <div className="progress" aria-hidden>
          {stages.map((st) => (
            <span
              key={st.id}
              className={`seg is-${st.state}`}
              style={{ ["--seg" as string]: st.crab }}
            />
          ))}
        </div>
        <div className="board">
          {stages.map((st) => (
            <div key={st.id} className={`stage is-${st.state}`}>
              <div className="stage-top">
                <span className="pill-num">{String(st.id).padStart(2, "0")} / 06</span>
                <span className="crab-tile" style={{ ["--tint" as string]: st.tint }}>
                  <PixelCrab size={30} color={st.crab} />
                </span>
              </div>
              <h3>{st.title}</h3>
              <div className="sub">{st.sub}</div>
              <div className="note">{st.note}</div>
              <div className="status">
                <span className="d" /> {STATUS_LABEL[st.state]}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="feed-section">
        <div className="section-head">
          <div>
            <div className="eyebrow">aaj ke picks</div>
            <h2>Jo mila, free hai — link kholo.</h2>
          </div>
          <div className="section-note">// rank = tumhare profile match</div>
        </div>

        {picks.length === 0 && running && (
          <div className="loading-row">
            <PixelCrab size={26} color="#e0613e" className="bounce" />
            <PixelCrab size={26} color="#2f9e6e" className="bounce bounce-2" />
            <PixelCrab size={26} color="#8a63ff" className="bounce bounce-3" />
            <span>kekde dhoondh rahe hain…</span>
          </div>
        )}

        <div className="feed">
          {picks.length === 0 && running
            ? Array.from({ length: 4 }).map((_, i) => <div key={i} className="sk" />)
            : picks.map((p, i) => {
                const src = SRC_ABBR[p.source] ?? { letter: p.source[0], bg: "#f1efe9", fg: "#17150f" };
                const inPlan = !!plan[p.id];
                return (
                  <article
                    key={`${p.id}:${runSeq}`}
                    className="pick"
                    style={{ animationDelay: `${Math.min(i, 7) * 45}ms` }}
                  >
                    <div className="pick-top">
                      <span className="src-tile" style={{ background: src.bg, color: src.fg }}>
                        {src.letter}
                      </span>
                      <span className="rank">rank {String(i + 1).padStart(2, "0")}</span>
                      {i === 0 && <span className="picked">picked</span>}
                    </div>
                    <h3>
                      <a href={p.url} target="_blank" rel="noreferrer">
                        {p.title}
                      </a>
                    </h3>
                    <div className="meta">
                      <span>{p.kind}</span>
                      <span>{p.source}</span>
                      {p.duration && <span>{p.duration}</span>}
                      {p.level && <span>{p.level}</span>}
                      <span className={p.whyBy === "llm" ? "chip-ai" : undefined}>
                        {p.whyBy === "llm" ? "✦ ai summary" : "template"}
                      </span>
                    </div>
                    <p className="why">{p.why}</p>
                    <div className="pick-foot">
                      <div className="score">
                        <div className="lbl">
                          <span>match</span>
                          <span>{p.score}/100</span>
                        </div>
                        <div className="bar">
                          <i style={{ width: `${p.score}%` }} />
                        </div>
                      </div>
                      <a className="open" href={p.url} target="_blank" rel="noreferrer">
                        open ↗
                      </a>
                      <button
                        className={`btn-mini ${inPlan ? "on" : ""}`}
                        onClick={(e) => togglePlan(p.id, e)}
                        data-sfx="pop"
                      >
                        {inPlan ? "✓ in plan" : "add to plan"}
                      </button>
                    </div>
                  </article>
                );
              })}
        </div>

        {started && !running && picks.length === 0 && (
          <div className="empty">Koi source live nahi mila — network check karke dobara run karo.</div>
        )}
      </section>

      <CertsSection />

      <footer>
        <span>
          sources: microsoft learn · freecodecamp · hugging face · dev.to — live fetch, koi fake data nahi
        </span>
        <span>public demo site · email digest private (owner panel)</span>
      </footer>

      <div ref={burstRef} className="burst-layer" aria-hidden />
      </div>
    </>
  );
}
