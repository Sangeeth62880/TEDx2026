import { artwork, content, tba } from "@/content/content";

export type SpeakerEntry = {
  id: string;
  name: string;
  /** Role or designation. */
  role: string;
  talkTitle?: string;
  /** 80 to 120 words, shown in the profile panel. */
  bio?: string;
  /**
   * Either one file ("/speakers/name.webp") or a rendition base ("/speakers/name"), which serves
   * `-480` and `-960` AVIF and WebP files.
   */
  image: string;
  imageAlt: string;
  /** false shows the faceless subject and "To be revealed". Flip it once the team announces the speaker. */
  revealed: boolean;
  links?: { linkedin?: `https://${string}`; website?: `https://${string}` };
};

/** Every tunable of the section, its entrance from Journey and its outro. */
export const speakersSection = {
  copy: {
    heading: "Speakers",
    /** Stands in the index for a name that is not announced, with its position: "Speaker 01". */
    slot: "Speaker",
    unrevealed: "To be revealed",
    viewProfile: "View profile",
    close: "Close",
    linkedin: "LinkedIn",
    website: "Website",
  },
  flags: {
    /** The slow band that shows a strip of the portrait in the hero's red and black (grayscale on unrevealed subjects). */
    SPEAKER_SCAN_BAND: true,
  },
  /** Scroll length each speaker owns, in viewport heights. */
  pin: { perSpeakerVh: 50 },
  snap: { minDuration: .2, maxDuration: .45, delay: .08, ease: "power2.out" },
  /** Clicking a name or pressing an arrow key travels to that speaker's slice. */
  jump: { duration: .9 },
  /**
   * Journey into Speakers, scrubbed. `from` and `to` are this section's top edge as a share of the viewport height.
   * Journey's heading, cards and ruler step back by `exit`; this section's parts arrive by `enter`.
   */
  exit: { from: 1, to: .4, opacity: .3, shiftPx: -16 },
  enter: {
    from: .95, to: .35, opacity: .2, shiftPx: 16, stagger: .06, nameStagger: .03,
    /** The red "×" pops in on the first name once the entrance is this far along. */
    markAt: .6, markMs: 160,
  },
  portrait: {
    cellPx: 11,
    mobileCellPx: 14,
    contrast: 1.12,
    maxDpr: 2,
    /** The resting "+" between two portraits, as in the About grid. */
    baseline: { size: .5, opacity: .32, stroke: 1.25 },
  },
  /** Portrait change: `spread` is how far the bottom row trails the top row. */
  change: { ms: 600, spread: .6, crossfadeMs: 200, nameMs: 350 },
  band: { height: .06, ms: 8000, opacity: .9 },
  /** The end of the last speaker's slice: the portrait breaks into its grid before the section lets go. */
  outro: { vh: 35 },
  mobile: { swipePx: 40 },
  /** Both dimensions stay at or under 1200 px on the long edge for a 4:5 crop. */
  imageWidths: [480, 960],
  resizeDebounceMs: 150,
} as const;

/** The faceless hero subject stands in for anyone not announced yet. */
export const subjectImage = artwork.subject.src;

const unrevealed = (id: string): SpeakerEntry =>
  ({ id, name: "", role: "", image: subjectImage, imageAlt: speakersSection.copy.unrevealed, revealed: false });

/**
 * The ANOMALY lineup. No speaker is confirmed yet, so every slot is unrevealed. The slots are placeholders, not a
 * promised headcount; any number works and the section follows it. Replace a slot's fields and set `revealed: true` to announce someone.
 */
const lineup: SpeakerEntry[] = [1, 2, 3, 4, 5, 6].map(slot => unrevealed(`anomaly-${slot}`));

/**
 * Layout preview with real portraits: `NEXT_PUBLIC_SPEAKERS_PREVIEW=genesis npm run build` borrows the Genesis archive
 * (fourth slot unrevealed). Never set it on the live site, because those people are not ANOMALY speakers.
 */
const preview = (): SpeakerEntry[] => content.editions.at(-1)!.speakers.map((speaker, index) => ({
  id: `preview-${index + 1}`,
  name: speaker.name,
  role: tba(speaker.role),
  bio: speaker.bio,
  image: `${speaker.photo!.base}-1280.webp`,
  imageAlt: speaker.photo!.alt,
  revealed: index !== 3,
}));

export const speakers: SpeakerEntry[] = process.env.NEXT_PUBLIC_SPEAKERS_PREVIEW === "genesis" ? preview()
  : lineup.length ? lineup : [unrevealed("anomaly-1")];
