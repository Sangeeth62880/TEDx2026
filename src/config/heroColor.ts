/**
 * The hero's contrast, in one place. The shaders, the frame's CSS and the static fallback all read it.
 * After changing blackPoint, contrast or a red, run `node scripts/hero-fallback.mjs` to export the fallback again.
 */
export const heroColor = {
  /** Figure: values below this become pure black (0 to 1). */
  blackPoint: .08,
  /** Figure: slope of the S curve at its middle. 1 is a straight line, 1.5 the most. */
  contrast: 1.15,
  /** Figure: how saturated the reds are. 1 leaves them alone. Whites and greys never change. */
  redSaturation: 1.2,
  /** Figure: the red its highlights lean toward. The site's --red. */
  redValue: "#e02d2d",
  /**
   * Glow behind the figure, against its original strength and radius. Most of it hides behind the head, and a smaller
   * radius dims what shows: at .85, a strength of 2 makes the red beside the head 25% stronger than the original.
   */
  glowIntensity: 2,
  glowRadius: .85,
  /** Background: how much darker the edges are than the page. Fades out at the hero's bottom edge. */
  edgeDarkness: .4,
  /** Frame lines, ruler ticks, corner marks and the stripes in ANOMALY. */
  greyValue: "#5a5a5e",
  /** How far the stripes in ANOMALY go from the letters' off-white to greyValue. */
  stripeOpacity: .5,
  /** Background grain, against its original strength. */
  grainOpacity: .8,
  /** The faint marks behind the figure. They were .13: the figure's deeper blacks would make them stand out more. */
  fieldOpacity: .09,
} as const;

/** "#rrggbb" as three values from 0 to 1. */
export const hexToRgb = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255) as [number, number, number];
