import { siteCopy } from "@/content/content";
import { clampUnit } from "@/lib/baseline";
import { getQuality, renderStats } from "@/lib/performance";
import { anomalyCell, latticeGrid } from "./targets";
import type { PlaneViewport } from "./HeroShader";
import { compileMaterialPass } from "./HeroMaterials";
import vertex from "./shaders/attentionField.vert";
import fragment from "./shaders/attentionField.frag";
import linkVertex from "./shaders/latticeLinks.vert";
import linkFragment from "./shaders/latticeLinks.frag";

export const attentionFieldDefaults = {
  clearRadius: .22,
  observerRadius: .2,
  seamWidth: .06,
  opacity: .12,
  lengthMin: 6,
  lengthMax: 22,
  ramp: [237 / 255, 236 / 255, 231 / 255, 224 / 255, 45 / 255, 45 / 255],
};

// The full High grid exceeded the measured frame budget in Chromium.
const grids = { HIGH: [80, 45], MID: [64, 36], LOW: [40, 22] } as const;
const seamDuration = 1200;
const bootDuration = 1200;
const claimDelay = () => 9000 + Math.random() * 5000;
type Box = Pick<DOMRectReadOnly, "left" | "top" | "width" | "height">;
type Grid = { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; cols: number; rows: number };
type Pointer = { x: number; y: number; active: boolean };
type WordMask = { rect: [number, number, number, number]; texture: WebGLTexture; emUv: number };
type Scene = {
  now: number; bootAt: number; progress: number; entry: number; still: boolean; intro: boolean;
  surface: Box; frame: Box; plane: Box; lattice: Box; mobile: boolean;
  head: readonly [number, number]; pointer: Pointer; overFigure: boolean;
  portrait: WebGLTexture; viewport: PlaneViewport; word?: WordMask;
};

export class AttentionField {
  private readonly pass;
  private readonly linkPass;
  private readonly linkVao: WebGLVertexArrayObject;
  private readonly linkBuffer: WebGLBuffer;
  private readonly linkCount: number;
  private readonly grids = new Map<string, Grid>();
  private readonly canvas: HTMLCanvasElement;
  private readonly label: HTMLSpanElement;
  private readonly debug?: HTMLPreElement;
  private nextSeam = Infinity;
  private seam?: { x: number; endX: number; start: number; release: () => void };

  constructor(private readonly gl: WebGL2RenderingContext, frame: HTMLElement,
    private readonly claim: (now: number, settle: () => void) => (() => void) | undefined) {
    this.canvas = gl.canvas as HTMLCanvasElement;
    this.pass = compileMaterialPass(
      gl,
      vertex,
      fragment,
      "uRes uFrame uLattice uHead uObs uClear uRamp[0] uFollow uPitch uAspect uObsRadius uStepTime uSeamX uSeamW uSeamT uBoot uOrder uOpacity uLenMin uLenMax uTransfer uPortraitRect uWordRect uWordShift uPortrait uWord",
    );
    this.linkPass = compileMaterialPass(
      gl,
      linkVertex,
      linkFragment,
      "uRes uLattice uObs uRamp[0] uTime uTransfer uOpacity uObsRadius uFollowActive uPortraitRect uWordRect uWordShift uPortrait uWord",
    );
    const linkGeo = this.createLinkGeometry();
    this.linkVao = linkGeo.vao;
    this.linkBuffer = linkGeo.buffer;
    this.linkCount = linkGeo.count;

    this.label = document.createElement("span");
    this.label.dataset.fieldSeamLabel = "";
    this.label.textContent = siteCopy.fieldDeviation;
    this.label.className = "label";
    this.label.hidden = true;
    this.label.setAttribute("aria-hidden", "true");
    frame.append(this.label);
    if (new URLSearchParams(location.search).has("fieldDebug")) {
      this.debug = document.createElement("pre");
      this.debug.dataset.fieldDebug = "";
      document.body.append(this.debug);
    }
  }

