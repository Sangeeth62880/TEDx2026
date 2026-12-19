import { content, tba, type Speaker } from "@/content/content";

export type PastEdition = { id: string; name: string; date: string; speakers: Speaker[] };

/** Newest first. An edition joins once every one of its speakers has a photo, so no empty card can ship. */
export const pastEditions: PastEdition[] = content.editions
  .filter(edition => edition.speakers.length > 0 && edition.speakers.every(speaker => speaker.photo))
  .sort((a, b) => b.year - a.year)
  .map(({ year, name, date, speakers }) => ({
    id: String(year), name, speakers,
    // The year is confirmed even where the day is not.
    date: tba(date) === "TBA" ? String(year) : date,
  }));

/** Every tunable of the Past speakers carousel. */
export const pastSpeakersSection = {
  /** `full` cards fit in the row, then `peek` of the next one shows. Phones size the card itself instead. */
  perView: {
    desktop: { full: 3, peek: .12 },
    tablet: { full: 2, peek: .12 },
    mobile: { cardWidth: .85 },
  },
  bioLines: 4,
  /** Photo corrections. The 2024 source files have slightly skewed edges, which a small zoom pushes out of the frame. */
  framing: {
    zoom: { "2024": 1.04 } as Record<string, number>,
    focus: { "P. R. Poduval": "50% 34%" } as Record<string, string>,
  },
  copy: { previous: "Prev", next: "Next", editions: "Edition" },
  drag: {
    /** Movement that turns a press into a drag, so shorter presses still click links. */
    thresholdPx: 6,
    /** The release speed carries the row this much further before it settles on a card. */
    momentumMs: 180,
  },
  /** Without scroll events for this long, a scroll has ended. Only for browsers without `scrollend`. */
  settleMs: 140,
  hoverMs: 300,
  switchEdition: { outMs: 200, inMs: 300, staggerMs: 40 },
  /** Plays once. Positions are the share of the viewport height above which the element starts it. */
  entrance: { headAt: .72, rowAt: .82, headMs: 500, photoMs: 400, scaleFrom: .98, staggerMs: 40, textMs: 400, textShiftPx: 8 },
} as const;
