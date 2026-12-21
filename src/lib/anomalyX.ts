/**
 * Anomaly X: the About ("02 - BASELINE") grid, its red X, and the shared numbers that tie the
 * hero dust, the 2D field and the Journey hand-off together. Every tunable lives in ANOMALY_X.
 */
export const ANOMALY_X = {
  /**
   * "The clearing": the "+" grid fills the whole About frame. Columns are fixed per breakpoint; rows follow the frame's
   * height (`rows` is only the estimate used before the first layout). `mask` is the largest X side in cells.
   * Desktop and tablet: the X sits `clearing.margin` cells from the right edge and the statement in a cleared block on
   * the left half. Mobile: the statement clears the top rows and the X is centred below it.
   */
  grid: {
    desktop: { cols: 42, rows: 21, mask: 17 },
    tablet: { cols: 32, rows: 24, mask: 15 },
    mobile: { cols: 16, rows: 28, mask: 10 },
  },
  clearing: {
    /** X bar half-width as a share of its side (the bars run corner to corner with flat cut ends). */
    thickness: .13,
    /** Cells between the X and the right edge. */
    margin: 2,
    /** Share of the columns the cleared block takes; the statement is one cell narrower. */
    share: .5,
    /** Empty rows added around the statement: split above and below on desktop, below it on mobile. */
    pad: { side: 2, stacked: 1 },
    /** The clearing opens once About's headline window (`enter`) passes `play`, and closes again below `reset`. */
    play: .6, reset: .02,
    /** Each cleared cell drops out after start + delay seconds (delay spread per cell), over `fade` seconds. */
    start: .15, delay: [.1, .4], fade: .2,
    /** Statement lines arrive after the clearing: delay + line × stagger (CSS transitions). */
    textDelayMs: 520, lineStaggerMs: 70,
  },
  /** About's own mark size: larger and heavier than the shared sprite so the grid reads at 42 columns. */
  marks: { scale: .46, base: 9, growth: .18, stroke: [1.35, 1.7], heavyFrom: 22 },
  /** "+" turning into the red "×" as its dust lands: 45° over `ms`, swelling to 1 + swell with an overshoot. */
  turn: { ms: 200, swell: .18, overshoot: .25, inkLift: .4 },
  /** Breakpoints in CSS px: tablet from 768, desktop from 1024. */
  breakpoints: { tablet: 768, desktop: 1024 },
  /** Countdown X mask (`xMask`): square, two diagonal bars with flat horizontal cut ends; thickness is a fraction of the mask width. */
  mask: { thickness: .17 },
  /** Glyph sprites: "+" and "×" at 1x CSS px; maxCell caps the glyph at that share of a cell. */
  glyph: { size: 9, stroke: 1.25, maxCell: .6 },
  /** Baseline "+": resting opacity and the slow idle rotation (±deg, noise time step per ms). */
  baseline: { opacity: .32, wobbleDeg: 6, noiseStep: .0004 },
  /** Anomaly "×": the diagonal breathing (opacity min..1, period ms). */
  anomaly: { breatheMin: .85, breathePeriod: 4000 },
  /**
   * Idle glitch: one 1-3 row band of the X slides 1-2 cells for 80-140 ms.
   * The brief asked for every 3-5 s; AGENTS.md's shared anomaly scheduler needs a 6 s minimum gap, which wins.
   */
  glitch: { minDelay: 6000, maxDelay: 8000, rows: [1, 3], shift: [1, 2], holdMs: [80, 140] },
  /** Dust from the hero into the X: particles per anomaly cell, caps, the share of travel spent in normal dust motion, path bend px. */
  particles: { perCell: 3, capDesktop: 2500, capMobile: 900, buildLead: .30, bend: 140 },
  /**
   * Scroll windows as viewport fractions. Build: About top from 60% to 20% (the hero's bottom is About's top).
   * Outro: Journey top (About's bottom) from `outro.start` to `outro.end`; a red scan line crosses the screen left to
   * right over it, About stays to its right and Journey shows to its left. It ends as Journey reaches its pin.
   */
  /**
   * Hero exit, as fractions of the hero's scroll-out: ANOMALY dissolves in place and is gone before `word`; the figure
   * starts to erode (and feed the X) at `figure`, so the two never share the frame's lower half.
   */
  heroExit: { word: .4, figure: .32 },
  scroll: { buildStart: .6, buildEnd: .2, gridFade: .6 },
  /**
   * The scan line: marks within `observe` cells ahead of it brighten to `bright` (the observer resolves them), and X
   * cells within `resolve` cells turn back to "+" before it reaches them.
   */
  outro: { start: .95, end: .05, observe: 3, bright: .78, resolve: 4 },
  /**
   * Journey's timeline bar forms on its own clock once it is fully in view (CSS keyed to `data-formed`): hairline and
   * ticks left to right, then the playhead drops in and its flag pulses (`scale`, `ms`) at `pulseAt` ms.
   */
  pulse: { scale: 1.15, ms: 220, pulseAt: 1250 },
  /** Recompute grid, mask, targets and photo luminance after resizes settle. */
  resizeDebounceMs: 150,
  /**
   * SHOW_ARCHIVE_IN_X: Kaleidoscope (2024) photos faintly dithered through the X only.
   * Off by default: AGENTS.md lists photos inside About as a scrapped decision; flip after owner review.
   */
  photos: {
    SHOW_ARCHIVE_IN_X: false,
    sources: ["/archive/2024/photo-1-640.webp", "/archive/2024/photo-2-640.webp", "/archive/2024/photo-3-640.webp", "/archive/2024/photo-4-640.webp"],
    intervalMs: 5000,
    wipeMs: 900,
    /** Clamped from the brief's 0.8-1.3 / 0.6-1 so the X silhouette always reads first. */
    scale: [.9, 1.18],
    opacity: [.72, 1],
  },
} as const;

