/** Every tunable of the countdown section, "The Grid Counts Down". */
export const countdownSection = {
  /** Absolute instants with their offset, so every visitor counts to the same moment. Both times of day are placeholders. */
  eventStart: "2027-01-10T09:00:00+05:30",
  eventEnd: "2027-01-10T18:00:00+05:30",
  labels: { days: "DAYS", hours: "HOURS", minutes: "MINUTES", seconds: "SECONDS" },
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
    CURSOR: true,
  },
  /** Cells around and between the 5 × 7 digits. `stacked` (below 768px) puts DD HH over MM SS. */
  grid: {
    digitGap: 1,
    groupGap: 3,
    wide: { marginX: 4, marginY: 4, mask: 13 },
    stacked: { marginX: 2, marginY: 3, rowGap: 2, mask: 17 },
  },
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
    /** Idle rotation and cursor ease in over this distance after joining, so no mark jumps. */
    settle: .2,
    wave: { from: .36, to: .08, staggerMs: 20 },
    text: { from: .2, to: 0, shiftPx: 8, duration: .3, stagger: .06 },
  },
  /** The section bottom's distance from the top of the viewport. Baseline rows go first, bottom to top, digits last. */
  outro: { from: .92, to: .52, baselineBy: .65, digitsFrom: .6 },
  maxDpr: 2,
} as const;
