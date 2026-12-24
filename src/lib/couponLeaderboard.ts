export type CouponEntry = { rank: number; name: string; books: number; sold: number };

/** Keeps only the four public fields. Null when the answer is not a leaderboard. */
export function parseCouponEntries(payload: unknown): CouponEntry[] | null {
  const entries = (payload as { entries?: unknown } | null)?.entries;
  if (!Array.isArray(entries)) return null;
  const valid = entries.every(row => typeof row?.rank === "number" && typeof row.name === "string"
    && typeof row.books === "number" && typeof row.sold === "number");
  return valid ? entries.map(({ rank, name, books, sold }) => ({ rank, name, books, sold })) : null;
}
