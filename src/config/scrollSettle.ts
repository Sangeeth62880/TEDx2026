/** The gentle pull that rests each home section full screen once the visitor stops scrolling near its start. */
export const scrollSettle = {
  flags: {
    /** The settle itself. */
    SCROLL_SETTLE: true,
    /** Slow wheel scrolling lingers as a section crosses its rest position. */
    SCROLL_DWELL: true,
    /** Both effects on touch devices. */
    SCROLL_SETTLE_TOUCH: false,
  },
  /** Sections that rest at their top. A pinned one rests at the start and the end of its pin instead. */
  sections: ["hero", "about", "journey", "speakers", "countdown", "past-speakers", "footer"],
  /** How far from a rest position the pull reaches, above or below, as a share of the viewport height. */
  captureDistance: .18,
  /** Milliseconds without wheel, touch, key or pointer input before the page may settle. */
  idleDelay: 150,
  /** Seconds. */
  settleDuration: .7,
  /** The page counts as stopped below this speed, in px per second. Lower leaves a visible crawl before the pull. */
  velocityThreshold: 90,
  /** After a settle or a stop, the page has to move this far before it may settle again, in px. */
  rearmDistance: 10,
  /** The dwell's reach on either side of a rest position, as a share of the viewport height. */
  dwellRange: .06,
  /** The most the dwell takes off the scroll speed. */
  dwellMaxReduction: .3,
  /** The dwell fades out towards this speed and never touches anything faster, in viewport heights per second. */
  dwellVelocity: 1,
  /** The longest dwell at one rest position, in milliseconds. */
  dwellMaxMs: 400,
};
