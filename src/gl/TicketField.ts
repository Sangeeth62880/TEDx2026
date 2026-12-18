import { AttentionField } from "./AttentionField";
import { observer } from "@/lib/observer";
import { prefersReducedMotion } from "@/lib/motion";

export function connectTicketField(canvas: HTMLCanvasElement) {
  const frame = document.querySelector<HTMLElement>("[data-ticket-frame]");
  const pass = document.querySelector<HTMLElement>("[data-ticket-pass]");
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
  if (!gl || !pass || !frame) return;
  const field = new AttentionField(gl, () => undefined);
  const mask = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, mask);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  let pending = 0;
  function paint(now: number) {
    pending = 0;
    if (!gl || !pass || !frame || !mask || gl.isContextLost()) return;
    const surface = canvas.getBoundingClientRect();
    const bounds = frame.getBoundingClientRect();
    const badge = pass.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio, 1.5);
    const width = Math.max(1, Math.round(surface.width * dpr));
    const height = Math.max(1, Math.round(surface.height * dpr));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (bounds.bottom <= 0 || bounds.top >= innerHeight) { field.pause(); return; }
    const point = observer.getPointer();
    field.draw({
      now, bootAt: now - 1200, progress: 0, entry: 1, still: true, intro: true,
      surface, frame: bounds, lattice: bounds, plane: badge, mobile: innerWidth < 768,
      head: [badge.left + badge.width / 2, badge.top + badge.height / 2],
      pointer: { ...point, active: point.active && point.type !== "touch" && !prefersReducedMotion() },
      overFigure: false, opacity: .07, clearRadius: .12,
      portrait: mask,
      viewport: {
        x: (badge.left - surface.left) * dpr, y: height - (badge.bottom - surface.top) * dpr,
        width: badge.width * dpr, height: badge.height * dpr,
      },
    });
    canvas.dataset.ticketFieldPainted = "";
  }
  const wake = () => { if (!pending && !document.hidden) pending = requestAnimationFrame(paint); };
  const resize = new ResizeObserver(wake);
  resize.observe(frame);
  resize.observe(pass);
  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", wake);
  wake();

  return () => {
    cancelAnimationFrame(pending);
    resize.disconnect();
    window.removeEventListener("scroll", wake);
    window.removeEventListener("resize", wake);
    delete canvas.dataset.ticketFieldPainted;
    field.destroy();
    gl.deleteTexture(mask);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
}
