import type { Edition } from "@/content/content";

/** The playhead stands at a card within this share of the way to its neighbours. */
const AT_CARD = .12;

const stamp = (months: number) => `${Math.floor(months / 12)}:${String(months % 12 + 1).padStart(2, "0")}`;

/**
 * The Journey playhead's YYYY:MM. `position` counts cards, so 1.5 is halfway from the second to the third.
 * At a card it is that event's own month, or the year alone while its date is unconfirmed. Between two cards it
 * counts real months from one to the other, so December is always followed by January of the next year.
 */
export function createTimecode(editions: Pick<Edition, "year" | "date">[]) {
  const cards = editions.map(({ year, date }) => {
    const held = new Date(date), known = !Number.isNaN(held.getTime());
    return { year, known, months: year * 12 + (known ? held.getMonth() : 0) };
  });
  const last = cards.length - 1;
  return (position: number) => {
    const at = Math.min(last, Math.max(0, position)), near = Math.round(at);
    if (Math.abs(at - near) <= AT_CARD) return cards[near].known ? stamp(cards[near].months) : String(cards[near].year);
    const from = Math.floor(at), start = cards[from].months;
    return stamp(Math.floor(start + (cards[from + 1].months - start) * (at - from)));
  };
}
