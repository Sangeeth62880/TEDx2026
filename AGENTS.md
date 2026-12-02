# TEDxCUSAT ANOMALY

Work one phase at a time from [the build plan](docs/PLAN.md). Keep the site editorial and minimal. A precise grid and a single break in a photographic surface establish the identity. Limit attention-grabbing motion to one element per viewport. Use the team’s approved TEDx red, warm off-white, near-black, approved photography, and the approved TEDxCUSAT lockup.

The homepage runs from Hero through About, Speakers, and Journey to event details and booking. Preserve Team, Store, and ticket destinations from the [route audit](docs/sitemap-and-interactions.md). The previous edition supplies navigation evidence only. Exclude RGB splits, scan lines, flashing, scrambled text, countdowns, floating merch controls, decorative interface copy, and the prior edition’s imagery and gallery choreography.

Keep approved public content in src/content/content.ts. Track missing inputs in docs/CONTENT.md. Empty data must stay absent from public pages, metadata, and structured data. Keep navigation, reading order, published speakers and editions, and open booking usable in server-rendered HTML with JavaScript disabled.

Start with native scroll, the native cursor, HTML, and CSS. Introduce GSAP, Lenis, or a renderer only for a demonstrated need. Lazy-load GPU work and keep a static hero available. The opening may run once on an eligible first visit for roughly 1.5–2 seconds. Support immediate Skip, repeat visits, deep links, reduced motion, and renderer delays or failure. Never cover a hero the visitor has already seen.

Use unlinked development lab routes for experiments and keep fixtures out of production output. Compare alternatives on the actual page, capture matched screenshots at 1440, 1920, and 390 CSS pixels after visual changes, and check default, focus, keyboard, touch, and reduced-motion states. Score hierarchy, fit with ANOMALY, action clarity, responsive behavior, and cost from 1–5. Refine the strongest candidate, capture the change, promote the winner into src/components, and record evidence in docs/DESIGN.md before committing the phase.

Follow the latest [art direction](docs/ANOMALY-BRIEF.md) for timing, input behavior, and review criteria when using the local motion, particle-loader, and design-lab skills. Check contrast AA, visible focus, mobile performance, and graceful fallbacks before release.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
