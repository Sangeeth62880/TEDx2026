import vertex from "./shaders/dust.vert";
import fragment from "./shaders/dust.frag";
import { getQuality, renderStats } from "@/lib/performance";
import { hasActiveAnomaly } from "@/lib/motion";
import { observer } from "@/lib/observer";
import { sampleFigureLook, type FigureLook } from "./targets/figureLook";
import { sample, raster, scatter, lattice } from "./targets";
import { ANOMALY_X, anomalyX, exitDelay, exitLand, exitOrder } from "@/lib/anomalyX";

type Rect = [number, number, number, number];
type Delay = "center" | "edge" | "random";
type Target = { points: Float32Array; rect: () => Rect; edge?: Float32Array };
type Transition = { duration?: number; ease?: (t: number) => number; delayBy?: Delay };
type Timing = { delays: Float32Array; ends: Float32Array };
const unit: Rect = [0, 0, 1, 1];
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const anomalyBend = ANOMALY_X.particles.bend;

export class DustDirector {
  private readonly program: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffers: WebGLBuffer[] = [];
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>();
  private readonly targets = new Map<string, Target>();
  private readonly capacity = innerWidth < 768 ? 14000 : 40000;
  private readonly delays = new Map<string, Float32Array>();
  private readonly tint = new Float32Array(this.capacity);
  private readonly preference = matchMedia("(prefers-reduced-motion: reduce)");
  private from = "scatter";
  private to = "scatter";
  private progress = () => 0;
  private bursts: { x: number; y: number; count: number; start: number }[] = [];

  private observerStrength = 0;
  private lastFrame?: number;
  get hasBursts() { return this.bursts.length > 0; }
  opacity = 0;
  amplitude = 75;
  logoColor = 0;
  departure = 0;
  skipProgress = 0;
  ambientDrift = 0;
  flightReveal = 0;
  private figureLook?: WebGLTexture;
  arrivalMap?: WebGLTexture;
  introTime?: number;
  gravity = 0;
  /** Particles that land on the About X (3 per anomaly cell); the rest fade on the way as before. */
  private marks = 0;
  private layoutVersion = -1;
  private letters?: { edges: Float32Array; heading: Pick<DOMRect, "left" | "top"> };
  private baselineMode: "" | "build" | "exit" = "";
  private prepared = "";
  private buildTiming?: Timing;
  private exitTiming?: Timing;
  private readonly noEnds = new Float32Array(this.capacity);
  private readonly gridRectValue: Rect = [0, 0, 1, 1];
  private readonly nodeRectValue: Rect = [0, 0, 1, 1];
  private finaleStage = "";
  private finaleProgress = 0;
  private ticketFrame?: HTMLElement;
  private border?: HTMLElement;
  private riseAt = -Infinity;