/** The figure's and the word's own erosion (0..1) at a point of the hero's scroll-out. */
export const figureErosion = (exit: number) => Math.max(0, (exit - ANOMALY_X.heroExit.figure) / (1 - ANOMALY_X.heroExit.figure));
export const wordErosion = (exit: number) => Math.min(1, exit / ANOMALY_X.heroExit.word);

export type GridTier = keyof typeof ANOMALY_X.grid;
export const gridTier = (width: number): GridTier =>
  width >= ANOMALY_X.breakpoints.desktop ? "desktop" : width >= ANOMALY_X.breakpoints.tablet ? "tablet" : "mobile";

export type XLayout = {
  version: number;
  tier: GridTier;
  cols: number;
  rows: number;
  /** Cell edge in CSS px and the grid's offset inside the panel. */
  cell: number;
  padX: number;
  padY: number;
  /** 1 for X cells. */
  anomaly: Uint8Array;
  /** 1 for cells cleared for the statement. */
  clear: Uint8Array;
  /** The statement's width and top inside the panel, in CSS px. */
  textWidth: number;
  textTop: number;
  /** Indices of X cells, row-major. */
  cells: Uint16Array;
  perCell: number;
  /** Build-progress value at which each cell's dust lands (indexed by grid cell). Written by the dust director. */
  arrival: Float32Array;
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Point-in-polygon for the X mask: equivalent to sampling a rendered mask's alpha at each cell centre with threshold 0.5. */
function inside(x: number, y: number, poly: readonly number[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const xi = poly[i], yi = poly[i + 1], xj = poly[j], yj = poly[j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** The red X as one flag per cell: square, `side` rows tall and centred in the grid. */
export function xMask(cols: number, rows: number, side: number) {
  const bar = ANOMALY_X.mask.thickness * side * Math.SQRT2;
  const ox = (cols - side) / 2, oy = (rows - side) / 2;
  const a = [0, 0, bar, 0, side, side, side - bar, side];
  const b = [side - bar, 0, side, 0, bar, side, 0, side];
  const mask = new Uint8Array(cols * rows);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const x = col + .5 - ox, y = row + .5 - oy;
    if (x < 0 || y < 0 || x > side || y > side || !(inside(x, y, a) || inside(x, y, b))) continue;
    mask[row * cols + col] = 1;
  }
  return mask;
}

/** About's X: cell centres inside two corner-to-corner bars of a `side`-cell square at (x0, y0). */
function clearingX(cols: number, rows: number, x0: number, y0: number, side: number) {
  const k = ANOMALY_X.clearing.thickness, mask = new Uint8Array(cols * rows);
  if (side < 3) return mask;
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const u = (col - x0 + .5) / side, v = (row - y0 + .5) / side;
    if (u <= 0 || u >= 1 || v <= 0 || v >= 1) continue;
    const a = k + v * (1 - 2 * k);
    if (Math.abs(u - a) < k || Math.abs(u - (1 - a)) < k) mask[row * cols + col] = 1;
  }
  return mask;
}

let version = 0;
/**
 * The clearing layout for a panel of width × height CSS px. `textHeight(width)` sets the statement to that width and
 * returns its height; it runs once per layout (on resize only).
 */
export function computeLayout(width: number, height: number, viewportWidth: number, textHeight: (width: number) => number): XLayout {
  const tier = gridTier(viewportWidth);
  const { cols, mask } = ANOMALY_X.grid[tier];
  const C = ANOMALY_X.clearing;
  const cell = Math.max(1, width / cols);
  const rows = Math.max(1, Math.floor(height / cell + .01));
  const padX = 0, padY = (height - rows * cell) / 2;
  let x0: number, y0: number, side: number, textWidth: number, textTop: number;
  let clearCols: number, clearTop: number, clearRows: number;
  if (tier === "mobile") {
    // Stacked: the statement takes the top rows, the X is centred in the rows left below it.
    textWidth = width;
    clearCols = cols;
    clearTop = 0;
    clearRows = Math.min(rows, Math.ceil(textHeight(textWidth) / cell) + C.pad.stacked);
    side = Math.max(0, Math.min(mask, rows - clearRows - 1, cols - 2));
    x0 = Math.floor((cols - side) / 2);
    y0 = clearRows + Math.floor((rows - clearRows - side) / 2);
    textTop = padY;
  } else {
    side = Math.max(0, Math.min(mask, rows - 2));
    x0 = cols - side - C.margin;
    y0 = Math.floor((rows - side) / 2);
    clearCols = Math.round(cols * C.share);
    textWidth = cell * (clearCols - 1);
    const text = textHeight(textWidth);
    clearRows = Math.min(rows, Math.ceil(text / cell) + C.pad.side);
    clearTop = Math.round((rows - clearRows) / 2);
    textTop = padY + (clearTop + clearRows / 2) * cell - text / 2;
  }
  const anomaly = clearingX(cols, rows, x0, y0, side);
  const clear = new Uint8Array(cols * rows);
  for (let row = clearTop; row < clearTop + clearRows; row++) for (let col = 0; col < clearCols; col++) clear[row * cols + col] = 1;
  const list: number[] = [];
  for (let i = 0; i < anomaly.length; i++) if (anomaly[i]) list.push(i);
  const cap = tier === "mobile" ? ANOMALY_X.particles.capMobile : ANOMALY_X.particles.capDesktop;
  const perCell = Math.max(1, Math.min(ANOMALY_X.particles.perCell, Math.floor(cap / Math.max(1, list.length))));
  const cells = Uint16Array.from(list);
  const arrival = new Float32Array(cols * rows);
  fallbackTiming({ cols, cells, arrival });
  return { version: ++version, tier, cols, rows, cell, padX, padY, anomaly, clear, textWidth, textTop, cells, perCell, arrival };
}

/** Timing used without WebGL dust: cells land left to right. */
export function fallbackTiming({ cols, cells, arrival }: Pick<XLayout, "cols" | "cells" | "arrival">) {
  for (const index of cells) arrival[index] = .62 + .38 * (index % cols) / Math.max(1, cols - 1);
}

/** The scan line's x in viewport px at outro progress `exit` (just off screen at 0 and 1). */
export const scanX = (exit: number, width: number) => exit * (width + 4) - 2;

type Measured = {
  sectionTop: number; sectionHeight: number; holdHeight: number;
  panelLeft: number; panelOffset: number; panelWidth: number; panelHeight: number;
  heroTop: number; heroHeight: number; journeyTop: number; viewport: number; width: number;
};

type Box = { left: number; top: number; width: number; height: number };
const boxes = { panel: {} as Box, grid: {} as Box };
function assign(box: Box, left: number, top: number, width: number, height: number) {
  box.left = left; box.top = top; box.width = width; box.height = height;
  return box;
}

/** Shared, measured-on-refresh geometry. Frame code only reads cached numbers (no layout reads). */
export const anomalyX = {
  layout: undefined as XLayout | undefined,
  measured: undefined as Measured | undefined,
  elements: undefined as { section: HTMLElement; hold: HTMLElement; panel: HTMLElement; hero: HTMLElement; journey: HTMLElement } | undefined,

  /** Bumped on every measure so cached dust timing is rebuilt against fresh geometry. */
  revision: 0,

  measure() {
    const e = this.elements;
    if (!e) return;
    this.revision++;
    const y = scrollY;
    const section = e.section.getBoundingClientRect(), hold = e.hold.getBoundingClientRect(), panel = e.panel.getBoundingClientRect();
    // Journey pins at "top top"; its pin spacer stays in flow, so measure that while pinned.
    const spacer = e.journey.parentElement?.classList.contains("pin-spacer") ? e.journey.parentElement : e.journey;
    const hero = e.hero.getBoundingClientRect();
    this.measured = {
      sectionTop: section.top + y, sectionHeight: section.height, holdHeight: hold.height,
      panelLeft: panel.left, panelOffset: panel.top - hold.top, panelWidth: panel.width, panelHeight: panel.height,
      heroTop: hero.top + y, heroHeight: hero.height, journeyTop: spacer.getBoundingClientRect().top + y,
      viewport: innerHeight, width: document.documentElement.clientWidth,
    };
  },

  /** About's sticky hold: the hold box top in viewport px. Equal to the section top when the hold is off. */
  holdTop(y: number) {
    const m = this.measured!;
    const top = m.sectionTop - y;
    return Math.min(Math.max(top, 0), top + m.sectionHeight - m.holdHeight);
  },

  /** The panel and the grid inside it, in viewport px. The returned boxes are reused. */
  panelBox(y = scrollY) {
    const m = this.measured;
    if (!m) return undefined;
    return assign(boxes.panel, m.panelLeft, this.holdTop(y) + m.panelOffset, m.panelWidth, m.panelHeight);
  },
  gridBox(y = scrollY) {
    const panel = this.panelBox(y), l = this.layout;
    if (!panel || !l) return undefined;
    return assign(boxes.grid, panel.left + l.padX, panel.top + l.padY, l.cols * l.cell, l.rows * l.cell);
  },

  /** Reused by progress() so frame code never allocates. */
  state: { build: 0, enter: 0, exit: 0 },

  /**
   * build: 0 at the top of the page, 1 when About's top reaches 20% (the dust clock).
   * enter: the headline window, About top 60% → 20%.
   * exit: the outro, Journey top `outro.start` → `outro.end` (the scan line's crossing).
   */
  progress(y = scrollY) {
    const m = this.measured, state = this.state;
    if (!m) { state.build = state.enter = state.exit = 0; return state; }
    const { buildStart, buildEnd } = ANOMALY_X.scroll, { start, end } = ANOMALY_X.outro;
    const vh = m.viewport, top = m.sectionTop - y;
    state.build = clamp(y / this.buildEnd());
    state.enter = clamp((buildStart - top / vh) / (buildStart - buildEnd));
    state.exit = clamp((start - (m.journeyTop - y) / vh) / (start - end));
    return state;
  },
  buildEnd() {
    const m = this.measured;
    return m ? Math.max(1, m.sectionTop - ANOMALY_X.scroll.buildEnd * m.viewport) : 1;
  },
  /** Converts the figure's erosion into build progress, so dust leaves the figure with the shader erosion. */
  depart(erosion: number) {
    const m = this.measured, { figure } = ANOMALY_X.heroExit;
    const dissolve = figure + (1 - figure) * erosion;
    return m ? (m.heroTop + dissolve * m.heroHeight) / this.buildEnd() : dissolve;
  },
};
