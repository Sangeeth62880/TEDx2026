# TEDxCUSAT ANOMALY build plan

## Phase 0 · Discovery and foundation

- Audit the prototype and map the live reference site with Playwright.
- Set up the Next.js App Router, TypeScript, GSAP, Lenis, Three.js, and Playwright. Add a typed content module with TODOs until the organizers supply approved material.
- Verify the production build and the screenshot command at 1440, 1920, and 390 pixels. Leave design decisions for the lab phase.

## Phase 1 · Design lab

- Explore typography, buttons, navigation, speaker and gallery treatments, and the desktop cursor in unlinked routes under `/app/lab/`.
- Compare three variants per element against the local design lab rubric. Capture default, hover, focus, and mobile states. Refine the selected version, promote it to `/src/components`, and record the decision and alternatives in [DESIGN.md](DESIGN.md).

## Phase 2 · Hero and loader

- Integrate the approved hero art and test a restrained shader treatment using the prototype audit.
- Implement the TEDx logo-to-dust-to-figure sequence with real progress, a keyboard-accessible skip control, session skip, and reduced-motion and no-WebGL fallbacks. Verify handoff alignment and mobile particle budgets.

## Phase 3 · Site sections and navigation

- Implement Hero, About, Speakers, Journey with gallery, Team, Store/Merch, and Book Now. Populate them from the typed content module.
- Connect approved booking, store, contact, and social destinations. Use one Lenis instance with GSAP ScrollTrigger and provide reduced-motion behavior for each animated element.

## Phase 4 · Release checks

- Verify keyboard navigation, visible focus, contrast AA, touch interactions, reduced motion, and WebGL fallback. Check assets and links against the organizers' approved material.
- Measure Lighthouse mobile performance of at least 85, hero interactivity within 3 seconds on 4G after the loader, and smooth rendering on a mid-range phone. Check that WebGL loads lazily and use AVIF or WebP for production imagery where suitable.

## Review loop

After every visual change, capture and critique 1440, 1920, and 390 pixel screenshots. Use `npm run shots` for the homepage and capture the relevant interaction or lab states separately. For the loader, capture representative frames at 0, 1, 2, 3, and 4 seconds and record a performance trace. At each phase close, verify the deliverables, log any design decisions, and commit the phase with a clear message.

## Local commands

```sh
npm ci
npx playwright install chromium
npm run dev
npm run build
npm run shots
```

The screenshot command starts its own dev server on port 3100 and writes full-page PNGs under `test-results/shots/`.
