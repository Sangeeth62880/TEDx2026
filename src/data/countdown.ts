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
   * The section's own entrance, scrubbed: the section top's distance from the top of the viewport, in viewport heights.
   */
  intro: {
    wave: { from: .8, to: .15, staggerMs: 20 },
    text: { from: .8, to: .2, shiftPx: 8, duration: .3, stagger: .06 },
  },
  /**
   * Each grid row and each text leaves on its own, by its own place in the viewport: it rests until its lower edge
   * enters the top `band` (in viewport heights) and is gone when that edge leaves the screen. Digits unwind the way
   * they came, then their row drops onto the band's lower edge, or onto this section's end once that is higher.
   */
  outro: {
    band: .2,
    /** Shares of a row's own way through the band. */
    unwind: { from: 0, to: .375 },
    fall: { from: .325, to: 1 },
    /** The share of its drop a row spends fading out. */
    fade: .3,
  },
  maxDpr: 2,
} as const;
