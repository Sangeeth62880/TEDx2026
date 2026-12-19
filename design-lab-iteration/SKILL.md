
---
name: design-lab-iteration
description: Explore, score and select UI elements (fonts, buttons, cards, galleries, cursors, transitions) for the TEDxCUSAT Anomaly site through generate -> screenshot -> critique -> iterate loops.
---

# Procedure
1. Define the element and its role (e.g. "primary CTA", "speaker card", "gallery tile").
2. Research: pull 5-8 real references (Awwards / Godly / Siteinspire / Typewolf / Fontshare / Google Fonts, plus the sites in /docs/references.md). Write what you learned in /docs/lab/<element>.md in your own words. Never copy code or assets.
3. Build 3 distinct variants on /app/lab/<element> using real placeholder content, in the real dark theme, at desktop and mobile.
4. Screenshot each variant with Playwright (default state + hover + focus + mobile). Save to /docs/lab/shots/.
5. Score each 1-5 against the rubric. Write the table to /docs/lab/<element>.md.
   - Fits ANOMALY (feels slightly wrong / uncanny on purpose)
   - Minimal (nothing decorative without a job)
   - Legibility and hierarchy
   - Motion restraint and quality
   - Distinctiveness (would not look like a template or a UI kit)
   - Performance cost
6. Pick a winner or hybrid. Do one refinement pass on the winner using the critique. Show before/after screenshots.
7. Promote to /src/components, delete losing variants, log the decision (what, why, rejected options) in /docs/DESIGN.md.
8. Stop and ask the human only if two variants tie on score and differ in taste.