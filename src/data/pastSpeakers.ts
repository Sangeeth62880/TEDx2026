import { content, tba, type Speaker } from "@/content/content";

export type PastEdition = { id: string; name: string; date: string; speakers: Speaker[] };

/** Years shown here, by the owner's choice. With two or more, the edition tag becomes a switcher. */
const shownYears = [2026];

/** Newest first. An edition also needs a photo for every speaker, so no empty card can ship. */
export const pastEditions: PastEdition[] = content.editions
  .filter(edition => shownYears.includes(edition.year) && edition.speakers.length > 0 && edition.speakers.every(speaker => speaker.photo))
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
  /** Plays once. The title starts as the section's top passes `headAt`, the cards as the row's top passes `rowAt`, in viewport heights. */
  entrance: {
    /** The top rule draws in with the scroll, as the section top passes these viewport heights. */
    rule: { from: 1, to: .8 },
    headAt: .95, rowAt: .95, headMs: 500, photoMs: 400, scaleFrom: .98, staggerMs: 40, textMs: 400, textShiftPx: 8,
  },
} as const;
