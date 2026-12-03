export const TODO = "TODO:" as const;

export function tba(value: string = TODO) {
  return !value || value.startsWith(TODO) ? "TBA" : value;
}

export type EventStatus = "soon" | "open" | "soldout";

type EventDetails = {
  title: "ANOMALY";
  date: string;
  time?: string;
  venue: string;
  status: EventStatus | typeof TODO;
  ticketUrl: string;
};

export type Edition = {
  year: number;
  name: string;
  theme: string;
  photos: string[];
};

export type Speaker = {
  slug?: string;
  hidden?: boolean;
  name: string;
  role: string;
  org: string;
  talk: string;
  bio: string;
  photo: string;
};

export type TeamMember = {
  name: string;
  role: string;
  photo: string;
};

export type MerchItem = {
  name: string;
  price: string;
  images: string[];
  url: string;
};

export type SiteContent = {
  event: EventDetails;
  about: { statement: string };
  editions: Edition[];
  speakers: Speaker[];
  team: TeamMember[];
  merch: MerchItem[];
  merchUrl?: string;
  contact: { email: string; instagram: string; linkedin: string };
};

export const content: SiteContent = {
  event: {
    title: "ANOMALY",
    date: TODO,
    venue: TODO,
    status: TODO,
    ticketUrl: TODO,
  },
  about: {
    statement: "TEDxCUSAT is an independently organized TEDx event at Cochin University of Science and Technology. With ANOMALY, we’re exploring what becomes visible when familiar patterns break.",
  },
  editions: [
    { year: 2019, name: "Un-Quintessential", theme: TODO, photos: [TODO] },
    { year: 2021, name: "Pause. Reset. Restart.", theme: TODO, photos: [TODO] },
    { year: 2022, name: "Transcendence", theme: "Beyond All Bounds", photos: [TODO] },
    { year: 2023, name: "Divergence", theme: "Reframing Radicals", photos: [TODO] },
    { year: 2024, name: "Kaleidoscope", theme: "Alchemy of Voices", photos: [TODO] },
    { year: 2026, name: "Genesis", theme: "From Concept to Impact", photos: [TODO] },
  ],
  speakers: [],
  team: [],
  merch: [],
  contact: {
    email: "outreach@tedxcusat.in",
    instagram: TODO,
    linkedin: TODO,
  },
};

export const artwork = {
  hero: {
    portrait: "/hero/ravi_portrait.webp",
    depth: "/hero/ravi_depth.png",
  },
  logo: {
    src: "/hero-2026/tedxcusat-lockup.png",
    alt: "TEDxCUSAT",
    width: 660,
    height: 160,
  },
  subject: {
    src: "/hero-2026/portrait.webp",
    mobile: "/hero-2026/portrait-mobile.webp",
    alt: "",
    width: 2326,
    height: 1290,
  },
};

export const siteCopy = {
  calibrating: "CALIBRATING",
  heroArtwork: "The Anomaly figure",
  teamDisplay: "Team photograph resolution",
  archiveTexture: "Archive frame texture",
  archiveDisplay: "Archive photograph treatment",
  portraitDisplay: "Speaker portrait treatment",
  cursorTrail: "Cursor dust trail",
  menuDust: "Menu dust",
  staticReady: "Static artwork ready",
  skip: "SKIP",
  theme: "THEME:",
  exploreSpeakers: "Explore speakers",
  navigation: {
    label: "Main navigation",
    about: "About",
    speakers: "Speakers",
    tickets: "Tickets",
    theme: "Theme",
    journey: "Journey",
    team: "Team",
    store: "Store",
    menu: "Menu",
    skip: "Skip to content",
  },
  baseline: "02 - BASELINE",
  baselineName: "BASELINE",
  baselineAnomaly: "Inspect the displaced cross",
  anomalyFound: "ANOMALY FOUND",
  foundCount: "FOUND 1/1",
  archive: "03 — ARCHIVE",
  subjects: "04 — SUBJECTS",
  specimens: "06 — SPECIMENS",
  specimensName: "SPECIMENS",
  merch: "Merch",
  merchLive: "Merch live",
  reserve: "Reserve your seat",
  bookingSoon: "Booking details will be announced here",
  soldOut: "Sold out",
  notify: "Notify",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  restored: "RESTORED",
  kochi: "Kochi",
  backToTop: "Back to top",
  licence: "This independent TEDx event is operated under license from TED.",
  anomalyDetected: "ANOMALY DETECTED",
  returnHome: "Return home",
  time: "Time",
  observers: "05 — OBSERVERS",
  observersName: "OBSERVERS",
  resolve: "RESOLVE",
  subjectsName: "SUBJECTS",
  subjectPrefix: "SUBJ-",
  redacted: "Redacted",
  lineupStatus: "LINEUP LOCKED. ANNOUNCING SOON.",
  nextSubject: "Next subject",
  photoPending: "PHOTO PENDING",
  view: "VIEW",
  close: "Close",
  gap: "-",
  archiveName: "ARCHIVE",
  aboutFacts: ["INDEPENDENT TEDx EVENT", "COCHIN UNIVERSITY OF SCIENCE AND TECHNOLOGY", "KOCHI, INDIA"],
  subject: "SUBJECT 00",
  about: "About TEDxCUSAT",
  button: "Tickets",
  date: "Date",
  venue: "Venue",
};

export const navigationSections = [
  ["about", siteCopy.navigation.about],
  ["speakers", siteCopy.navigation.speakers],
  ["journey", siteCopy.navigation.journey],
  ["team", siteCopy.navigation.team],
  ["store", siteCopy.navigation.store],
  ["tickets", siteCopy.navigation.tickets],
] as const;

export const labCopy = {
  typeTitle: "Type lab",
  tokensTitle: "Tokens",
  display: "Display",
  body: "Body",
  mono: "Mono",
  widthTest: "Width axis",
  widthUnavailable: "No width axis",
  palette: "Colour",
  typeScale: "Type scale",
  spacing: "Spacing",
  shaderOnly: "Shader only",
  families: {
    anybody: "Anybody",
    bricolage: "Bricolage Grotesque",
    unbounded: "Unbounded",
    syne: "Syne",
    instrument: "Instrument Sans",
    geist: "Geist",
    host: "Host Grotesk",
    geistMono: "Geist Mono",
    jetbrains: "JetBrains Mono",
  },
};

export const globalCopy = {
  title: "Global lab",
  controls: "Controls",
  media: "Media target",
  resolve: "Resolve",
  frame: "Frame",
  x: "X",
  y: "Y",
  velocity: "Scroll velocity",
  pixelsPerSecond: "px/s",
  navigation: "Lab navigation",
  scrollToMotion: "Scroll to motion",
  replay: "Replay",
  decrypt: "Decrypt",
  decrypted: "REGISTER LOCKED",
  slice: "Slice reveal",
  scrub: "Word scrub",
  scrubSample: "Scroll through the specimen. Each word resolves in sequence while the line breaks stay in place.",
  drift: "Baseline drift",
  sections: {
    baseline: { index: "02", name: "Baseline" },
    motion: { index: "03", name: "Motion" },
    drift: { index: "04", name: "Register" },
  },
};
