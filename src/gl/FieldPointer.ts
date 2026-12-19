const smoothing = .18;

/**
 * The mouse, for the hero's background lines only. Nothing else on the site may follow the pointer.
 * The listeners only store coordinates; the field reads them while the hero is being drawn.
 */
export class FieldPointer {
  private readonly fine = matchMedia("(hover: hover) and (pointer: fine)");
  private readonly raw = { x: 0, y: 0, active: false };
  private readonly smooth = { x: 0, y: 0, active: false };
  private last = 0;

  connect() {
    window.addEventListener("pointermove", this.move, { passive: true });
    window.addEventListener("pointerout", this.leave, { passive: true });
    window.addEventListener("blur", this.blur);
  }

  private move = (event: PointerEvent) => {
    if (!event.isPrimary || event.pointerType === "touch") return;
    this.raw.x = event.clientX;
    this.raw.y = event.clientY;
    this.raw.active = true;
  };
  private leave = (event: PointerEvent) => { if (!event.relatedTarget) this.raw.active = false; };
  private blur = () => { this.raw.active = false; };

  /** The followed position: 18% of the way to the mouse every 60th of a second, starting on it when it enters. */
  sample(now: number) {
    const { raw, smooth } = this;
    const active = raw.active && this.fine.matches;
    const step = !smooth.active ? 1 : 1 - (1 - smoothing) ** ((now - this.last) * .06);
    if (active) {
      smooth.x += (raw.x - smooth.x) * step;
      smooth.y += (raw.y - smooth.y) * step;
    }
    smooth.active = active;
    this.last = now;
    return smooth;
  }

  over(box: Pick<DOMRectReadOnly, "left" | "right" | "top" | "bottom">) {
    const { x, y, active } = this.raw;
    return active && this.fine.matches && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  }

  destroy() {
    window.removeEventListener("pointermove", this.move);
    window.removeEventListener("pointerout", this.leave);
    window.removeEventListener("blur", this.blur);
  }
}
