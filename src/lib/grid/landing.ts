/**
 * Where the Speakers outro's full-screen grid lands. The section below publishes its grid in document px, and the outro
 * publishes the scroll position at which the two lattices coincide, so exactly one of them draws each mark.
 */
export const gridLanding = {
  field: undefined as { left: number; top: number; cell: number; cols: number; rows: number } | undefined,
  /** Undefined where no full-screen grid precedes the section (phones, reduced motion). */
  joinY: undefined as number | undefined,
};
