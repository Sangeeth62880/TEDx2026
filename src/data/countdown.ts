/** Every tunable of the countdown section, "The Grid Counts Down". */
export const countdownSection = {
  /** Absolute instants with their offset, so every visitor counts to the same moment. Both times of day are placeholders. */
  eventStart: "2027-01-10T09:00:00+05:30",
  eventEnd: "2027-01-10T18:00:00+05:30",
  labels: { days: "DAYS", hours: "HOURS", minutes: "MINUTES", seconds: "SECONDS" },
  /** Numbered like the other section labels: "04 - UNTIL ANOMALY". */
  index: "04",
  copy: {
    eyebrow: "UNTIL ANOMALY",
    /** The part before the first " · " is the line shown without JavaScript. */
    line: "January 10, 2027 · Cochin University of Science and Technology",
    live: "HAPPENING NOW",
    after: "SEE YOU NEXT EDITION",
  },
  flags: {
    /** Development builds only: `?countdownNow=2027-01-10T08:59:50+05:30` starts the clock at that instant. */
    SIMULATED_NOW: true,
  },
  /** Cells around and between the 5 × 7 digits. `stacked` (below 768px) puts DD HH over MM SS. */
  grid: {
    digitGap: 1,
    groupGap: 3,
    wide: { marginX: 4, marginY: 4, mask: 13 },
    stacked: { marginX: 2, marginY: 3, rowGap: 2, mask: 17 },
  },
  /**
   * Legibility. Digit marks are far heavier than the field: arm length and stroke as shares of a cell. The "+" marks
   * around the digits drop to `fieldOpacity`.
   */
  digit: { size: 1.16, stroke: .27, fieldOpacity: .13 },
  /** One cell turning between "+" and "×". Cells changed by a tick start 10ms later per row. */
  flip: { ms: 180, rowStaggerMs: 10 },
  /** Digits giving way to the red X, or back: the whole diagonal wave. */
  stateWaveMs: 600,
  /**
   * Scroll windows, as the section top's distance from the top of the viewport in viewport heights. At `joinAt` the
   * Speakers grid has become this grid and scrolls with it; its marks outside this grid are gone by `clearBy`.
   */
  intro: {
    joinAt: .5,
    clearBy: .15,
    /** Idle rotation eases in over this distance after joining, so no mark jumps. */
    settle: .2,
    wave: { from: .36, to: .08, staggerMs: 20 },
    text: { from: .2, to: 0, shiftPx: 8, duration: .3, stagger: .06 },
  },
  /**
   * The section bottom's distance from the top of the viewport, in viewport heights. The digits and text unwind the way
   * they came, then the rows drop, lowest first, onto the rule that opens the next section. `held` applies where the
   * section sticks for `holdVh`; `flow` is for phones.
   */
  holdVh: 70,
  outro: {
    held: { unwind: { from: 1.42, to: 1.12 }, fall: { from: 1.16, to: .62 } },
    flow: { unwind: { from: .92, to: .7 }, fall: { from: .74, to: .35 } },
    /** Share of the fall by which the top row trails the bottom row, and the share of its drop a row spends fading out. */
    rowLag: .5,
    fade: .3,
  },
  /** The next section rises out of that rule. Positions are its top (or a card's) in viewport heights. */
  arrival: { rule: { from: 1, to: .8 }, head: { from: .9, to: .6 }, card: { from: .98, to: .7, shiftPx: 32, columnLag: .04 } },
  maxDpr: 2,
} as const;
