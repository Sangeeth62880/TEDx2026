type Quality = { name: "HIGH" | "MID" | "LOW"; dpr: number; heroScale: number; dust: number; sections: boolean };
/** `?quality=high|mid|low` holds one of these for the whole visit. */
export const qualityLevels: readonly Quality[] = [
  { name: "HIGH", dpr: 2, heroScale: 1, dust: 1, sections: true },
  { name: "MID", dpr: 1.25, heroScale: .75, dust: .75, sections: false },
  { name: "LOW", dpr: .65, heroScale: .5, dust: .5625, sections: false },
];
/**
 * The safety net for a machine that cannot keep up: a little less resolution and dust at a time, with every effect
 * still running. Only the last step also lowers the hero's frame rate.
 */
const steps: readonly Quality[] = [
  qualityLevels[0],
  { ...qualityLevels[0], dpr: 1.75, dust: .9 },
  { ...qualityLevels[0], dpr: 1.5, dust: .8 },
  { ...qualityLevels[0], dpr: 1.25, dust: .7 },
  { ...qualityLevels[0], dpr: 1, dust: .6 },
  qualityLevels[2],
];
/**
 * A step is taken after `patienceMs` below `slowFps`. If `tries` steps in a row do not bring `gain` more frames, the
 * hero is not what slows the page, so they are undone. `cap` is the even 30 fps of the browser's battery saver, which
 * no amount of saved work can lift.
 */
const net = { slowFps: 45, windowMs: 2000, patienceMs: 3000, gain: 1.1, tries: 3, cap: { from: 31, to: 36, share: .95 } };

let step = 0;
let held: Quality | undefined;
export const getQuality = () => held ?? steps[step];
export const renderStats = { calls: 0, triangles: 0, particles: 0, dpr: 0 };

export function connectPerformance() {
  const params = new URLSearchParams(location.search);
  const forced = qualityLevels.findIndex(level => level.name.toLowerCase() === params.get("quality"));
  held = qualityLevels[forced];
  /** Set once steps were tried and did not help. */
  let spentNet = false, before: { fps: number; step: number } | undefined;
  try {
    step = Math.min(steps.length - 1, Math.max(0, Math.trunc(Number(sessionStorage.getItem("tedx:quality")) || 0)));
    spentNet = sessionStorage.getItem("tedx:quality-kept") !== null;
  } catch { /* Optional storage */ }
  const settle = (next: number, reason: string) => {
    step = next;
    console.info(`[quality] ${reason}: step ${step} of ${steps.length - 1}, DPR ${steps[step].dpr}, dust ${steps[step].dust}`);
    try {
      sessionStorage.setItem("tedx:quality", String(step));
      if (spentNet) sessionStorage.setItem("tedx:quality-kept", "");
    } catch { /* Optional storage */ }
  };
  /** Judges the last two seconds. Loading and page changes say nothing about how the page runs. */
  function judge(now: number, frames: number, elapsed: number, even: number) {
    const root = document.documentElement;
    if (root.hasAttribute("data-loading") || root.hasAttribute("data-route-changing")) { reset(); return; }
    if (elapsed < net.windowMs * .9) return;
    const fps = frames * 1000 / elapsed;
    if (fps >= net.slowFps) { slowSince = before = undefined; return; }
    if (even >= frames * net.cap.share) { slowSince = undefined; return; }
    slowSince ??= now;
    if (now - slowSince < net.patienceMs) return;
    if (!before || fps >= before.fps * net.gain) before = { fps, step };
    if (step - before.step >= net.tries || step === steps.length - 1) {
      spentNet = true;
      if (step > before.step) settle(before.step, `${fps.toFixed(0)} fps either way, so the last steps are undone`);
    } else settle(step + 1, `${fps.toFixed(0)} fps for ${net.patienceMs / 1000} s`);
    slowSince = undefined;
    size = 0;
  }
  let visible = params.has("perf");
  let panel: HTMLOutputElement | undefined;
  let longTasks = 0;
  let tasks: PerformanceObserver | undefined;
  const times = new Float64Array(2048);
  const deltas = new Float32Array(times.length);
  const samples: number[] = [];
  let next = 0, size = 0, slowSince: number | undefined, lastCheck = -Infinity;
  let spent = 0, measured = 0;
  let lastSubmission = -Infinity;
  const submitted = { calls: 0, triangles: 0, particles: 0 };

  function toggle() {
    if (visible) {
      panel ??= document.body.appendChild(document.createElement("output"));
      panel.dataset.perfOverlay = "";
      panel.hidden = false;
    } else if (panel) panel.hidden = true;
  }
  if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
    tasks = new PerformanceObserver(list => { longTasks += list.getEntries().length; });
    tasks.observe({ type: "longtask" });
  }
  function key(event: KeyboardEvent) {
    if (event.key?.toLowerCase() !== "p" || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
      (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]"))) return;
    visible = !visible;
    toggle();
  }
  function reset() {
    size = 0;
    slowSince = undefined;
    lastCheck = -Infinity;
  }
  toggle();
  window.addEventListener("keydown", key);
  document.addEventListener("visibilitychange", reset);
  return {
    frame(now: number, delta: number) {
      if (document.hidden || (!visible && (held || spentNet))) return;
      const start = visible ? performance.now() : 0;
      if (visible && renderStats.calls) {
        lastSubmission = now;
        submitted.calls = renderStats.calls;
        submitted.triangles = renderStats.triangles;
        submitted.particles = renderStats.particles;
      }
      times[next] = now;
      deltas[next] = delta;
      next = (next + 1) % times.length;
      size = Math.min(size + 1, times.length);
      if (now - lastCheck >= 250) {
        lastCheck = now;
        samples.length = 0;
        let over20 = 0, frames = 0, elapsed = 0, even = 0;
        for (let i = 1; i <= size; i++) {
          const index = (next - i + times.length) % times.length;
          const age = now - times[index];
          if (age > 5000) break;
          const ms = deltas[index];
          if (visible) samples.push(ms);
          if (ms > 20) over20++;
          if (age < net.windowMs) { frames++; elapsed += ms; if (ms > net.cap.from && ms < net.cap.to) even++; }
          else if (!visible) break;
        }
        if (!held && !spentNet) judge(now, frames, elapsed, even);
        if (visible && panel) {
          samples.sort((a, b) => a - b);
          const percentile = (p: number) => samples[Math.max(0, Math.ceil(samples.length * p) - 1)] ?? 0;
          const { calls, triangles, particles } = now - lastSubmission < 250 ? submitted : renderStats;
          const { dpr } = renderStats;
          panel.textContent = `p50 ${percentile(.5).toFixed(1)} ms  p95 ${percentile(.95).toFixed(1)} ms\n>20 ms / 5s ${over20}  long tasks ${longTasks}\n${particles} particles  DPR ${dpr.toFixed(2)}\n${calls} draws  ${triangles} triangles  ${getQuality().name}\noverlay ${(spent / Math.max(1, measured)).toFixed(3)} ms/frame`;
        }
      }
      if (visible) { spent += performance.now() - start; measured++; }
    },
    destroy() {
      tasks?.disconnect();
      panel?.remove();
      window.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", reset);
    },
  };
}
