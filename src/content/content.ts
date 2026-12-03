export type ImageAsset = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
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

export type Edition = {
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
    lockup: {
      src: "/hero-2026/tedxcusat-lockup.png",
      alt: "TEDxCUSAT",
      width: 660,
      height: 160,
    },
    hero: {
      portrait: {
        src: "/hero-2026/portrait.webp",
        alt: "Red-lit portrait of Ravi Klaassens",
        width: 2326,
        height: 1290,
      },
      particleCutout: "/hero-2026/portrait.webp",
    },
    booking: { state: "unconfirmed" },
    footerCopy: null,
  },
  lineupStatus: "The speaker lineup is yet to be announced.",
  speakers: [],
  journey: [
    {
      id: "2019", year: 2019, theme: "Un-Quintessential",
      description: "The first TEDxCUSAT explored the expectations around perfection.",
    },
    {
      id: "2021", year: 2021, theme: "Pause. Reset. Restart.",
      description: "The second edition took place during the pandemic.",
    },
    {
      id: "2022", year: 2022, theme: "Transcendence: Beyond All Bounds",
      description: "The third edition brought together speakers who had taken unconventional paths.",
      archiveLink: { label: "Explore the 2022 edition", url: "https://2022.tedxcusat.in/" },
    },
    {
      id: "2023", year: 2023, theme: "Divergence: Reframing Radicals",
      description: "The fourth edition explored people and ideas that challenge stereotypes.",
      archiveLink: { label: "Explore the 2023 edition", url: "https://2023.tedxcusat.in/" },
    },
    {
      id: "2024", year: 2024, theme: "Kaleidoscope: Alchemy of Voices",
      description: "The fifth edition was held at Infopark on 28 September 2024.",
      archiveLink: { label: "See the Infopark recap", url: "https://infopark.in/news/infopark-20-tedx-is-here" },
    },
    {
      id: "genesis-2026", year: 2026, theme: "Genesis: From Concept to Impact",
      description: "The sixth edition met at Athulya Hall, Infopark, Kochi, on 31 January 2026.",
      archiveLink: { label: "Explore the Genesis edition", url: "https://tedx-cusat-2025.vercel.app/" },
    },
  ],
  gallery: [],
  team: [],
  merch: { items: [] },
  links: {
    store: null,
    map: null,
    contacts: [{ label: "outreach@tedxcusat.in", url: "mailto:outreach@tedxcusat.in" }],
    social: [
      { label: "Instagram", url: "https://www.instagram.com/tedxcusat/" },
      { label: "LinkedIn", url: "https://in.linkedin.com/company/tedxcusat2025" },
    ],
  },
};

export const openingCopy = { skip: "Skip opening" };

export const archiveCopy = { previous: "Previous photo", next: "Next photo" };

export const siteCopy = {
  navigation: "Main navigation",
  skipContent: "Skip to content",
  about: "About",
  aboutTitle: "About TEDxCUSAT",
  speakers: "Speakers",
  journey: "Journey",
  journeyTitle: "Our Journey",
  team: "Team",
  store: "Store",
  tickets: "Tickets",
  contact: "Contact",
  contactLinks: "Contact and social links",
  teamPending: "Team credits will be published here.",
  storePending: "Merchandise details will be announced here.",
  bookingPending: "Booking details will be announced here.",
};
