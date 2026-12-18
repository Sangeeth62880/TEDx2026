# Loader recovery in Chrome

Chrome reproduced the missing animation on the hold URL with Reduce Motion off and a working WebGL renderer. An extension had inserted a script and stylesheet into the document head before React attached. React reported a hydration mismatch and regenerated the root. The regenerated root discarded `data-loading`, the same attribute that the home stage used to decide whether this was a document entry. The result was the live hero with no loader, even on a real reload.

The failure path was the blocking script in `app/layout.tsx:21`, followed by the DOM-dependent intro decision in `src/components/HeroCanvas.tsx:34–43` at `3dae8a1`.

## Verification

- [x] A full document start is recorded in User Timing by the existing blocking script. React's DOM replacement does not erase that timing entry.
- [x] The original Chrome profile, including its extension, displayed the held lockup, the counter at 100 and the active particle branch after reload. The full loader is available with `?loader=full`.
- [x] The home stage restores the pre-paint visibility guard before its first paint after hydration recovery. The page remains hidden while the logo is held.
- [x] The fix is scoped to entry eligibility. The existing timeline, reduced-motion branch and hero rendering are unchanged.

The simulated hydration-recovery test passed against the production build. The full `npm run verify` run reported 64 passed and 56 skipped.
