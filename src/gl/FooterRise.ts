import { claimAnomaly, motionPriority, prefersReducedMotion } from "@/lib/motion";
import { DustDirector } from "./DustDirector";

export function connectFooterRise(canvas: HTMLCanvasElement, field: HTMLElement) {
  let gl: WebGL2RenderingContext | null = null;
  let director: DustDirector | undefined;
  let release: (() => void) | undefined;
  let frame = 0;

  function finish() {
    cancelAnimationFrame(frame);
    canvas.removeAttribute("data-footer-rising");
    release?.();
    release = undefined;
    if (gl && !gl.isContextLost()) gl.clear(gl.COLOR_BUFFER_BIT);
  }

  function rise() {
    if (prefersReducedMotion()) return;
    finish();
    gl ??= canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
    if (!gl || gl.isContextLost()) return;
    const context = gl;
    try {
      director ??= new DustDirector(context, () => {});
    } catch {
      return;
    }
    release = claimAnomaly(motionPriority.interaction, finish);
    if (!release) return;
    const ratio = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    canvas.setAttribute("data-footer-rising", "");
    const start = performance.now();
    director.configureFooterRise(field);
    function draw(now: number) {
      if (now - start >= 800 || document.hidden || context.isContextLost()) return finish();
      context.clear(context.COLOR_BUFFER_BIT);
      director?.draw(now);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  function lost(event: Event) {
    event.preventDefault();
    finish();
    director?.destroy();
    director = undefined;
  }

  window.addEventListener("dust:rise", rise);
  canvas.addEventListener("webglcontextlost", lost);
  return () => {
    window.removeEventListener("dust:rise", rise);
    canvas.removeEventListener("webglcontextlost", lost);
    finish();
    director?.destroy();
  };
}
