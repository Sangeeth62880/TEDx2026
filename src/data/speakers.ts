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

/** Every tunable of the section. Its entrance and exit follow the shared `handover` (src/lib/handover.ts). */
export const speakersSection = {
  label: "03 - ANOMALIES",
  headline: "The people who refused the baseline.",
  copy: {
    index: "Speakers",
    unrevealed: "To be revealed",
    viewProfile: "View profile",
    close: "Close",
    linkedin: "LinkedIn",
    website: "Website",
  },
  flags: {
    /** The slow band that shows a strip of the portrait in the hero's red and black (grayscale on unrevealed subjects). */
    SPEAKER_SCAN_BAND: false,
  },
  /** Scroll length each speaker owns, in viewport heights. */
  pin: { perSpeakerVh: 60 },
  snap: { minDuration: .2, maxDuration: .45, delay: .08, ease: "power2.out" },
  /** Clicking a name or pressing an arrow key travels to that speaker's slice. */
  jump: { duration: .9 },
  /** The red "×" pops in once the entrance reaches `markAt`; the first portrait settles from `portraitScale`. */
  intro: { markAt: .6, markMs: 160, portraitScale: 1.02 },
  portrait: { contrast: 1.12, maxDpr: 2 },
  /** A portrait change is one crossfade; the incoming portrait settles from `scale`. */
  change: { ms: 400, reducedMs: 200, scale: 1.02, nameMs: 350 },
  band: { height: .06, ms: 8000, opacity: .9 },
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
 * promised headcount. Replace a slot's fields and set `revealed: true` to announce someone.
 */
const lineup: SpeakerEntry[] = [unrevealed("anomaly-1"), unrevealed("anomaly-2"), unrevealed("anomaly-3")];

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
