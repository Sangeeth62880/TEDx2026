import type { AmbassadorTrack } from "./ambassadorBackend";

/** Each track has its own portal. Both render the same component, so they always match. */
export const ambassadorTracks: Record<AmbassadorTrack, { path: string; title: string; name: string; short: string; description: string }> = {
  ca: {
    path: "/campus-ambassador",
    title: "CAMPUS",
    name: "Campus Ambassador",
    short: "Campus",
    description: "Promote TEDxCUSAT across departments and colleges.",
  },
  fy: {
    path: "/first-year-ambassador",
    title: "FIRST YEAR",
    name: "First Year Ambassador",
    short: "First Year",
    description: "Connect with first-year students and introduce them to TEDxCUSAT.",
  },
};

export const isAmbassadorTrack = (value: unknown): value is AmbassadorTrack => value === "ca" || value === "fy";
export const otherTrack = (track: AmbassadorTrack): AmbassadorTrack => (track === "ca" ? "fy" : "ca");