  constructor(private gl: WebGL2RenderingContext, private wake: () => void,
    logo?: HTMLImageElement, portrait?: HTMLImageElement, depth?: HTMLImageElement, plane?: HTMLElement,
    private readonly box: (element: HTMLElement) => Pick<DOMRect, "left" | "top" | "width" | "height"> = element => element.getBoundingClientRect()) {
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
    for (const [i, size] of [3, 3, 1, 1, 1, 1, 3, 2, 1, 1].entries()) {
      this.buffers.push(gl.createBuffer()!);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[i]);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0);
    }
    gl.bindVertexArray(null);
    let seedState = 397;
    const random = () => {
      seedState = (Math.imul(seedState, 1664525) + 1013904223) >>> 0;
      return seedState / 4294967296;
    };
    const seed = Float32Array.from(this.tint, () => random() * 128);
    this.tint = Float32Array.from(seed, () => Number(random() < .12));
    this.upload(3, seed);
    this.upload(4, this.tint);
    this.upload(7, new Float32Array(this.capacity * 2));
    this.upload(8, new Float32Array(this.capacity));
    this.upload(9, this.noEnds);
    if (!logo || !portrait || !depth || !plane) {
      this.upload(5, new Float32Array(this.capacity));
      this.upload(6, new Float32Array(this.capacity * 3));
      return;
    }
    const mark = sample(raster(logo), this.capacity, false, undefined, random);
    this.upload(5, mark.red);
    this.targets.set("scatter", { points: scatter(this.capacity, { width: 1, height: 1 }), rect: () => [0, 0, innerWidth, innerHeight] });
    const cloud = scatter(this.capacity, { width: .94, height: .68 }, random);
    for (let i = 0; i < cloud.length; i += 3) {
      cloud[i + 1] += .045 * Math.sin(cloud[i] * 8);
      cloud[i + 2] *= .7;
    }
    this.targets.set("introCloud", { points: cloud, rect: () => [0, 0, innerWidth, innerHeight] });
    this.targets.set("logo", {
      points: mark.points, rect: () => {
        const width = Math.min(540, innerWidth * .74);
        return [0, 0, width, width * logo.naturalHeight / logo.naturalWidth];
      }
    });
    const rect = () => this.box(plane);
    const width = 512, height = Math.max(1, Math.round(width * rect().height / rect().width));
    const figure = sample(raster(portrait, width, height, 1.25), this.capacity, true, raster(depth, width, height, 1.25), random);
    this.upload(6, figure.points);
    this.targets.set("figure", {
      ...figure, rect: () => {
        const r = rect();
        return [r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2, r.width, r.height];
      }
    });
    this.scrub("scatter", "logo", () => 0);
    this.opacity = 0;
    window.addEventListener("dust:burst", this.burst);
    window.addEventListener("dust:rise", this.rise);
  }

  configureFooterRise(element: HTMLElement) {
    this.register("footerRise", lattice(24, 5, { width: 1, height: 1 }, "centers"), () => this.screenRect(element));
    this.scrub("footerRise", "footerRise", () => 1);
    this.rise();
  }

  private screenRect(element: HTMLElement): Rect {
    const r = this.box(element);
    return [r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2, r.width, r.height];
  }

  prepareFigure(look: FigureLook) {
    const gl = this.gl;
    this.figureLook = look.texture;
    let seed = 173;
    const samples = sampleFigureLook(look, this.capacity, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    });
    const figure = this.targets.get("figure")!;
    this.targets.set("introFigure", { points: samples.points, rect: figure.rect });
    this.upload(6, samples.points);
    this.upload(7, samples.uv);
    this.upload(8, samples.arrival);
    this.arrivalMap = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.arrivalMap);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, samples.mapWidth, samples.mapHeight, 0, gl.RED, gl.UNSIGNED_BYTE, samples.map);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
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
    if (this.letters) this.seedHeroLetterDust(this.letters.edges, this.letters.heading);
    this.baselineMode = "";
  }

  seedHeroLetterDust(edges: Float32Array, heading: Pick<DOMRect, "left" | "top">) {
    if (!edges.length) return;
    this.letters = { edges, heading: { left: heading.left, top: heading.top } };
    const figure = this.targets.get("figure")!;
    const rect = figure.rect();
    const left = heading.left - (rect[0] - rect[2] / 2 + innerWidth / 2);
    const top = heading.top - (rect[1] - rect[3] / 2 + innerHeight / 2);
    const points = figure.points.slice();
    // The lower letter contours of ANOMALY seed the particles that build the X.
    const count = Math.min(edges.length / 2, this.marks || 600);
    for (let i = 0; i < count; i++) {
      const edge = 2 * Math.floor(i * (edges.length / 2) / count);
      points[3 * i] = (edges[edge] + left) / rect[2] - .5;
      points[3 * i + 1] = (edges[edge + 1] + top) / rect[3] - .5;
      points[3 * i + 2] = 0;
    }
    this.targets.set("heroExit", { ...figure, points });
    this.delays.clear();
    this.prepared = "";
    this.baselineMode = "";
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
        // Marks leave early enough to land inside the window.
        build.delays[i] = Math.min(.55, build.delays[i]);
        latest[k] = Math.max(latest[k], build.delays[i]);
        distance[k] += Math.hypot(tx - sourceX(i), ty - sourceY(i)) / perCell;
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
      const landing = Math.min(1, Math.max(.62 + .38 * distance[k] / far, latest[k] + .25));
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
  private archiveExit = 0;

  scrollArchive(progress: number, archive: HTMLElement) {
    this.archiveExit = progress;
    if (this.to !== "scatter") {
      if (!this.targets.has("archiveSlices")) {
        const points = new Float32Array(240 * 3);
        for (let i = 0; i < 240; i++) {
          points[i * 3] = (i % 5 + .5) / 5 - .5;
          points[i * 3 + 1] = Math.floor(i / 5) / 47 - .5;
        }
        const terminal = archive.querySelector<HTMLElement>("[data-archive-terminal]") ?? archive;
        this.register("archiveSlices", points, () => {
          const r = terminal.getBoundingClientRect();
          return [r.left + r.width * .5 - innerWidth / 2, r.top + r.height * .5 - innerHeight / 2, r.width, r.height];
        });
      }
      this.scrub("archiveSlices", "scatter", () => this.archiveExit, "edge");
    }
    this.opacity = progress < 1 ? Math.sin(progress * Math.PI) * .48 : 0;
    this.amplitude = 65;
  }

  scrollFinale(gather: number, restore: number, head: HTMLElement, tickets: HTMLElement, footer: HTMLElement, border?: HTMLElement) {
    const stage = restore > 0 ? "restore" : "gather";
    this.ticketFrame = tickets;
    this.border = border;
    this.finaleProgress = stage === "restore" ? restore : gather;
    if (this.finaleStage !== stage) {
      const figure = this.targets.get("figure")!;
      this.targets.set("finaleFigure", {
        ...figure, rect: () => {
          const r = this.box(this.ticketFrame!);
          const baseWidth = innerWidth < 768 ? innerWidth * .86 : Math.min(innerWidth * .55, innerHeight * .87);
          const width = baseWidth * 1.6;
          const height = width * Math.min(1.15, figure.rect()[3] / figure.rect()[2]);
          return [0, Math.max(-innerHeight * .58, Math.min(-innerHeight * .035, r.top - innerHeight * .045)), width, height];
        }
      });
      if (!this.targets.has("footerLattice")) this.register("footerLattice", lattice(24, 5, { width: 1, height: 1 }, "centers"), () => {
        const r = this.box(footer);
        return [r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2, r.width, r.height];
      });
      if (!this.targets.has("teamHead")) {
        const cloud = new Float32Array(this.capacity * 3);
        for (let i = 0; i < cloud.length; i += 3) {
          const angle = Math.random() * Math.PI * 2;
          const radius = Math.random() * .5;
          cloud[i] = Math.cos(angle) * radius;
          cloud[i + 1] = Math.sin(angle) * radius;
          cloud[i + 2] = Math.random();
        }
        this.register("teamHead", cloud, () => {
          const r = this.box(head);
          const x = r.left + r.width / 2 - innerWidth / 2;
          const y = Math.max(12, r.top + r.height / 2) - innerHeight / 2;
          return [x, y, Math.min(180, innerWidth * .35), 64];
        });
      }
      this.scrub(stage === "restore" ? "finaleFigure" : "teamHead",
        stage === "restore" ? "footerLattice" : "finaleFigure", () => this.finaleProgress, "edge");
      this.finaleStage = stage;
    }
    this.opacity = Math.min(1, gather * 1.55);
    this.amplitude = stage === "restore" ? 58 : 92;
    this.logoColor = this.departure = 0;
  }

  leaveFinale() {
    if (!this.finaleStage) return;
    this.finaleStage = "";
    this.border = undefined;
    this.baselineMode = "";
  }

  private rise = () => {
    this.riseAt = performance.now();
    this.wake();
  };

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
      this.upload(9, timing.ends);
      this.opacity = 1;
      this.wake();
      return;
    }
    this.upload(9, this.noEnds);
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
      const tintDelay = to === "figure" || to === "finaleFigure";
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

  pause() { this.lastFrame = undefined; }

  get needsPaint() { return this.opacity > 0 || this.bursts.length > 0; }
  get animating() {
    return this.bursts.length > 0 || (this.opacity > 0 &&
      (this.baselineMode !== "" || (this.finaleStage === "gather" && this.finaleProgress < 1) ||
        (this.finaleStage === "restore" && (this.finaleProgress < 1 || performance.now() - this.riseAt < 800))));
  }

  drawAmbient(now: number, opacity: number, fallback: WebGLTexture, pointer: { x: number; y: number; active: boolean }) {
    const gl = this.gl;
    const count = 300;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(this.location("uSize"), innerWidth, innerHeight);
    gl.uniform2f(this.location("uMouse"), pointer.active ? pointer.x - innerWidth / 2 : 0, pointer.active ? pointer.y - innerHeight / 2 : 0);
    this.scalar("uDpr", gl.drawingBufferWidth / innerWidth);
    this.scalar("uHeroAmbient", opacity);
    this.scalar("uTime", now / 1000);
    this.scalar("uObserver", Number(pointer.active));
    this.scalar("uFlight", 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fallback);
    gl.uniform1i(this.location("uFigureRT"), 0);
    gl.uniform1i(this.location("uArrivalMap"), 0);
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
    if (!this.needsPaint) { this.pause(); return false; }
    const restored = this.finaleStage === "restore" && this.finaleProgress >= 1;
    const count = Math.floor(this.capacity * getQuality().dust);
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const flight = Boolean(this.figureLook) && this.introTime !== undefined &&
      (this.to === "introFigure" || this.skipProgress > 0);
    this.scalar("uFlight", Number(flight));
    this.scalar("uFlightTravel", Number(flight && this.to === "introFigure"));
    this.scalar("uFlightProgress", flight ? clamp(this.progress()) : 0);
    this.scalar("uFlightReveal", this.flightReveal);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.figureLook ?? null);
    gl.uniform1i(this.location("uFigureRT"), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.arrivalMap ?? null);
    gl.uniform1i(this.location("uArrivalMap"), 1);
    gl.activeTexture(gl.TEXTURE0);
    const baseline = this.baselineMode !== "";
    const mouse = observer.getSnapshot();
    const pointer = observer.getPointer();
    const active = pointer.active && pointer.type !== "touch";
    const elapsed = this.lastFrame === undefined ? 16 : Math.max(0, now - this.lastFrame);
    this.lastFrame = now;
    this.observerStrength += (Number(active) - this.observerStrength) * (1 - Math.exp(-elapsed / 85));
    gl.uniform2f(this.location("uSize"), innerWidth, innerHeight);
    const position = baseline && active ? pointer : mouse;
    gl.uniform2f(this.location("uMouse"), position.x - innerWidth / 2, position.y - innerHeight / 2);
    gl.uniform2f(this.location("uMouseVel"), mouse.vx, mouse.vy);
    gl.uniform4fv(this.location("uFromRect"), this.targets.get(this.from)!.rect());
    gl.uniform4fv(this.location("uToRect"), this.targets.get(this.to)!.rect());
    this.scalar("uObserver", this.introTime !== undefined ? 0 : baseline ? Number(active) : this.observerStrength);
    this.scalar("uTime", this.introTime ?? now / 1000);
    this.scalar("uSkip", this.skipProgress);
    if (this.skipProgress > 0) gl.uniform4fv(this.location("uSkipRect"), this.targets.get("figure")!.rect());
    this.scalar("uBaseline", Number(baseline));
    const rise = clamp((now - this.riseAt) / 800);
    this.scalar("uRise", rise < 1 ? rise : 0);
    this.scalar("uRestore", this.finaleStage === "restore" ? 1 : 0);
    this.scalar("uBorder", 0);
    this.scalar("uExitMode", Number(this.baselineMode === "exit"));
    this.scalar("uExit", this.exitProgress);
    this.scalar("uBend", anomalyBend);
    this.scalar("uArchiveExit", this.from === "archiveSlices" && this.to === "scatter" ? this.archiveExit : 0);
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
      this.submit(this.to === "footerRise" ? Math.min(count, 3200) : restored && rise === 1 ? 120 : this.baselineMode === "exit" ? Math.min(count, this.marks) : this.to === "scatter" ? Math.min(count, 1800) : count);
    }
    if (this.border) {
      const r = this.border.getBoundingClientRect();
      gl.uniform4f(this.location("uBorderRect"), r.left - innerWidth / 2, r.top - innerHeight / 2, r.width, r.height);
      this.scalar("uBorder", 1);
      this.scalar("uOpacity", .72);
      this.submit(3000);
      this.scalar("uBorder", 0);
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
    window.removeEventListener("dust:rise", this.rise);
    this.buffers.forEach(b => this.gl.deleteBuffer(b));
    if (this.figureLook) this.gl.deleteTexture(this.figureLook);
    if (this.arrivalMap) this.gl.deleteTexture(this.arrivalMap);
    this.gl.deleteVertexArray(this.vao);
    this.gl.deleteProgram(this.program);
  }
}
