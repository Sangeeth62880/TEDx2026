/** Measures successive active compositor frames. Hidden and idle time are excluded. */
export class ParticleBudget {
  private start?: number;
  private frames = 0;
  count: number;

  constructor(initial: number, private readonly minimum: number) {
    this.count = initial;
  }

  resetWindow() {
    this.start = undefined;
    this.frames = 0;
  }

  sample(now: number) {
    if (this.start === undefined) {
      this.start = now;
      return;
    }
    this.frames++;
    const elapsed = now - this.start;
    if (elapsed < 2000) return;
    if (elapsed / this.frames > 20) this.count = Math.max(this.minimum, Math.floor(this.count * .75));
    this.start = now;
    this.frames = 0;
  }
}