  private createLinkGeometry() {
    const lattice = latticeGrid(false);
    const anomaly = anomalyCell(lattice.cols, lattice.rows);
    const hubX = (anomaly.col + .5) / lattice.cols;
    const hubY = (anomaly.row + .5) / lattice.rows;
    const nodes: Array<[number, number]> = [];
    for (let row = 0; row < lattice.rows; row++) {
      for (let col = 0; col < lattice.cols; col++) {
        if (col === anomaly.col && row === anomaly.row) continue;
        const onPerimeter = row === 0 || row === lattice.rows - 1 || col === 0 || col === lattice.cols - 1;
        if (onPerimeter) {
          nodes.push([(col + .5) / lattice.cols, (row + .5) / lattice.rows]);
        }
      }
    }
    const picked = nodes.filter((_, i) => i % Math.max(1, Math.floor(nodes.length / 10)) === 0).slice(0, 10);
    const data = new Float32Array(picked.length * 5);
    picked.forEach(([x, y], i) => {
      data.set([x, y, hubX, hubY, (i * .19) % 1], i * 5);
    });

    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    const buffer = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 8);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);
    gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
    return { vao, buffer, count: picked.length };
  }

  private getGrid(tier: keyof typeof grids, mobile: boolean) {
    const key = tier + Number(mobile);
    const ready = this.grids.get(key);
    if (ready) return ready;
    const [cols, rows] = grids[tier];
    const lattice = latticeGrid(mobile);
    const anomaly = anomalyCell(lattice.cols, lattice.rows);
    const data = new Float32Array((cols * rows + 1) * 5);
    const phaseX = cols % (lattice.cols * 2) === 0 ? 0 : .5;
    const phaseY = rows % (lattice.rows * 2) === 0 ? 0 : .5;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const index = row * cols + col;
      data.set([(col + phaseX) / cols, (row + phaseY) / rows, (index + .5) * .61803399, -1, -1], index * 5);
    }
    for (let row = 0; row < lattice.rows; row++) for (let col = 0; col < lattice.cols; col++) {
      if (col === anomaly.col && row === anomaly.row) continue;
      const x = (col + .5) / lattice.cols;
      const y = (row + .5) / lattice.rows;
      const index = Math.round(y * rows - phaseY) * cols + Math.round(x * cols - phaseX);
      data.set([x, y], index * 5 + 3);
    }
    data[cols * rows * 5 + 2] = -1; // The seam's leading edge uses the same instanced quad.
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    const buffer = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (const [index, width, offset] of [[0, 2, 0], [1, 1, 8], [2, 2, 12]]) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, width, gl.FLOAT, false, 20, offset);
      gl.vertexAttribDivisor(index, 1);
    }
    gl.bindVertexArray(null);
    const grid = { vao, buffer, cols, rows };
    this.grids.set(key, grid);
    return grid;
  }

  private updateSeam(scene: Scene, enabled: boolean) {
    const { now, frame, plane } = scene;
    if (!enabled) {
      if (this.seam) this.settle();
      this.nextSeam = Infinity;
      return;
    }
    if (this.seam && now - this.seam.start >= seamDuration) this.settle();
    if (this.nextSeam === Infinity) this.nextSeam = now + claimDelay();
    if (this.seam || now < this.nextSeam || scene.overFigure) return;

    const half = attentionFieldDefaults.seamWidth / 2;
    const left = clampUnit((plane.left - frame.left) / frame.width);
    const right = clampUnit((plane.left + plane.width - frame.left) / frame.width);
    const useLeft = right >= .99 || (left > .01 && Math.random() < .5);
    if (useLeft ? left <= .005 : right >= .995) return;
    const x = useLeft ? .005 + Math.random() * (left - .005) : right + Math.random() * (.995 - right);
    const release = this.claim(now, this.settle);
    if (!release) return;
    this.nextSeam = now + claimDelay();
    this.seam = { x, endX: useLeft ? 1 - half : half, start: now, release };
  }

  get seamActive() { return Boolean(this.seam); }

  private settle = () => {
    this.seam?.release();
    this.seam = undefined;
    this.label.hidden = true;
    delete this.canvas.dataset.fieldSeam;
  };

  pause() {
    this.settle();
    this.nextSeam = Infinity;
    delete this.canvas.dataset.attentionField;
    if (this.debug) this.debug.hidden = true;
  }

  draw(scene: Scene) {
    const { now, bootAt, progress, frame, surface, lattice, pointer, viewport, word, still, mobile } = scene;
    if (now < bootAt || scene.entry <= 0 || progress >= .94 || frame.top + frame.height <= 0) { this.pause(); return; }
    const quality = getQuality().name;
    const tier = mobile && quality === "HIGH" ? "MID" : quality;
    this.updateSeam(scene, !still && !scene.intro && progress === 0 && tier !== "LOW");
    const seam = this.seam;
    const seamT = seam ? Math.min(12, Math.floor((now - seam.start) / 100)) / 12 : 0;
    const seamAmount = seam ? Math.max(1 / 12, seamT) : 0;
    const seamDir = seam && seam.endX < seam.x ? -1 : 1;
    const seamX = seam ? seam.x + (seam.endX - seam.x) * seamT : 0;
    const defaults = attentionFieldDefaults;
    const lead = seam ? seamX + seamDir * defaults.seamWidth / 2 : 0;
    const boot = still ? 1 : Math.floor(clampUnit((now - bootAt) / bootDuration) * 12) / 12;
    const order = clampUnit(progress / .6);
    const tick = still ? -1 : Math.floor(now * .008) / 8;
    const head = [(scene.head[0] - frame.left) / frame.width, (scene.head[1] - frame.top) / frame.height] as const;
    const obs = [(pointer.x - frame.left) / frame.width, (pointer.y - frame.top) / frame.height] as const;
    const opacity = defaults.opacity * scene.entry;
    const { gl } = this;
    const { program, uniforms: u } = this.pass;
    const grid = this.getGrid(tier, mobile);
    const emUv = word?.emUv ?? 0;
    const wordShiftZ = Number(progress > 0 || scene.entry < 1);

    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(program);
    gl.uniform2f(u.uRes, surface.width, surface.height);
    gl.uniform4f(u.uFrame, frame.left - surface.left, frame.top - surface.top, frame.width, frame.height);
    gl.uniform4f(u.uLattice, lattice.left - surface.left, lattice.top - surface.top, lattice.width, lattice.height);
    gl.uniform1f(u.uAspect, frame.width / frame.height);
    gl.uniform2f(u.uHead, ...head);
    gl.uniform3f(u.uClear, ...head, defaults.clearRadius);
    gl.uniform2f(u.uObs, ...obs);
    gl.uniform2f(u.uFollow, lead, Number(pointer.active && !still));
    gl.uniform2f(u.uPitch, frame.width / grid.cols, frame.height / grid.rows);
    gl.uniform1f(u.uObsRadius, defaults.observerRadius);
    gl.uniform1f(u.uStepTime, tick);
    gl.uniform1f(u.uSeamX, seamX);
    gl.uniform1f(u.uSeamW, defaults.seamWidth);
    gl.uniform1f(u.uSeamT, seamAmount);
    gl.uniform1f(u.uBoot, boot);
    gl.uniform1f(u.uOrder, order);
    gl.uniform1f(u.uOpacity, opacity);
    gl.uniform1f(u.uLenMin, defaults.lengthMin);
    gl.uniform1f(u.uLenMax, defaults.lengthMax);
    gl.uniform3fv(u["uRamp[0]"], defaults.ramp);
    gl.uniform1f(u.uTransfer, progress);
    gl.uniform4f(u.uPortraitRect, viewport.x, viewport.y, viewport.width, viewport.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, scene.portrait);
    gl.uniform1i(u.uPortrait, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, word?.texture ?? scene.portrait);
    gl.uniform1i(u.uWord, 1);
    gl.uniform4fv(u.uWordRect, word?.rect ?? [-2, -2, 1, 1]);
    gl.uniform3f(u.uWordShift, emUv * .05, emUv * -.04, wordShiftZ);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(grid.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const instances = grid.cols * grid.rows + Number(Boolean(seam));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, instances);
    renderStats.calls++;
    renderStats.triangles += instances * 2;

    if (!still && progress > 0.6 && this.linkCount > 0) {
      const lp = this.linkPass;
      gl.useProgram(lp.program);
      gl.uniform2f(lp.uniforms.uRes, surface.width, surface.height);
      gl.uniform4f(lp.uniforms.uLattice, lattice.left - surface.left, lattice.top - surface.top, lattice.width, lattice.height);
      gl.uniform2f(lp.uniforms.uObs, pointer.x - surface.left, pointer.y - surface.top);
      gl.uniform3fv(lp.uniforms["uRamp[0]"], defaults.ramp);
      gl.uniform1f(lp.uniforms.uTime, now * 0.001);
      gl.uniform1f(lp.uniforms.uTransfer, progress);
      gl.uniform1f(lp.uniforms.uOpacity, opacity);
      gl.uniform1f(lp.uniforms.uObsRadius, defaults.observerRadius * Math.max(frame.width, frame.height));
      gl.uniform1f(lp.uniforms.uFollowActive, Number(pointer.active));
      gl.uniform4f(lp.uniforms.uPortraitRect, viewport.x, viewport.y, viewport.width, viewport.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, scene.portrait);
      gl.uniform1i(lp.uniforms.uPortrait, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, word?.texture ?? scene.portrait);
      gl.uniform1i(lp.uniforms.uWord, 1);
      gl.uniform4fv(lp.uniforms.uWordRect, word?.rect ?? [-2, -2, 1, 1]);
      gl.uniform3f(lp.uniforms.uWordShift, emUv * 0.05, emUv * -0.04, wordShiftZ);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(this.linkVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.linkCount);
      gl.bindVertexArray(null);
      renderStats.calls++;
      renderStats.triangles += this.linkCount * 2;
    }

    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    if (this.canvas.dataset.attentionField !== tier) this.canvas.dataset.attentionField = tier;
    if (seam) {
      const position = String(seamT);
      if (this.canvas.dataset.fieldSeam !== position) {
        this.canvas.dataset.fieldSeam = position;
        this.label.style.setProperty("--field-lead", `${lead * 100}%`);
        this.label.toggleAttribute("data-field-from-right", seamDir === -1);
      }
      this.label.hidden = false;
    }
    if (this.debug) {
      this.debug.hidden = false;
      const values = {
        uRes: [surface.width, surface.height], uAspect: frame.width / frame.height,
        uHead: head, uClear: [...head, defaults.clearRadius], uObs: obs, uObsRadius: defaults.observerRadius,
        uStepTime: tick, uSeamX: seamX, uSeamW: defaults.seamWidth, uSeamT: seamAmount,
        uBoot: boot, uOrder: order, uOpacity: opacity, uLenMin: defaults.lengthMin,
        uLenMax: defaults.lengthMax, uRamp: ["#EDECE7", "#E02D2D"],
      };
      this.debug.textContent = Object.entries(values).map(([name, value]) =>
        `${name} ${typeof value === "number" ? +value.toFixed(3) : value.map(item => typeof item === "number" ? +item.toFixed(3) : item).join(" ")}`).join("\n");
    }
  }

  destroy() {
    this.pause();
    this.label.remove();
    this.debug?.remove();
    this.gl.deleteVertexArray(this.linkVao);
    this.gl.deleteBuffer(this.linkBuffer);
    for (const { vao, buffer } of this.grids.values()) {
      this.gl.deleteVertexArray(vao);
      this.gl.deleteBuffer(buffer);
    }
    this.gl.deleteProgram(this.linkPass.program);
    this.gl.deleteProgram(this.pass.program);
  }
}