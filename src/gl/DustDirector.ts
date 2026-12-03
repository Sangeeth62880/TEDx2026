import vertex from "./shaders/dust.vert";
import fragment from "./shaders/dust.frag";
import { observer } from "@/lib/observer";
import { sample, raster, scatter, lattice, ruler } from "./targets";

type Rect = [number, number, number, number];
type Delay = "center" | "edge" | "random";
type Target = { points: Float32Array; rect: () => Rect; edge?: Float32Array };
type Transition = { duration?: number; ease?: (t: number) => number; delayBy?: Delay };
const unit: Rect = [0, 0, 1, 1];
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export class DustDirector {
  private readonly program: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffers: WebGLBuffer[] = [];
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>();
  private readonly targets = new Map<string, Target>();
  private readonly capacity = innerWidth < 768 ? 14000 : 40000;
  private count = this.capacity;
  private readonly tint = new Float32Array(this.capacity);
  private readonly preference = matchMedia("(prefers-reduced-motion: reduce)");
  private from = "scatter";
  private to = "scatter";
  private progress = () => 0;
  private bursts: { x: number; y: number; start: number }[] = [];
  private benchStart = 0;
  private benchFrames = 0;
  private observerStrength = 0;
  private lastFrame?: number;
  get hasBursts() { return this.bursts.length > 0; }
  opacity = 0;
  amplitude = 75;
  logoColor = 0;
  residue = 0;
  departure = 0;
  private thinAt?: number;
  slice = false;

  constructor(private gl: WebGL2RenderingContext, private wake: () => void,
    logo: HTMLImageElement, portrait: HTMLImageElement, depth: HTMLImageElement, plane: HTMLElement) {
    this.program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.program) ?? "Dust shader link failed");
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    for (const [i, size] of [3, 3, 1, 1, 1, 1].entries()) {
      this.buffers.push(gl.createBuffer()!);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[i]);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0);
    }
    gl.bindVertexArray(null);
    const seed = Float32Array.from(this.tint, () => Math.random() * 128);
    this.tint = Float32Array.from(seed, () => Number(Math.random() < .12));
    this.upload(3, seed);
    this.upload(4, this.tint);
    const mark = sample(raster(logo), this.capacity);
    this.upload(5, mark.red);
    this.targets.set("scatter", { points: scatter(this.capacity, { width: 1, height: 1 }), rect: () => [0, 0, innerWidth, innerHeight] });
    this.targets.set("logo", {
      points: mark.points, rect: () => {
        const width = Math.min(540, innerWidth * .74);
        return [0, 0, width, width * logo.naturalHeight / logo.naturalWidth];
      }
    });
    const rect = () => plane.getBoundingClientRect();
    const width = 512, height = Math.max(1, Math.round(width * rect().height / rect().width));
    const figure = sample(raster(portrait, width, height, 1.25), this.capacity, true, raster(depth, width, height, 1.25));
    this.targets.set("figure", {
      ...figure, rect: () => {
        const r = rect();
        return [r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2, r.width, r.height];
      }
    });
    // Unbound dust moves through a broad fold between the two silhouettes.
    const plume = new Float32Array(3 * this.capacity);
    const [fx, fy, fw, fh] = this.targets.get("figure")!.rect();
    for (let i = 0; i < this.capacity; i++) {
      const strand = Math.random();
      const x = mark.points[3 * i] * Math.min(540, innerWidth * .74);
      plume[3 * i] = (.65 * x + .35 * (fx + figure.points[3 * i] * fw)) / innerWidth;
      plume[3 * i + 1] = (.32 * (fy + figure.points[3 * i + 1] * fh) + Math.sin(x * .012 + strand * 2) * innerHeight * .075) / innerHeight;
      plume[3 * i + 2] = strand * .65;
    }
    this.targets.set("plume", { points: plume, rect: () => [0, 0, innerWidth, innerHeight] });
    this.register("lattice", lattice(32, 18, { width: innerWidth * .8, height: innerHeight * .7 }));
    this.register("ruler", ruler(innerWidth * .8, 8));
    this.scrub("scatter", "logo", () => 0);
    this.opacity = 0;
    window.addEventListener("dust:burst", this.burst);
  }

  register(name: string, points: Float32Array) {
    if (!points.length || points.length % 3) throw new Error("Expected xyz dust positions");
    const expanded = new Float32Array(this.capacity * 3);
    for (let i = 0; i < expanded.length; i++) expanded[i] = points[i % points.length];
    this.targets.set(name, { points: expanded, rect: () => unit });
  }

  private upload(i: number, data: Float32Array) {
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffers[i]);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, data, this.gl.STATIC_DRAW);
  }

  scrub(from: string, to: string, progressGetter: () => number, delayBy: Delay = "center") {
    const a = this.targets.get(from), b = this.targets.get(to);
    if (!a || !b) throw new Error("Unknown dust target");
    this.from = from;
    this.to = to;
    this.progress = progressGetter;
    this.upload(0, a.points);
    this.upload(1, b.points);
    const [, , w, h] = b.rect();
    let radius = 1;
    for (let i = 0; i < this.capacity; i++) radius = Math.max(radius, Math.hypot(b.points[3 * i] * w, b.points[3 * i + 1] * h));
    const delays = new Float32Array(this.capacity);
    for (let i = 0; i < delays.length; i++) {
      const radial = Math.hypot(b.points[3 * i] * w, b.points[3 * i + 1] * h) / radius;
      const order = delayBy === "random" ? Math.random() : delayBy === "center" ? radial : b.edge?.[i] ?? 1 - radial;
      delays[i] = .48 * order + (to === "figure" ? .53 * this.tint[i] : 0);
    }
    this.upload(2, delays);
    this.opacity = 1;
    this.wake();
  }

  goTo(name: string, { duration = 1, ease = t => t, delayBy = "center" }: Transition = {}) {
    const start = performance.now();
    this.scrub(this.to, name, () => ease(clamp((performance.now() - start) / Math.max(1, duration * 1000))), delayBy);
  }

  private burst = (event: Event) => {
    if (this.preference.matches) return;
    const point = (event as CustomEvent<{ x: number; y: number }>).detail;
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
    const { x, y } = point;
    this.bursts.push({ x, y, start: performance.now() });
    this.wake();
  };

  private location(name: string) {
    if (!this.uniforms.has(name)) this.uniforms.set(name, this.gl.getUniformLocation(this.program, name));
    return this.uniforms.get(name)!;
  }

  draw(now: number) {
    if (this.preference.matches) { this.bursts = []; return false; }
    this.bursts = this.bursts.filter(b => now - b.start < 700);
    const benchmarking = this.benchFrames < 60;
    if (!benchmarking && !this.opacity && !this.residue && !this.bursts.length) return false;
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const scalar = (name: string, value: number) => gl.uniform1f(this.location(name), value);
    const mouse = observer.getSnapshot();
    const pointer = observer.getPointer();
    const active = pointer.active && pointer.type !== "touch";
    const elapsed = this.lastFrame === undefined ? 16 : Math.max(0, now - this.lastFrame);
    this.lastFrame = now;
    this.observerStrength += (Number(active) - this.observerStrength) * (1 - Math.exp(-elapsed / 85));
    gl.uniform2f(this.location("uSize"), innerWidth, innerHeight);
    gl.uniform2f(this.location("uMouse"), mouse.x - innerWidth / 2, mouse.y - innerHeight / 2);
    gl.uniform2f(this.location("uMouseVel"), mouse.vx, mouse.vy);
    gl.uniform4fv(this.location("uFromRect"), this.targets.get(this.from)!.rect());
    gl.uniform4fv(this.location("uToRect"), this.targets.get(this.to)!.rect());
    scalar("uObserver", this.observerStrength);
    scalar("uTime", now / 1000);
    scalar("uDpr", gl.drawingBufferWidth / innerWidth);
    scalar("uAmp", this.amplitude);
    scalar("uLogo", this.logoColor);
    scalar("uT", clamp(this.progress()) * 1.51);
    scalar("uOpacity", this.opacity);
    scalar("uDeparture", this.departure);
    const thinning = this.thinAt === undefined ? 0 : clamp((now - this.thinAt) / 480);
    scalar("uThin", thinning);
    if (thinning === 1) this.count = 8000;
    scalar("uResidue", 0);
    scalar("uSlice", Number(this.slice));
    scalar("uBurst", -1);
    if (benchmarking || this.opacity > 0) gl.drawArrays(gl.POINTS, 0, this.count);
    if (this.residue > 0) {
      scalar("uResidue", 1);
      scalar("uOpacity", this.residue * .65);
      gl.drawArrays(gl.POINTS, 0, 180);
      scalar("uResidue", 0);
    }
    if (benchmarking) {
      const sampleTime = performance.now();
      if (!this.benchFrames) this.benchStart = sampleTime;
      if (++this.benchFrames === 60 && (sampleTime - this.benchStart) / 59 > 22) this.thinAt = now;
    }
    const canvas = gl.canvas as HTMLCanvasElement;
    if (canvas.dataset.dustCount !== String(this.count)) canvas.dataset.dustCount = String(this.count);
    for (const b of this.bursts) {
      const t = clamp((now - b.start) / 700);
      gl.uniform4f(this.location("uFromRect"), b.x - innerWidth / 2, b.y - innerHeight / 2, 1, 1);
      scalar("uBurst", t);
      scalar("uOpacity", 1 - t);
      gl.drawArrays(gl.POINTS, 0, 60);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    return true;
  }

  destroy() {
    window.removeEventListener("dust:burst", this.burst);
    this.buffers.forEach(b => this.gl.deleteBuffer(b));
    this.gl.deleteVertexArray(this.vao);
    this.gl.deleteProgram(this.program);
  }
}
