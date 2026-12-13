let resolveDone: (() => void) | null = null;
let finished = false;

const done = new Promise<void>((res) => {
  resolveDone = res;
});

export const bootDone = done;

export function finishBoot() {
  if (finished) return;
  finished = true;
  try {
    sessionStorage.setItem("padho.booted", "1");
  } catch {}
  resolveDone?.();
}

export function alreadyBooted(): boolean {
  try {
    return sessionStorage.getItem("padho.booted") === "1";
  } catch {
    return false;
  }
}
