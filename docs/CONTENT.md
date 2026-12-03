# Launch content

The event name, ANOMALY theme, PNG lockup, and transparent hero portrait are approved. The homepage uses interim About copy and a speaker announcement message at the organizer’s request. The table tracks the remaining launch inputs. Add approved values to [content.ts](../src/content/content.ts).

| Area | Inputs needed | Behavior while pending |
| --- | --- | --- |
| Event and ticketing | Canonical date, local time, IANA time zone, venue, booking state, approved status or action label, ticket URL. | Show the booking announcement on the homepage and Tickets page. Omit unconfirmed dates, venues, and checkout links. |
| About | One or two approved sentences, one archival photograph showing the room and stage, alt text, caption, and credit where required. | Show the interim introduction. Add the photo seam when the archival image is available. |
| Speakers | Release status, approved announcement line if any, names, roles, approved portraits, optional talk titles and bios. | Show the interim announcement message. Keep the collection empty until announcements. |
| Journey and gallery | Approved posters or photos, captions, credits, and optional additional talk or album links. | The six verified editions are visible as text. Associate each supplied photo with its edition ID. |
| Team | Approved names and roles in credit order, optional groups and a consistent portrait set. | Show the Team credits announcement on the existing route. |
| Store | Existing store destination or approved products with photography, prices/currency, and purchase links. | Show the Store announcement. Keep merch independent of ticketing. |
| Footer | Approved license wording, any additional contact details, and the current venue map URL. | Display the organization’s published outreach mailbox, Instagram, and LinkedIn. |

The October 2026 date, demo speaker profiles, and old edition’s contact or commerce links are audit evidence. Confirm all current event details with the organizers before publication.

### Hero file registration

For future artwork swaps, set `event.lockup` to the mark, `event.hero.portrait` to the static portrait, and `event.hero.particleCutout` to an alpha cutout registered to the same source canvas. Include transparent padding so the head and shoulders occupy the same pixels in both files. Prefer same-origin URLs so the particle renderer can read the image pixels. A portrait by itself enables the static hero.
