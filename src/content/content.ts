type Image = {
  src: string;
  alt: string;
};

type Event = {
  title: string;
  theme: string;
  date: string;
  venue: string;
  about: string;
};

type Speaker = {
  name: string;
  role: string;
  bio: string;
  talkTitle: string;
  portrait: Image;
};

type JourneyEntry = {
  title: string;
  date: string;
  description: string;
};

type GalleryItem = {
  image: Image;
  caption: string;
};

type TeamMember = {
  name: string;
  role: string;
  portrait: Image;
};

type MerchItem = {
  name: string;
  description: string;
  image: Image;
  url: string;
};

type Link = {
  label: string;
  url: string;
};

type SiteContent = {
  event: Event;
  speakers: Speaker[];
  journey: JourneyEntry[];
  gallery: GalleryItem[];
  team: TeamMember[];
  merch: { title: string; items: MerchItem[] };
  links: {
    booking: Link;
    store: Link;
    contact: Link;
    social: Link[];
  };
};

export const content: SiteContent = {
  event: {
    title: "TODO: Add the approved event title.",
    theme: "TODO: Add the approved theme wording.",
    date: "TODO: Confirm the event date and time.",
    venue: "TODO: Confirm the venue.",
    about: "TODO: Add the approved event description.",
  },
  speakers: [],
  journey: [],
  gallery: [],
  team: [],
  merch: {
    title: "TODO: Add the approved merch title.",
    items: [],
  },
  links: {
    booking: {
      label: "TODO: Add the booking label.",
      url: "TODO: Confirm the booking URL.",
    },
    store: {
      label: "TODO: Add the store label.",
      url: "TODO: Confirm the store URL.",
    },
    contact: {
      label: "TODO: Add the contact label.",
      url: "TODO: Confirm the contact destination.",
    },
    social: [],
  },
};
