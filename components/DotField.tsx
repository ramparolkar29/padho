"use client";

import { useEffect, useRef } from "react";

const SPACING = 22;

export function DotField() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;

    let w = 0;
    let h = 0;
    let mx = -9999;
    let my = -9999;
    let hasPointer = false;
    let raf = 0;
    const ripples: { x: number; y: number; t0: number }[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const onMove = (e: PointerEvent) => {
      mx = e.clientX;
      my = e.clientY;
      hasPointer = true;
    };
    const onLeave = () => {
      hasPointer = false;
    };
    const onDown = (e: PointerEvent) => {
      if (ripples.length > 6) ripples.shift();
      ripples.push({ x: e.clientX, y: e.clientY, t0: performance.now() });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerleave", onLeave);

    const draw = (now: number) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, w, h);
      const waveY = ((t * 26) % (h + 260)) - 130;

      for (let y = 0; y < h + SPACING; y += SPACING) {
        for (let x = 0; x < w + SPACING; x += SPACING) {
          let r = 0;
          let g = 0;
          let b = 0;
          let a = 0;
          let size = 0;

          const dw = Math.abs(y - waveY);
          if (dw < 34) {
            const k = (1 - dw / 34) * 0.15;
            r = 31;
            g = 160;
            b = 85;
            a = k;
            size = 1.7;
          }

          if (fine && hasPointer) {
            const d = Math.hypot(x - mx, y - my);
            if (d < 150) {
              const k = (1 - d / 150) ** 2;
              r = r + (224 - r) * k;
              g = g + (97 - g) * k;
              b = b + (62 - b) * k;
              a = Math.max(a, 0.08 + k * 0.72);
              size = Math.max(size, 1.2 + k * 2.4);
            }
          }

          for (const rp of ripples) {
            const age = (now - rp.t0) / 1000;
            if (age > 1.1) continue;
            const rad = age * 260;
            const d = Math.abs(Math.hypot(x - rp.x, y - rp.y) - rad);
            if (d < 26) {
              const k = (1 - d / 26) * (1 - age / 1.1);
              r = r + (224 - r) * k;
              g = g + (97 - g) * k;
              b = b + (62 - b) * k;
              a = Math.max(a, k * 0.85);
              size = Math.max(size, 1.4 + k * 2.4);
            }
          }

          if (a > 0.01) {
            ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(x, y, Math.max(1, size), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        if ((now - ripples[i].t0) / 1000 > 1.1) ripples.splice(i, 1);
      }
      raf = requestAnimationFrame(draw);
    };

    if (reduced) {
      draw(performance.now());
      cancelAnimationFrame(raf);
    } else {
      raf = requestAnimationFrame(draw);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas ref={ref} className="dot-field" aria-hidden />;
}
