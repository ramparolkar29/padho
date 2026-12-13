"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { bootDone } from "@/lib/boot";

const SEEN_KEY = "padho.intro.seen.v1";

const PORTRAIT = { src: "/intro/padho_launch.mp4", poster: "/intro/poster.jpg" };
const WIDE = { src: "/intro/padho_launch_wide.mp4", poster: "/intro/poster_wide.jpg" };

export function IntroReel() {
  const [show, setShow] = useState(false);
  const [media, setMedia] = useState(PORTRAIT);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let cancelled = false;
    void bootDone.then(() => {
      if (cancelled) return;
      let seen = false;
      try {
        seen = localStorage.getItem(SEEN_KEY) === "1";
      } catch {}
      const force = new URLSearchParams(window.location.search).get("intro") === "1";
      if (seen && !force) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        try {
          localStorage.setItem(SEEN_KEY, "1");
        } catch {}
        return;
      }
      document.body.style.overflow = "hidden";
      const wide = window.matchMedia("(min-width: 900px) and (orientation: landscape)").matches;
      setMedia(wide ? WIDE : PORTRAIT);
      setShow(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!show) return;
    const t = window.setTimeout(() => {
      if (videoRef.current?.paused) setPaused(true);
    }, 900);
    return () => window.clearTimeout(t);
  }, [show]);

  const close = useCallback(() => {
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {}
    document.body.style.overflow = "";
    setShow(false);
  }, []);

  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [show, close]);

  if (!show) return null;

  const toggleSound = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (v.paused) void v.play().catch(() => {});
  };

  const playWithSound = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    setMuted(false);
    void v.play().catch(() => {});
  };

  return (
    <div className="intro" role="dialog" aria-modal="true" aria-label="padho launch reel">
      <div className="intro-dots" aria-hidden />
      <div className="intro-top">
        <span className="intro-brand">
          padho<span>.</span>
        </span>
        <button type="button" className="intro-skip" onClick={close}>
          skip intro →
        </button>
      </div>
      <div className="intro-stage">
        <video
          ref={videoRef}
          key={media.src}
          className="intro-video"
          src={media.src}
          poster={media.poster}
          autoPlay
          muted
          playsInline
          preload="auto"
          onClick={toggleSound}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (v.duration) setProgress(v.currentTime / v.duration);
          }}
          onPlay={() => setPaused(false)}
          onPause={() => setPaused(true)}
          onEnded={close}
        />
        {paused && (
          <button type="button" className="intro-play" onClick={playWithSound} aria-label="play intro with sound">
            ▶
          </button>
        )}
      </div>
      <div className="intro-bottom">
        <button
          type="button"
          className={`intro-sound ${muted ? "" : "is-on"}`}
          onClick={toggleSound}
        >
          {muted ? "tap for sound" : "sound on · tap to mute"}
        </button>
        <div className="intro-bar" aria-hidden>
          <i style={{ width: `${Math.min(progress * 100, 100)}%` }} />
        </div>
        <span className="intro-hint">esc · skip</span>
      </div>
    </div>
  );
}
