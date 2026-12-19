/**
 * Loader formation, in seconds from the moment the logo starts to crumble.
 * The logo streams away over `launch`, the head's dust first. The head has landed by `land`, the shoulders `stagger` later.
 * The real figure follows the landing dust down the plane: it starts `lead` before the head's last grains settle,
 * takes `stagger` to reach the shoulders, and each point fades over `fade`. There is no still frame in between.
 */
export const FORMATION = { launch: .9, land: 1.7, stagger: 1.2, lead: .3, fade: .55 } as const;
export const revealStart = FORMATION.land - FORMATION.lead;
export const revealLength = FORMATION.stagger + FORMATION.fade;
/** How far the bottom of the plane trails the top, in units of one point's fade. */
export const revealSweep = FORMATION.stagger / FORMATION.fade;
