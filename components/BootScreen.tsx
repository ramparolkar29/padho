"use client";

import { useEffect, useState } from "react";
import { PixelCrab } from "@/components/PixelCrab";
import { alreadyBooted, finishBoot } from "@/lib/boot";

const LINES = [
  "padho//boot  v1.0.4",
  "> mount sources ........ 4/4 ok",
  "> load profile ......... ai-ml-builder",
  "> warm ranker .......... 118 items",
  "> handoff -> scout ..... go",
];

export function BootScreen() {
  const [phase, setPhase] = useState<"idle" | "in" | "out" | "gone">("idle");
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || alreadyBooted()) {
      setPhase("gone");
      finishBoot();
      return;
    }

    setPhase("in");
    document.body.style.overflow = "hidden";

    const timers: ReturnType<typeof setTimeout>[] = [];
    let ended = false;

    const end = (fast: boolean) => {
      if (ended) return;
      ended = true;
      timers.forEach(clearTimeout);
      setPhase("out");
      window.setTimeout(() => {
        setPhase("gone");
        finishBoot();
      }, fast ? 200 : 380);
    };

    LINES.forEach((_, i) => {
      timers.push(setTimeout(() => setShown(i + 1), 260 + i * 300));
    });
    timers.push(setTimeout(() => end(false), 260 + LINES.length * 300 + 620));

    const skip = () => end(true);
    window.addEventListener("pointerdown", skip);
    window.addEventListener("keydown", skip);

    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
    };
  }, []);

  useEffect(() => {
    if (phase === "gone") document.body.style.overflow = "";
  }, [phase]);

  if (phase !== "in" && phase !== "out") return null;

  return (
    <div className={`boot ${phase === "out" ? "is-out" : ""}`} aria-hidden>
      <div className="boot-grid" />
      <div className="boot-inner">
        <div className="boot-head">
          <span>sys.boot · padho</span>
          <span>v1.0.4 · ist</span>
        </div>
        <div className="boot-term">
          {LINES.slice(0, shown).map((l, i) => (
            <div key={i} className={`boot-line ${i === 0 ? "is-title" : ""}`}>
              {l}
              {i === shown - 1 && <span className="boot-caret">▌</span>}
            </div>
          ))}
        </div>
        <div className="boot-bar">
          <span style={{ width: `${(shown / LINES.length) * 100}%` }} />
        </div>
        <div className="boot-foot">
          <span className="boot-crab">
            <PixelCrab size={44} color="#e0613e" />
          </span>
          <span>click / key · skip</span>
        </div>
      </div>
    </div>
  );
}
