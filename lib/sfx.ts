let ctx: AudioContext | null = null;
let muted = false;

export function setSfxMuted(v: boolean) {
  muted = v;
}

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(o: {
  f0: number;
  f1?: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + (o.delay ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? "triangle";
  osc.frequency.setValueAtTime(o.f0, t0);
  if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t0 + o.dur);
  const peak = o.gain ?? 0.05;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + o.dur + 0.02);
}

const STAGE_NOTES = [392, 440, 494, 523, 587, 659];

export const sfx = {
  click() {
    tone({ f0: 1250, f1: 820, dur: 0.045, type: "triangle", gain: 0.045 });
  },
  pop() {
    tone({ f0: 480, f1: 170, dur: 0.09, type: "sine", gain: 0.09 });
    tone({ f0: 1600, f1: 1200, dur: 0.03, type: "square", gain: 0.02 });
  },
  stage(id: number) {
    tone({ f0: STAGE_NOTES[(id - 1) % STAGE_NOTES.length] ?? 440, dur: 0.07, type: "square", gain: 0.03 });
  },
  chime() {
    tone({ f0: 659.25, dur: 0.16, type: "triangle", gain: 0.07 });
    tone({ f0: 880, dur: 0.22, type: "triangle", gain: 0.07, delay: 0.12 });
  },
};
