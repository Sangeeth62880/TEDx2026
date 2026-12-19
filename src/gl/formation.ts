/**
 * Loader formation, in seconds from the moment the dust leaves the logo: one short, straight move.
 * Grains leave almost together (over `launch`) and land from the head (`land`) to the shoulders (`stagger` later).
 * The real figure follows the landing dust down the plane: it starts `lead` before the head settles,
 * takes `stagger` to reach the shoulders, and each point fades over `fade`.
 */
export const FORMATION = { launch: .15, land: .85, stagger: .45, lead: .2, fade: .35 } as const;
export const revealStart = FORMATION.land - FORMATION.lead;
export const revealLength = FORMATION.stagger + FORMATION.fade;
/** How far the bottom of the plane trails the top, in units of one point's fade. */
export const revealSweep = FORMATION.stagger / FORMATION.fade;
