export type ImageAsset = {
  src: string;
  alt: string;
};

type Link = {
  label: string;
  url: string;
};

type Booking =
  | { state: "unconfirmed" }
  | { state: "closed"; status: string }
  | { state: "open"; action: Link };

export type Figure = {
  image: ImageAsset;
  caption?: string;
  credit?: string;
};

export type Speaker = {
  id: string;
  name: string;
  role: string;
  portrait?: ImageAsset;
  talkTitle?: string;
  bio?: string;
};

type Edition = {
  id: string;
  year: number;
  theme: string;
  description?: string;
  archiveLink?: Link;
};

type TeamMember = {
  name: string;
  role: string;
  group?: string;
  portrait?: ImageAsset;
};

type Product = {
  name: string;
  photo: ImageAsset;
  priceLabel?: string;
  purchase?: Link;
};

export type SiteContent = {
  event: {
    title: string;
    theme: string;
    schedule: { startsAt: string; timeZone: string } | null;
    venue: string | null;
    about: string | null;
    aboutFigure: Figure | null;
    lockup: ImageAsset | null;
    hero: { portrait: ImageAsset; depthMap?: string; particleCutout?: string } | null;
    booking: Booking;
    footerCopy: string | null;
  };
  lineupStatus: string | null;
  speakers: Speaker[];
  journey: Edition[];
  gallery: (Figure & { editionId: string })[];
  team: TeamMember[];
  merch: { items: Product[] };
  links: { store: Link | null; map: Link | null; contacts: Link[]; social: Link[] };
};

export const content: SiteContent = {
  event: {
    title: "TEDxCUSAT",
    theme: "ANOMALY",
    schedule: null,
    venue: null,
    about: "TEDxCUSAT is an independently organized TEDx event at Cochin University of Science and Technology. With ANOMALY, we’re exploring what becomes visible when familiar patterns break.",
    aboutFigure: null,
    lockup: { src: "/hero-2026/tedxcusat-lockup.png", alt: "TEDxCUSAT" },
    hero: {
      portrait: { src: "/hero-2026/portrait.webp", alt: "Red-lit portrait of Ravi Klaassens" },
      particleCutout: "/hero-2026/portrait.webp",
    },
    booking: { state: "unconfirmed" },
    footerCopy: null,
  },
  lineupStatus: "The speaker lineup is yet to be announced.",
  speakers: [],
  journey: [],
  gallery: [],
  team: [],
  merch: { items: [] },
  links: { store: null, map: null, contacts: [], social: [] },
};

export const openingCopy = { skip: "Skip opening" };
