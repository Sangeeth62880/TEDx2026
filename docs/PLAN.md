# ANOMALY build plan

The [organizer’s brief](ANOMALY-BRIEF.md) contains the full visitor journey, candidate comparisons, and prompts. Execute one numbered phase per handoff. Public pages consume approved content from the [typed model](../src/content/content.ts). Track outstanding material in [CONTENT.md](CONTENT.md).

| Phase | Deliverable | Evidence for closing the phase |
| --- | --- | --- |
| 0 · Audit and content | Inspect the original demo, record its crop and baseline, map legacy routes, and separate approved content from fixtures. | [Prototype audit](hero-audit.md), desktop and mobile captures, [route audit](sitemap-and-interactions.md), and launch inputs. |
| 1 · Design lab and static page | Compare the three type systems, ticket links, About treatments, speaker layouts, and archive layouts in the brief. Use neutral shapes or isolated development fixtures for missing material. Promote the winning static composition. | Matched desktop and mobile default, focus, and touch captures, contact sheet, scored alternatives, one refinement, and decision log. |
| 2 · Hero and opening | Start from the approved static portrait. Share its crop and anchor with the mark-to-figure particle sequence. | Capture the mark, mid-flight, final particles, and first hero frame. Compare against the static baseline and exercise skip, repeat, hash, reduced-motion, slow, and failed-renderer paths. |
| 3 · About | Pair approved introductory copy with one stage-and-audience image and the selected seam treatment. | Before, during, and after frames. Verify reading order, accessible figure, and final still under reduced motion. |
| 4 · Speakers | Render announced names and roles in HTML. Enhance with selection, a stable portrait area, and inline details on mobile. | Check zero, one, multiple, partial, and slow-loading entries, rapid selection, keyboard focus, touch, and reduced motion. |
| 5 · Journey | Build a chronological year/theme index with edition media, captions, and optional archive links. | Compare two selections at the same viewport. Check deep links, rapid selection, missing artwork, multi-image controls, and mobile scroll position. |
| 6 · Team, Store, booking | Preserve applicable URLs and wire verified content and real destinations. Show ticket actions only for confirmed open booking. | Verify current dates, time zone, venue, targets, and contacts. Exercise empty states and JavaScript-off navigation and booking. |
| 7 · Release | Inspect the whole journey, resolve the largest visual and interaction issues, and document launch blockers. | Matched before/after, 320 px overflow check, 390/1440/1920 captures, keyboard and motion checks, Chromium/Firefox/WebKit, physical iOS test status, and mobile timings with and without the opening. Verify production output excludes fixtures. [Release QA](qa/release.md) |

At each visual phase, follow the comparison and review loop in [AGENTS.md](../AGENTS.md) and record the outcome in [DESIGN.md](DESIGN.md). Keep the mobile Lighthouse target of 85, the sub-three-second post-loader interaction target on 4G, and the mid-range-phone 60 fps target. Record measurement conditions. Field goals at the 75th percentile are LCP ≤ 2.5 s, INP ≤ 200 ms, and CLS ≤ 0.10.

## Local commands

Use `npm ci` and `npx playwright install chromium` for setup. Run `npm run dev` for development, `npm run build` for production verification, and `npm run shots` for homepage captures. The latter starts its own server on port 3100 and writes to `test-results/shots/`.
