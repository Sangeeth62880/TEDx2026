import { claimAnomaly, motionPriority, prefersReducedMotion } from "@/lib/motion";
import { DustDirector } from "./DustDirector";

export function connectFooterRise(canvas: HTMLCanvasElement, field: HTMLElement) {
  let gl: WebGL2RenderingContext | null = null;
  let director: DustDirector | undefined;
  let release: (() => void) | undefined;
  let frame = 0;
  let visible = false;
  let rising = false;

  function ensureDirector() {
    gl ??= canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      powerPreference: "high-performance",
    });
    if (!gl || gl.isContextLost()) return null;
    try {
      director ??= new DustDirector(gl, () => {});
    } catch {
      return null;
    }
    return { context: gl, dust: director };
  }

  function sizeCanvas() {
    const ratio = Math.min(devicePixelRatio, 1.5);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }

  function stopLoop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function clearDisplay() {
    stopLoop();
    canvas.removeAttribute("data-footer-rising");
    field.removeAttribute("data-lattice-active");
    if (gl && !gl.isContextLost()) gl.clear(gl.COLOR_BUFFER_BIT);
  }

  function startLattice() {
    if (!visible || rising || prefersReducedMotion() || document.hidden) return;
    const ready = ensureDirector();
    if (!ready) return;
    const { context, dust } = ready;
    sizeCanvas();
    canvas.setAttribute("data-footer-rising", "");
    field.setAttribute("data-lattice-active", "");
    dust.configureFooterLattice(field);
    stopLoop();
    function draw(now: number) {
      if (!visible || rising || document.hidden || context.isContextLost()) return;
      context.clear(context.COLOR_BUFFER_BIT);
      dust.draw(now);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  function finishRise() {
    rising = false;
    release?.();
    release = undefined;
    if (visible && !prefersReducedMotion() && !document.hidden) {
      startLattice();
      return;
    }
    clearDisplay();
  }

  function rise() {
    if (prefersReducedMotion()) return;
    stopLoop();
    release?.();
    release = undefined;
    const ready = ensureDirector();
    if (!ready) return;
    const { context, dust } = ready;
    release = claimAnomaly(motionPriority.interaction, finishRise);
    if (!release) return;
    rising = true;
    sizeCanvas();
    canvas.setAttribute("data-footer-rising", "");
    field.removeAttribute("data-lattice-active");
    const start = performance.now();
    dust.configureFooterRise(field);
    function draw(now: number) {
      if (now - start >= 800 || document.hidden || context.isContextLost()) return finishRise();
      context.clear(context.COLOR_BUFFER_BIT);
      dust.draw(now);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  function lost(event: Event) {
    event.preventDefault();
    rising = false;
    release?.();
    release = undefined;
    clearDisplay();
    director?.destroy();
    director = undefined;
  }

  function onVisibility() {
    if (document.hidden) {
      if (rising) finishRise();
      else clearDisplay();
    } else if (visible) {
      startLattice();
    }
  }

  function onResize() {
    if (visible || rising) sizeCanvas();
  }

  const intersection = new IntersectionObserver(
    ([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) startLattice();
      else if (!rising) clearDisplay();
    },
    { threshold: 0 },
  );
  intersection.observe(field);

  window.addEventListener("dust:rise", rise);
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", lost);

  return () => {
    intersection.disconnect();
    window.removeEventListener("dust:rise", rise);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", lost);
    rising = false;
    visible = false;
    release?.();
    release = undefined;
    clearDisplay();
    director?.destroy();
  };
}
