import vertex from "./shaders/dust.vert";
import fragment from "./shaders/dust.frag";
import { getQuality, renderStats } from "@/lib/performance";
import { hasActiveAnomaly } from "@/lib/motion";
import { pairPoints, sampleFigureLook, type FigureLook } from "./targets/figureLook";
import { sample, raster, scatter, type Samples } from "./targets";
import { atOnce } from "@/lib/slices";
import { linkProgram, returnProgram, type ProgramSource } from "./programs";
import { FORMATION, revealSweep } from "./formation";
import { ANOMALY_X, anomalyX, exitDelay, exitLand, exitOrder } from "@/lib/anomalyX";

type Rect = [number, number, number, number];
type Delay = "center" | "edge" | "random";
type Target = { points: Float32Array; rect: () => Rect; edge?: Float32Array };
type Transition = { duration?: number; ease?: (t: number) => number; delayBy?: Delay };
type Timing = { delays: Float32Array; ends: Float32Array };
const unit: Rect = [0, 0, 1, 1];
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const anomalyBend = ANOMALY_X.particles.bend;

export const dustPrograms: readonly ProgramSource[] = [[vertex, fragment]];
export const dustCapacity = () => innerWidth < 768 ? 14000 : 40000;

/** The grains' seeds and resting shapes. They depend on nothing but the artwork and these sizes, so one copy serves every visit. */
type Shapes = { key: string; seed: Float32Array; tint: Float32Array; mark?: Samples; scattered?: Float32Array; cloud?: Float32Array; figure?: Samples };
let shapes: Shapes | undefined;
const figureWidth = 512;
const figureHeight = (box: { width: number; height: number }) => Math.max(1, Math.round(figureWidth * box.height / box.width));

/** Steps of at most a few ms. Run ahead of the constructor, they spare it the sampling. */
export function* dustShapes(capacity: number, logo?: HTMLImageElement, portrait?: HTMLImageElement, depth?: HTMLImageElement, plane?: { width: number; height: number }): Generator<void, Shapes> {
  const height = plane ? figureHeight(plane) : 0, key = `${capacity}/${height}`;
  if (shapes?.key === key) return shapes;
  let seedState = 397;
  const random = () => {
    seedState = (Math.imul(seedState, 1664525) + 1013904223) >>> 0;
    return seedState / 4294967296;
  };
  const seed = Float32Array.from({ length: capacity }, () => random() * 128);
  const tint = Float32Array.from(seed, () => Number(random() < .12));
  const made: Shapes = { key, seed, tint };
  if (logo && portrait && depth && plane) {
    yield;
    const pixels = raster(logo);
    yield;
    made.mark = sample(pixels, capacity, false, undefined, random);
    made.scattered = scatter(capacity, { width: 1, height: 1 });
    yield;
    const cloud = made.cloud = scatter(capacity, { width: .94, height: .68 }, random);
    for (let i = 0; i < cloud.length; i += 3) {
      cloud[i + 1] += .045 * Math.sin(cloud[i] * 8);
      cloud[i + 2] *= .7;
    }
    yield;
    const look = raster(portrait, figureWidth, height, 1.25);
    yield;
    const shape = raster(depth, figureWidth, height, 1.25);
    yield;
    made.figure = sample(look, capacity, true, shape, random);
  }
  return shapes = made;
}

export class DustDirector {
  private readonly program: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffers: WebGLBuffer[] = [];
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>();
  private readonly targets = new Map<string, Target>();
  private readonly capacity = dustCapacity();
  private readonly delays = new Map<string, Float32Array>();
  private readonly tint: Float32Array;
  private readonly preference = matchMedia("(prefers-reduced-motion: reduce)");
  private from = "scatter";
  private to = "scatter";
  private progress = () => 0;
  private bursts: { x: number; y: number; count: number; start: number }[] = [];

