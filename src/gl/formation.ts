/**
 * Loader formation, in seconds from the moment the dust leaves the logo. It mirrors the hero's exit into About:
 * a line sweeps down the plane at a steady speed, and the figure exists only above it.
 * Grains stay in the logo until the line reaches their place (`sweep` seconds from top to bottom, loosened by
 * `grain`), then fly straight there in `travel`. The logo's left end flies furthest, so it leaves `lead` earlier than
 * the right end: the logo empties from top to bottom instead of trailing off from right to left. The real figure fades in over `fade` as each row lands.
 */
export const FORMATION = { sweep: 1.05, travel: .5, lead: .22, grain: .1, fade: .3 } as const;
/** Where the top of the head sits on the plane, from its top edge. The line starts here. */
export const crown = .036;
export const revealStart = FORMATION.lead + FORMATION.travel - .05 - crown * FORMATION.sweep;
export const revealLength = FORMATION.sweep + FORMATION.fade;
/** How far the bottom of the plane trails the top, in units of one point's fade. */
export const revealSweep = FORMATION.sweep / FORMATION.fade;
