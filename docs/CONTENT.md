# Launch content

TEDxCUSAT and the ANOMALY theme are supplied in the brief. Everything below awaits organizer confirmation. The public homepage can already render the theme in server HTML. Add approved values to [content.ts](../src/content/content.ts).

| Area | Inputs needed | Behavior while pending |
| --- | --- | --- |
| Event and ticketing | Canonical date, local time, IANA time zone, venue, booking state, approved status or action label, ticket URL. | Omit unconfirmed details, ticket links, and event structured data. |
| Identity and hero | Approved SVG lockup, original subject with image rights, transparent portrait or mask, focal point/crop for both layouts, optional registered depth map, and alt-text guidance. | Use the HTML title. Keep prototype likenesses and particle targets in the audit. |
| About | One or two approved sentences, one archival photograph showing the room and stage, alt text, caption, and credit where required. | Leave the section unpublished. |
| Speakers | Release status, approved announcement line if any, names, roles, approved portraits, optional talk titles and bios. | Use an approved status line when available. Keep the collection empty until announcements. |
| Journey and gallery | Verified edition years and themes, stable IDs, approved poster or photos, captions, credits, and optional talk/album links. | Publish only verified editions. Associate each photo with its edition ID. |
| Team | Approved names and roles in credit order, optional groups and a consistent portrait set. | Keep directory data empty. |
| Store | Existing store destination or approved products with photography, prices/currency, and purchase links. | Keep merch independent of ticketing. |
| Footer | Approved identity and license wording, contact details, social accounts, venue map URL. | Omit unconfirmed items. |

The October 2026 date, demo speaker profiles, and old edition’s contact or commerce links are audit evidence. Confirm all current event details with the organizers before publication.

### Hero file registration

When assets are approved, set `event.lockup` to the mark, `event.hero.portrait` to the static portrait, and `event.hero.particleCutout` to an alpha cutout registered to the same source canvas. Include transparent padding so the head and shoulders occupy the same pixels in both files. Prefer same-origin URLs so the particle renderer can read the image pixels. A portrait by itself enables the static hero.
