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
  captureDistance: .24,
  /** Milliseconds without wheel, touch, key or pointer input before the page may settle. */
  idleDelay: 150,
  /** Seconds. */
  settleDuration: .6,
  /** The page counts as stopped below this speed, in px per second. Lower leaves a visible crawl before the pull. */
  velocityThreshold: 90,
  /** After a settle or a stop, the page has to move this far before it may settle again, in px. */
  rearmDistance: 10,
  /** The dwell's reach on either side of a rest position, as a share of the viewport height. */
  dwellRange: .08,
  /** The most the dwell takes off the scroll speed. */
  dwellMaxReduction: .4,
  /** The dwell fades out towards this speed and never touches anything faster, in viewport heights per second. */
  dwellVelocity: 1,
  /** The longest dwell at one rest position, in milliseconds. */
  dwellMaxMs: 400,
  /**
   * Sections that a slow or medium wheel scroll going down stops at even if it was heading further, so the last screen
   * before the footer is not skipped. The stop is the settle itself, started early enough to meet the page's speed.
   */
  stops: ["past-speakers"],
  /** Anything faster, in viewport heights per second as the section arrives, is a fling and passes. */
  stopVelocity: 2,
  /** Once the page has stopped, a pause or a harder push goes on at once. Otherwise the wheel does after this long, in milliseconds from the start. */
  stopMaxMs: 1200,
  /** A wheel step this many times larger than the ones before it is a harder push. */
  stopPush: 1.8,
};
