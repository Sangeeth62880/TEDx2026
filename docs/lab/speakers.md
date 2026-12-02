# Phase 4 · Speakers

The desktop lineup keeps names and roles in a ruled index beside one selected portrait and its details. On phones, the selected details follow their name in reading order. The lab used neutral shapes and sample words to exercise long names, missing portraits and missing talk titles.

| Treatment | Hierarchy | ANOMALY fit | Action clarity | Responsive | Cost |
| --- | ---: | ---: | ---: | ---: | ---: |
| First interactive pass with spread desktop rows | 3 | 4 | 4 | 4 | 5 |
| Refined compact index, with a strip after explicit selection | 5 | 5 | 5 | 5 | 5 |
| Refined static fallback | 5 | 4 | 5 | 5 | 5 |

The first grid distributed the portrait height across the name rows. The revised grid reserves its extra height below those rows. The active underline stays on the name, and the role remains quiet. With a partial entry, desktop keeps the portrait area reserved while the available bio starts at the top. Mobile skips the empty frame.

[Contact sheet](speakers/contact-sheet.jpg) · [Before refinement](speakers/1440-before-refinement.jpg) · [Keyboard focus](speakers/1440-focus.jpg) · [Selected portrait](speakers/1440-selected.jpg) · [Settled portrait](speakers/1440-settled.jpg) · [Mobile selection](speakers/390-selected.jpg)

Playwright exercised 390, 1440, and 1920 px in the optimized build. It checked zero, one, and multiple entries, keyboard focus retention, tap selection without moving the selected row, browser Back, direct fragments, rapid changes, and missing content. A delayed portrait decoded into the same reserved rectangle. Reduced motion showed the intact portrait immediately. With JavaScript disabled, every name, role, and available detail stayed readable.

The public homepage includes the requested interim introduction and lineup status. The sample lineup was confined to the lab. Published names, roles, and portraits go in [the content file](../../src/content/content.ts) when approved.
