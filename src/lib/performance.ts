export const qualityLevels = [
  { name: "HIGH", dpr: 2, heroScale: 1, dust: 1, sections: true },
  { name: "MID", dpr: 1.25, heroScale: .75, dust: .75, sections: false },
  { name: "LOW", dpr: .65, heroScale: .5, dust: .5625, sections: false },
] as const;

let tier = 0;
export const getQuality = () => qualityLevels[tier];
export const renderStats = { calls: 0, triangles: 0, particles: 0, images: 0, dpr: 0 };

export function connectPerformance() {
  const params = new URLSearchParams(location.search);
  const forced = qualityLevels.findIndex(level => level.name.toLowerCase() === params.get("quality"));
  let saved = 0;
  try { saved = Number(sessionStorage.getItem("tedx:quality")) || 0; } catch { /* Optional storage */ }
  tier = forced >= 0 ? forced : Math.min(2, Math.max(0, Math.trunc(saved)));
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
  const submitted = { calls: 0, triangles: 0, particles: 0, images: 0 };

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
    if (event.key.toLowerCase() !== "p" || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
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
      if (document.hidden || (!visible && (forced >= 0 || tier === 2))) return;
      const start = visible ? performance.now() : 0;
      if (visible && renderStats.calls) {
        lastSubmission = now;
        submitted.calls = renderStats.calls;
        submitted.triangles = renderStats.triangles;
        submitted.particles = renderStats.particles;
        submitted.images = renderStats.images;
      }
      times[next] = now;
      deltas[next] = delta;
      next = (next + 1) % times.length;
      size = Math.min(size + 1, times.length);
      if (now - lastCheck >= 250) {
        lastCheck = now;
        samples.length = 0;
        let over20 = 0, recent = 0, recentSlow = 0;
        for (let i = 1; i <= size; i++) {
          const index = (next - i + times.length) % times.length;
          const age = now - times[index];
          if (age > 5000) break;
          const ms = deltas[index];
          if (visible) samples.push(ms);
          if (ms > 20) over20++;
          if (age <= 500) { recent++; if (ms > 20) recentSlow++; }
        }
        if (forced < 0 && tier < 2) {
          if (recent >= 5 && recentSlow > recent * .05) {
            slowSince ??= now;
            if (now - slowSince >= 2000) {
              tier++;
              slowSince = undefined;
              try { sessionStorage.setItem("tedx:quality", String(tier)); } catch { /* Optional storage */ }
            }
          } else slowSince = undefined;
        }
        if (visible && panel) {
          samples.sort((a, b) => a - b);
          const percentile = (p: number) => samples[Math.max(0, Math.ceil(samples.length * p) - 1)] ?? 0;
          const { calls, triangles, particles, images } = now - lastSubmission < 250 ? submitted : renderStats;
          const { dpr } = renderStats;
          panel.textContent = `p50 ${percentile(.5).toFixed(1)} ms  p95 ${percentile(.95).toFixed(1)} ms\n>20 ms / 5s ${over20}  long tasks ${longTasks}\n${particles} particles  DPR ${dpr.toFixed(2)}\n${calls} draws (${images} media)  ${triangles} triangles  ${getQuality().name}\noverlay ${(spent / Math.max(1, measured)).toFixed(3)} ms/frame`;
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
