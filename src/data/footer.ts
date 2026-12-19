import { content, TODO } from "@/content/content";

const social = (label: string) => content.contact.socials.find(link => link.label === label)?.url ?? TODO;

/** Every tunable of the shared footer. */
export const siteFooter = {
  copy: {
    address: "Cochin University of Science and Technology, Kochi, Kerala",
    copyright: "© 2027 TEDxCUSAT",
    navigation: "Footer",
  },
  /** Site links, with the header's targets. Tickets has its own button. */
  links: ["about", "journey", "speakers", "team", "merch", "ambassador"],
  /** A social link shows once it has a URL. */
  socials: [
    { label: "Instagram", url: social("Instagram") },
    { label: "LinkedIn", url: social("LinkedIn") },
    // TODO: no YouTube URL exists in the codebase or on the previous site.
    { label: "YouTube", url: TODO as string },
  ],
  backToTopS: 1.6,
  /** Scrubbed with the scroll. Positions are the footer top's distance from the top of the viewport, in viewport heights. */
  enter: {
    from: .85, to: .5, shiftPx: 12,
    /** Timeline units: the hairline, then the columns at the 0.08 stagger. */
    hairline: .6, column: .4, stagger: .08,
  },
  /** Runs from the wordmark's first visible pixel to the end of the page. */
  wordmark: { letter: .6, stagger: .04, recede: { opacity: .6, shiftPx: -24 } },
} as const;
