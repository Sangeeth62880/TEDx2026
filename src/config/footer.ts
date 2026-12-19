import { content } from "@/content/content";

const social = (label: string) => content.contact.socials.find(link => link.label === label)?.url ?? "";

/** Everything the shared footer says, and every tunable. Text in CAPITALS and "X" digits are placeholders. */
export const siteFooter = {
  event: { dateLabel: "Sunday, January 10, 2027", timeLabel: "" },
  /** Open in Maps shows once it has a URL; until the map has one, a placeholder holds its place. `mapEmbedUrl` is the src of Google Maps' "Embed a map" code. */
  venue: { name: "VENUE NAME", address: "FULL ADDRESS", note: "Free parking available", mapsUrl: "", mapEmbedUrl: "" },
  contacts: [
    { name: "ORGANIZER NAME", role: "Organizer · TEDxCUSAT'27", phone: "+91 XXXXX XXXXX" },
    { name: "ORGANIZER NAME", role: "Organizer · TEDxCUSAT'27", phone: "+91 XXXXX XXXXX" },
  ],
  email: content.contact.email,
  /** A social link shows once it has a URL. */
  socials: {
    instagram: social("Instagram"),
    linkedin: social("LinkedIn"),
    x: social("X (Twitter)"),
    facebook: social("Facebook"),
    youtube: "",
  },
  copy: {
    contactHeading: "Got a question?",
    venueHeading: "See you there.",
    write: "Write to us",
    maps: "Open in Maps",
    map: "Venue map",
    mapSoon: "Map available soon",
    newTab: "opens in a new tab",
    socials: { instagram: "Instagram", linkedin: "LinkedIn", x: "X", facebook: "Facebook", youtube: "YouTube" },
    copyright: "© 2027 TEDxCUSAT",
    navigation: "Footer",
  },
  /** Site links, with the header's targets. Tickets has its own button. */
  links: ["about", "journey", "speakers", "team", "merch", "ambassador"],
  backToTopS: 1.6,
  /** Scrubbed with the scroll. Positions are the footer top's distance from the top of the viewport, in viewport heights. */
  enter: {
    from: .85, to: .5, shiftPx: 12,
    /** Timeline units: the hairline, then contact, venue, map and the bottom row at the 0.08 stagger. */
    hairline: .6, column: .4, stagger: .08,
  },
  /** Runs from the wordmark's first visible pixel to the end of the page. */
  wordmark: { letter: .6, stagger: .04 },
} as const;
