export type ObserverSample = Readonly<{
  x: number;
  y: number;
  u: number;
  v: number;
  vx: number;
  vy: number;
}>;

const smoothing = 0.18;
const initial: ObserverSample = { x: 0, y: 0, u: 0, v: 0, vx: 0, vy: 0 };
let sample = initial;
const pointer = { x: 0, y: 0, active: false, type: "" };
const listeners = new Set<() => void>();

export const observer = {
  getSnapshot: () => sample,
  getServerSnapshot: () => initial,
  getPointer: (): Readonly<typeof pointer> => pointer,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};

const clampUnit = (value: number) => Math.max(0, Math.min(1, value));

export function connectObserver() {
  const options = { passive: true } as const;
  let acquired = false;

  function acquire(event: PointerEvent) {
    if (!event.isPrimary) return;
    const latest = event.getCoalescedEvents?.().at(-1) ?? event;
    pointer.x = latest.clientX;
    pointer.y = latest.clientY;
    pointer.type = event.pointerType;
    pointer.active = true;
  }

  function move(event: PointerEvent) {
    if (event.pointerType !== "touch") acquire(event);
  }

  function leave(event: PointerEvent) {
    if (!event.relatedTarget && event.pointerType !== "touch") pointer.active = false;
  }

  function blur() {
    if (pointer.type !== "touch") pointer.active = false;
  }

  window.addEventListener("pointermove", move, options);
  window.addEventListener("pointerdown", acquire, options);
  window.addEventListener("pointerout", leave, options);
  window.addEventListener("blur", blur);

  return {
    update(deltaMs: number) {
      const { x, y, vx, vy } = sample;
      const first = pointer.active && !acquired;
      acquired = pointer.active;
      const dx = pointer.active ? pointer.x - x : 0;
      const dy = pointer.active ? pointer.y - y : 0;
      const nextX = first || (pointer.active && Math.abs(dx) < 0.01) ? pointer.x : x + dx * smoothing;
      const nextY = first || (pointer.active && Math.abs(dy) < 0.01) ? pointer.y : y + dy * smoothing;
      const rate = 1000 / Math.max(deltaMs, 1);
      const nextVx = first ? 0 : vx + ((nextX - x) * rate - vx) * smoothing;
      const nextVy = first ? 0 : vy + ((nextY - y) * rate - vy) * smoothing;
      const next = {
        x: nextX,
        y: nextY,
        u: clampUnit(nextX / window.innerWidth),
        v: clampUnit(nextY / window.innerHeight),
        vx: Math.abs(nextVx) < 0.1 ? 0 : nextVx,
        vy: Math.abs(nextVy) < 0.1 ? 0 : nextVy,
      };
      if (next.x === x && next.y === y && next.vx === vx && next.vy === vy && next.u === sample.u && next.v === sample.v) return;
      sample = next;
      listeners.forEach((listener) => listener());
    },
    destroy() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", acquire);
      window.removeEventListener("pointerout", leave);
      window.removeEventListener("blur", blur);
      Object.assign(pointer, { x: 0, y: 0, active: false, type: "" });
      sample = initial;
      listeners.forEach((listener) => listener());
    },
  };
}