  get hasBursts() { return this.bursts.length > 0; }
  opacity = 0;
  amplitude = 75;
  logoColor = 0;
  departure = 0;
  ambientDrift = 0;
  /** Seconds since the logo began turning into the figure. */
  flightTime = 0;
  /** 0..1 while the grains give way to the real figure. */
  handover = 0;
  private figureLook?: WebGLTexture;
  introTime?: number;
  gravity = 0;
  /** Particles that land on the About X (3 per anomaly cell); the rest fade on the way as before. */
  private marks = 0;
  private layoutVersion = -1;
  private baselineMode: "" | "build" | "exit" = "";
  private prepared = "";
  private buildTiming?: Timing;
  private exitTiming?: Timing;
  private readonly noEnds = new Float32Array(this.capacity);
  private readonly logoRect: Rect = [0, 0, 1, 1];
  private readonly figureRect: Rect = [0, 0, 1, 1];
  private readonly gridRectValue: Rect = [0, 0, 1, 1];
  private readonly nodeRectValue: Rect = [0, 0, 1, 1];


  constructor(private gl: WebGL2RenderingContext, private wake: () => void,
    logo?: HTMLImageElement, portrait?: HTMLImageElement, depth?: HTMLImageElement, plane?: HTMLElement,
    private readonly box: (element: HTMLElement) => Pick<DOMRect, "left" | "top" | "width" | "height"> = element => element.getBoundingClientRect()) {
    this.program = linkProgram(gl, vertex, fragment);
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    for (const [i, size] of [3, 3, 1, 1, 1, 1, 2, 1, 1].entries()) {
      this.buffers.push(gl.createBuffer()!);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[i]);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0);
    }
    gl.bindVertexArray(null);
    const rect = () => this.box(plane!);
    const { seed, tint, mark, scattered, cloud, figure } = atOnce(dustShapes(this.capacity, logo, portrait, depth, plane && rect()));
    this.tint = tint;
    this.upload(3, seed);
    this.upload(4, this.tint);
    this.upload(6, new Float32Array(this.capacity * 2));
    this.upload(7, new Float32Array(this.capacity));
    this.upload(8, this.noEnds);
    if (!logo || !mark || !scattered || !cloud || !figure) {
      this.upload(5, new Float32Array(this.capacity));
      return;
    }
    this.upload(5, mark.red);
    this.targets.set("scatter", { points: scattered, rect: () => [0, 0, innerWidth, innerHeight] });
    this.targets.set("introCloud", { points: cloud, rect: () => [0, 0, innerWidth, innerHeight] });
    this.targets.set("logo", {
      points: mark.points, rect: () => {
        this.logoRect[2] = Math.min(540, innerWidth * .74);
        this.logoRect[3] = this.logoRect[2] * logo.naturalHeight / logo.naturalWidth;
        return this.logoRect;
      }
    });
    this.targets.set("figure", {
      ...figure, rect: () => {
        const r = rect(), out = this.figureRect;
        out[0] = r.left + r.width / 2 - innerWidth / 2;
        out[1] = r.top + r.height / 2 - innerHeight / 2;
        out[2] = r.width;
        out[3] = r.height;
        return out;
      }
    });
    this.logoRed = mark.red;
    this.scrub("scatter", "logo", () => 0);
    this.opacity = 0;
    window.addEventListener("dust:burst", this.burst);
  }

  private logoRed?: Float32Array;
  /** ANOMALY's heading. Its position sets the order in which the X's cells fill. */
  word?: HTMLElement;

  /** Everything the loader's formation needs, computed once before the intro clock starts. */
  *prepareFigure(look: FigureLook): Generator<void> {
    this.figureLook = look.texture;
    let seed = 173;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const samples = sampleFigureLook(look, this.capacity, random);
    yield;
    const figure = this.targets.get("figure")!;
    this.targets.set("introFigure", { points: samples.points, rect: figure.rect });
    this.upload(6, samples.uv);
    this.upload(7, samples.stagger);
    // Reorder the logo's points so particle i already sits at the logo position paired with figure target i.
    const logo = this.targets.get("logo")!, red = this.logoRed!;
    const order = yield* pairPoints(logo.points, samples.points, random);
    yield;
    const points = new Float32Array(this.capacity * 3), paired = new Float32Array(this.capacity);
    for (let i = 0; i < this.capacity; i++) {
      points[3 * i] = logo.points[3 * order[i]];
      points[3 * i + 1] = logo.points[3 * order[i] + 1];
      paired[i] = red[order[i]];
    }
    this.targets.set("logo", { points, rect: logo.rect });
    this.upload(5, paired);
    this.delays.clear();
  }

  register(name: string, points: Float32Array, rect: () => Rect = () => unit) {
    if (!points.length || points.length % 3) throw new Error("Expected xyz dust positions");
    const expanded = new Float32Array(this.capacity * 3);
    for (let i = 0; i < expanded.length; i++) expanded[i] = points[i % points.length];
    this.targets.set(name, { points: expanded, rect });
    this.delays.clear();
  }

  private gridRect = (): Rect => {
    const box = anomalyX.gridBox(), r = this.gridRectValue;
    if (box) { r[0] = box.left + box.width / 2 - innerWidth / 2; r[1] = box.top + box.height / 2 - innerHeight / 2; r[2] = box.width; r[3] = box.height; }
    return r;
  };

  private nodeRect = (): Rect => {
    const box = anomalyX.nodeBox(), r = this.nodeRectValue;
    if (box) { r[0] = box.left + box.width / 2 - innerWidth / 2; r[1] = box.top + box.height / 2 - innerHeight / 2; r[2] = box.width; r[3] = box.height; }
    return r;
  };

  /** Picks up a new About grid (resize or breakpoint) so in-flight dust never targets stale cells. */
  configureBaseline() {
    const layout = anomalyX.layout;
    if (!layout || layout.version === this.layoutVersion) return;
    this.layoutVersion = layout.version;
    this.marks = Math.min(this.capacity, layout.cells.length * layout.perCell);
    this.seedMarks();
    this.baselineMode = "";
  }

  /**
   * The particles that build the X leave from the figure's shoulders, which erode first. (They used to leave from
   * the ANOMALY letter edges, which drew a second, drifting outline of the word.)
   */
  private seedMarks() {
    const figure = this.targets.get("figure")!, points = figure.points.slice();
    for (let i = 0, next = 0; i < this.capacity && next < this.marks; i++) {
      if (points[3 * i + 1] < .3) continue;
      for (let axis = 0; axis < 3; axis++) {
        const value = points[3 * i + axis];
        points[3 * i + axis] = points[3 * next + axis];
        points[3 * next + axis] = value;
      }
      next++;
    }
    this.targets.set("heroExit", { ...figure, points });
    this.delays.clear();
    this.prepared = "";
  }

  /**
   * Builds the X targets and per-particle timing. Every particle still leaves with the hero's erosion front.
   * The first `marks` particles pair with X cells after sorting both sets by x (3 per cell); closer cells land first.
   */
  private prepareBaseline(from: string) {
    const layout = anomalyX.layout!;
    const key = `${from}/${layout.version}/${anomalyX.revision}/${this.marks}`;
    if (key === this.prepared) return;
    this.prepared = key;
    const source = this.targets.get(from)!, sourceRect = source.rect(), grid = this.gridRect();
    const { cols, rows, cell, cells, perCell, arrival, emit } = layout;
    const width = cols * cell, height = rows * cell, total = cols * rows;
    const cap = this.capacity, marks = this.marks;
    const toPoints = new Float32Array(cap * 3), nodePoints = new Float32Array(cap * 3);
    const build = { delays: new Float32Array(cap), ends: new Float32Array(cap) };
    const exit = { delays: new Float32Array(cap), ends: new Float32Array(cap) };
    let seed = 911;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < cap; i++) {
      // The bottom-up P2 erosion front in source-plane coordinates, mapped onto the build clock.
      const erosion = 1.03 * clamp((.61 - source.points[3 * i + 1]) / 1.22);
      build.delays[i] = anomalyX.depart(erosion);
      build.ends[i] = anomalyX.depart(erosion + .76 * (1 - erosion));
      const index = i % total;
      toPoints[3 * i] = (index % cols + .5) / cols - .5;
      toPoints[3 * i + 1] = (Math.floor(index / cols) + .5) / rows - .5;
      nodePoints[3 * i] = (random() - .5) * .7;
      nodePoints[3 * i + 1] = (random() - .5) * .5;
      exit.delays[i] = 2;
      exit.ends[i] = 3;
    }
    const sourceX = (i: number) => sourceRect[0] + source.points[3 * i] * sourceRect[2];
    const sourceY = (i: number) => sourceRect[1] + source.points[3 * i + 1] * sourceRect[3];
    const order = Array.from({ length: marks }, (_, i) => i).sort((a, b) => sourceX(a) - sourceX(b));
    const sorted = Array.from(cells).sort((a, b) => (a % cols) - (b % cols) || a - b);
    // On the timeline bar the X spreads out by column, left arm to the left end, and settles on the tick line.
    const toBar = anomalyX.measured?.toBar ?? false;
    const firstCol = sorted.length ? sorted[0] % cols : 0, span = sorted.length ? sorted[sorted.length - 1] % cols - firstCol + 1 : 1;
    const distance = new Float32Array(sorted.length), latest = new Float32Array(sorted.length);
    let far = 1;
    const word = this.word ? this.box(this.word) : undefined, lift = anomalyX.depart(0);
    sorted.forEach((index, k) => {
      const col = index % cols, row = Math.floor(index / cols);
      const tx = grid[0] + (col + .5) * cell - width / 2, ty = grid[1] + (row + .5) * cell - height / 2;
      const rank = exitOrder(col, row, cols, rows), start = exitDelay(rank, toBar), land = exitLand(rank, toBar);
      for (let j = 0; j < perCell; j++) {
        const i = order[k * perCell + j];
        if (i === undefined) continue;
        toPoints[3 * i] = (col + .5 + (random() - .5) * .36) * cell / width - .5;
        toPoints[3 * i + 1] = (row + .5 + (random() - .5) * .36) * cell / height - .5;
        toPoints[3 * i + 2] = 0;
        // Marks lead the figure's erosion, so even the first cells have time to land.
        build.delays[i] = Math.min(.55, lift);
        latest[k] = Math.max(latest[k], build.delays[i]);
        // Cells fill by their distance from the word's lower edge, spread along its width.
        const wx = word ? word.left + word.width * (k * perCell + j + .5) / marks - innerWidth / 2 : sourceX(i);
        const wy = word ? word.top + word.height * .85 - innerHeight / 2 : sourceY(i);
        distance[k] += Math.hypot(tx - wx, ty - wy) / perCell;
        if (toBar) {
          nodePoints[3 * i] = (col - firstCol + random()) / span - .5;
          nodePoints[3 * i + 1] = .5 - random() * .3;
        }
        exit.delays[i] = start;
        exit.ends[i] = land;
      }
      far = Math.max(far, distance[k]);
      emit[index] = start;
    });
    sorted.forEach((index, k) => {
      const landing = Math.min(1, Math.max(.62 + .38 * distance[k] / far, latest[k] + .17));
      arrival[index] = landing;
      for (let j = 0; j < perCell; j++) {
        const i = order[k * perCell + j];
        if (i !== undefined) build.ends[i] = landing;
      }
    });
    this.targets.set("anomalyX", { points: toPoints, rect: this.gridRect });
    this.targets.set("journeyNode", { points: nodePoints, rect: this.nodeRect });
    this.buildTiming = build;
    this.exitTiming = exit;
  }

  /** build: hero → About X (0..1). exit: About X → Journey timeline bar, or the first year on mobile (0..1). */
  scrollBaseline(build: number, exit: number) {
    this.configureBaseline();
    if (!anomalyX.layout || !anomalyX.measured || !this.marks) { this.opacity = 0; return; }
    const mode = exit > 0 ? "exit" : "build";
    this.buildProgress = build;
    this.exitProgress = exit;
    const from = this.targets.has("heroExit") ? "heroExit" : "figure";
    const key = this.prepared;
    this.prepareBaseline(from);
    if (mode !== this.baselineMode || key !== this.prepared) {
      if (mode === "exit") this.scrub("anomalyX", "journeyNode", () => this.exitProgress, "center", this.exitTiming);
      else this.scrub(from, "anomalyX", () => this.buildProgress, "center", this.buildTiming);
      this.baselineMode = mode;
    }
    // Idle (fully built, or fully handed over): the overlay stops drawing.
    this.opacity = mode === "exit" ? Number(exit < 1) : Number(build > 0 && build < 1);
    this.amplitude = 52;
    this.gravity = mode === "build" ? 64 : 0;
  }

  private buildProgress = 0;
  private exitProgress = 0;

  private upload(i: number, data: Float32Array) {
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffers[i]);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, data, this.gl.STATIC_DRAW);
  }

  scrub(from: string, to: string, progressGetter: () => number, delayBy: Delay = "center", timing?: Timing) {
    const a = this.targets.get(from), b = this.targets.get(to);
    if (!a || !b) throw new Error("Unknown dust target");
    this.baselineMode = "";
    this.from = from;
    this.to = to;
    this.progress = progressGetter;
    this.upload(0, a.points);
    this.upload(1, b.points);
    if (timing) {
      this.upload(2, timing.delays);
      this.upload(8, timing.ends);
      this.opacity = 1;
      this.wake();
      return;
    }
    this.upload(8, this.noEnds);
    const [, , w, h] = b.rect();
    const key = `${from}/${to}/${delayBy}/${w}/${h}`;
    let delays = this.delays.get(key);
    if (!delays) {
      delays = new Float32Array(this.capacity);
      const radial = delayBy === "center" || (delayBy === "edge" && !b.edge);
      let radius = 1;
      if (radial) {
        for (let i = 0; i < this.capacity; i++) {
          delays[i] = Math.hypot(b.points[3 * i] * w, b.points[3 * i + 1] * h);
          radius = Math.max(radius, delays[i]);
        }
      }
      const tintDelay = to === "figure";
      for (let i = 0; i < delays.length; i++) {
        const order = delayBy === "random" ? Math.random() : delayBy === "center" ? delays[i] / radius
          : b.edge?.[i] ?? 1 - delays[i] / radius;
        delays[i] = .48 * order + (tintDelay ? .53 * this.tint[i] : 0);
      }
      if (this.delays.size >= 16) this.delays.clear();
      this.delays.set(key, delays);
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
    const point = (event as CustomEvent<{ x: number; y: number; count?: number }>).detail;
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
    const { x, y } = point;
    this.bursts.push({ x, y, count: Math.max(1, Math.min(60, point.count ?? 60)), start: performance.now() });
    this.wake();
  };

  private location(name: string) {
    if (!this.uniforms.has(name)) this.uniforms.set(name, this.gl.getUniformLocation(this.program, name));
    return this.uniforms.get(name)!;
  }

  private scalar(name: string, value: number) { this.gl.uniform1f(this.location(name), value); }

  private submit(particles: number) {
    this.gl.drawArrays(this.gl.POINTS, 0, particles);
    renderStats.calls++;
    renderStats.particles += particles;
  }

  get needsPaint() { return this.opacity > 0 || this.bursts.length > 0; }
  get animating() {
    return this.bursts.length > 0 || (this.opacity > 0 && this.baselineMode !== "");
  }

  drawAmbient(now: number, opacity: number, fallback: WebGLTexture) {
    const gl = this.gl;
    const count = 300;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(this.location("uSize"), innerWidth, innerHeight);
    this.scalar("uDpr", gl.drawingBufferWidth / innerWidth);
    this.scalar("uHeroAmbient", opacity);
    this.scalar("uTime", now / 1000);
    this.scalar("uFlight", 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fallback);
    gl.uniform1i(this.location("uFigureRT"), 0);
    this.submit(count);
    this.scalar("uHeroAmbient", 0);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  draw(now: number) {
    if (this.preference.matches) { this.bursts.length = 0; return false; }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      if (now - this.bursts[i].start >= 700) this.bursts.splice(i, 1);
    }
    if (!this.needsPaint) return false;
    const count = Math.floor(this.capacity * getQuality().dust);
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const flight = Boolean(this.figureLook) && this.introTime !== undefined && this.to === "introFigure";
    this.scalar("uFlight", Number(flight));
    gl.uniform4f(this.location("uFlightTime"), this.flightTime, FORMATION.sweep, FORMATION.travel, FORMATION.grain);
    this.scalar("uWipe", FORMATION.wipe);
    this.scalar("uHandover", this.handover);
    this.scalar("uSweep", revealSweep);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.figureLook ?? null);
    gl.uniform1i(this.location("uFigureRT"), 0);
    const baseline = this.baselineMode !== "";
    gl.uniform2f(this.location("uSize"), innerWidth, innerHeight);
    gl.uniform4fv(this.location("uFromRect"), this.targets.get(this.from)!.rect());
    gl.uniform4fv(this.location("uToRect"), this.targets.get(this.to)!.rect());
    this.scalar("uTime", this.introTime ?? now / 1000);
    this.scalar("uBaseline", Number(baseline));
    this.scalar("uBorder", 0);
    this.scalar("uExitMode", Number(this.baselineMode === "exit"));
    this.scalar("uExit", this.exitProgress);
    this.scalar("uBend", anomalyBend);
    this.scalar("uArchiveExit", 0);
    this.scalar("uGravity", baseline ? this.gravity : 0);
    this.scalar("uMarks", this.marks);
    this.scalar("uDpr", gl.drawingBufferWidth / innerWidth);
    this.scalar("uAmp", this.amplitude);
    this.scalar("uLogo", this.logoColor);
    this.scalar("uT", clamp(this.progress()) * 1.51);
    this.scalar("uOpacity", this.opacity);
    this.scalar("uDeparture", this.departure);
    this.scalar("uThin", 1);
    this.scalar("uBudget", count);
    this.scalar("uAmbient", this.ambientDrift);
    this.scalar("uBurst", -1);
    if (this.opacity > 0) {
      const limit = this.baselineMode === "exit" ? this.marks
        : this.to === "scatter" ? 1800 : count;
      this.submit(Math.min(count, limit));
    }
    const canvas = gl.canvas as HTMLCanvasElement;
    if (canvas.dataset.dustCount !== String(count)) canvas.dataset.dustCount = String(count);
    for (const b of this.bursts) {
      const t = clamp((now - b.start) / 700);
      gl.uniform4f(this.location("uFromRect"), b.x - innerWidth / 2, b.y - innerHeight / 2, 1, 1);
      this.scalar("uBurst", t);
      this.scalar("uOpacity", 1 - t);
      this.submit(b.count);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    return true;
  }

  destroy() {
    window.removeEventListener("dust:burst", this.burst);
    this.buffers.forEach(b => this.gl.deleteBuffer(b));
    if (this.figureLook) this.gl.deleteTexture(this.figureLook);
    this.gl.deleteVertexArray(this.vao);
    returnProgram(this.gl, vertex, fragment, this.program);
  }
}
