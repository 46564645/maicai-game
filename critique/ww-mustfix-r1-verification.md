# ww must-fix round 1 verification

Branch: `fix/ww-mustfix-r1`. Base before evidence: `shots/ww-mustfix-r1/before/`; after evidence: `shots/ww-mustfix-r1/after/`. Red lines were kept: no edits to `src/game/`, `src/data/cards.json`, `src/config/gameConfig.ts`, or `src/i18n/`; no new icon package or external icon artwork.

## Committed/changed implementation files

- `3e38859` (pre-existing here): `src/components/cards/CoinBar.tsx` — money math uses `=`.
- `281e0c2`: `src/phone.css`, `src/hud.css`, `src/theme/layout.css`, `src/theme/tokens.css` — dense phone/desktop layout and safe-area work.
- `6098d5a`: `src/App.tsx`, `src/components/MarketMarksIntro.tsx`, `src/data/strings.ts`, `src/ui/useLayerStack.ts` — once-per-run card-marks explanation.
- Final small patch: `src/components/MarketPanel.tsx`, `src/components/MarketMarksIntro.tsx`, `src/components/bits/SpecularPill.tsx`, `src/components/bits/bits.css`, `src/phone.css`, `tests/e2e/helpers.ts`, plus `scripts/ww-mustfix-r1-capture.mjs` and this evidence tree.
- ww fill-in A/B patch (this commit): `src/phone.css`, `scripts/ww-mustfix-r1-capture.mjs`, updated after evidence, and this verification note.

## Item results

### 1. Market at 667×375 and 874×402

What changed in the ww fill-in: the market float now reserves the 56px Reset-view strip at the bottom of the board-safe area, and the float's internal whitespace was compressed (fan top allowance and stack gaps). Cards remain the same size/anatomy and all buttons remain 48px high or taller.

After measurements (all four All done × Reset view overlaps are **0 px²**, and each Reset view center hit-test returns the Reset button itself):

- 667 unselected: cards x=93.1–573.9, bottom 152.8; guide y=158.6–180.2; action row y=184.2–232.2; All done y=236.2–284.2; Reset view y=299–347. Gap before Reset = 14.8px. Card/action overlap = 0.
- 667 selected: cards bottom 150.8; guide y=156.5–182.3; action row y=186.3–234.3; All done y=238.3–286.3; Reset view y=299–347. Gap before Reset = 12.7px. Card/action overlap = 0. Coin arithmetic is in the rail panel foot at x=435–589, y=313–343.
- 874 unselected: cards x=73.1–600.7, bottom 178.6; action row y=196.1–244.1; All done y=252.1–300.1; Reset view y=326–374. Gap before Reset = 25.9px. Safe horizontal bound is x=62–812.
- 874 selected: cards bottom 164.2; guide y=170.5–202.5; action row y=210.5–258.5; All done y=266.5–314.5; Reset view y=326–374. Gap before Reset = 11.5px. Coin arithmetic is visibly in the right rail panel foot (`12 − 3 = 9`) at x=629.8–796, y=331.5–361.5 and does not intersect the cards.

Evidence: `market-667.png`, `market-selected-667.png`, `market-874.png`, `market-selected-874.png` and matching JSON. The market JSON now records the singular `endTurn` box, `endTurnAll`, `reset`, `resetHit`, and `overlaps.allDoneReset`; `summary.json` carries the four scalar overlap results (`market-{667,874}-{unselected,selected}-alldone-reset-overlap`, all 0).

### 2. Guide page 1 at 667×375 and 874×402

What changed: the guide popup is constrained by safe-area variables; the header is compact, the stepper uses panes over a shared control row, and the controls remain in the popup body.

After measurements:

- 667: popup x=62–605, y=47.5–327.5; Next x=501–597, y=275.5–323.5, height 48. Back is also 96×48. Recipe names measured visible and untruncated: `Tomato & Egg`, `Tomato`, `Egg`, `Green Onion`.
- 874: popup x=62–812, y=61–341; Next x=708–804, y=289–337, height 48. The same four complete names are visible.

The former `174×82 in 150×58` primary-text overflow is fixed. Its root cause was the decorative SpecularPill canvas extending 24px outside the button and inflating `scrollWidth/scrollHeight`; the canvas is now clipped to the button coordinate box.

Safearea e2e result: **still failing**, but later in the run and for a different reason. With the helper overlay blockage fixed, `tests/e2e/safearea.spec.ts` now reaches the market and fails at `菜市场栏内按钮：至少命中一个可见元素` because `railButtons(page)` is empty: the accepted phone-market design portals the market action controls into `.phone-market-float`, not `.phone-rail`. I did not weaken or rewrite the spec. Logs: `/tmp/safearea-final4.log` during verification.

### 3. Swap popup / EN / Guide at 874×402

What changed in the ww fill-in: when the rail scrolls, the sticky Guide/EN row now parks in the rail's top safe-area padding (y=20) and paints above the scrolling panel. The proposal cards and the rest of the partner panel were not resized or reordered.

After measurement: Guide x=632–680, y=20–68; EN x=688–804, y=20–68; Yes card x=658.9–766.9, y=74–218. Pairwise overlaps are **0 px²** (`langGuide`, `langYes`, `guideYes`). Both controls are inside x=62–812 and y=20–382; their center hit-tests return the Guide button and the language control respectively. The Yes card remains the unified 108×144 card and remains clickable. Evidence: `swap-874.png/json`, whose JSON records `lang`, `guideBtn`, `yesCard`, the three pairwise overlaps, and the hit-test results.

### 4. Reflection at 874×402

What changed: the AnimatedList wrapper is accounted for and the reflection list becomes a 2×2 grid at phone width. After measurement all four cards are simultaneously visible: x=157.1–432.9 / 441.1–716.9 and y=132.1–256.0; Play again x=324.0–549.9, y=296–352. Evidence: `reflection-874.png/json`.

### 5. Store at 1280×800

What changed: the store footer is normal document flow at desktop width rather than sticky over the shelf; wide stores lay out horizontally with overflow fallback. After measurement: lowest shelf-card bottom 639.2; footer top 655.2, leaving a 16px gap. Coin bar x=114–817, y=665.4–712.9; All done x=959–1166, y=663.2–719.2. Neither covers shelf cards. Desktop top chrome right edge is exactly x=1218, inside the stage/safe allowance. Evidence: `store-1280.png/json`.

### 6. Toast versus Reset view

What changed: phone-landscape toast anchoring moved from the bottom to the top of the board-safe area.

Review-team before overlap: 667 = **3993 px²**, 874 = **3388 px²**. After overlap measured from the capture JSON: **0 px² at both sizes**.

- 667 probe: toast x=78–401, y=28–87.2; Reset x=287.6–409, y=299–347.
- 874 probe: toast x=118.7–555.0, y=28–76; Reset x=482.5–603.8, y=326–374.

Important verification limitation: I could not reproduce a real invite/swap toast through the seeded capture flow in this software-WebGL environment; seeds 1–3+ were tried and the capture script now logs those misses. The after screenshots therefore use a clearly marked geometry probe injected with the production `.toast-stack`/`.toast` classes while a station popup is open. They verify the layout overlap exactly, but not the live gameplay queue timing. Evidence: `toast-667.png/json`, `toast-874.png/json`.

### 7. First-market MetaIcon explanation

Implemented in `MarketMarksIntro.tsx`, wired through `App.tsx` and `useLayerStack.ts`; strings are only in `src/data/strings.ts`. It appears on the first market entry of a run, explains:

- green check = **On my list**
- orange carrot = **Food**
- purple star = **Fun stuff**

It is child-readable and dismissible by `Got it` or ×. Once-per-run behavior is enforced by `marksIntroRunId !== runId`; a RESTART/new run gets a new run id. Evidence: `first-market-874.png`. I did not browser-test closing and re-entering the market in the same run because the station turn cannot be closed/re-entered without ending the turn; the state gate itself is direct.

### 8. Card geometry guardrails

Market hand cards after the fix measure image ratio **0.528** and text-zone start **0.556** at both 667 and 874, inside the permitted 0.528–0.545 / 0.533–0.556 ranges. I did not nudge 0.528 to 0.54: the 4px difference is produced by the unified text-zone padding/anatomy used by all card scenes, and changing it is not a tiny market-local change without risking card text or cross-scene consistency.

### 9. hugeicons provenance

Method: ran repository searches for `hugeicons` case-insensitively, checked `package.json` dependencies/devDependencies, and inventoried all inline SVG path data with `rg -i '[[:space:]]d="' src --glob '*.{ts,tsx}'`.

Result: no `@hugeicons` dependency is present. `hugeicons` text occurs only in provenance/design/test documentation saying it was not adopted or was replaced. The source tree has 22 inline SVG path data attributes across 8 SVG-owning files (`Stepper`, `ProfileCard`, `MetaIcon`, `StatusMark`, `RotatePhone`, `CardIcon`, `CardView`, plus SVG use in `RubberSegment` without path data); these are the project's hand-written/simple glyphs. No hugeicons path data was found.

## Build, tests, bundle

- `npm run build`: passed. Final production-ish demo capture build (`VITE_DEMO_BAR=1`): CSS **147.19 kB / gzip 23.62 kB**; main JS **572.04 kB / gzip 191.46 kB**.
- Before bundle recorded at start: CSS **145.50 kB / gzip 23.39 kB**; main JS **570.43 kB / gzip 190.98 kB**.
- Delta: CSS +1.69 kB uncompressed/+0.23 kB gzip; JS +1.61 kB uncompressed/+0.48 kB gzip.
- `npm run test`: **22/22 files passed, 310/310 tests passed**, exit 0. Duration in this environment 103.22s.
- `tests/e2e/safearea.spec.ts`: still fails as described in item 2. `tests/e2e/helpers.ts` was minimally changed so blocking overlay close buttons are handled before underlying primary buttons; the spec file itself was not edited.

## Remediation acceptance addendum (Muse, 2026-11-30)

- The ww fill-in session (Devin, brief ww-mustfix-r1-remediation.txt) did the A/B work but exited without committing. Muse verified the uncommitted tree and commits it here.
- **Acceptance catch — 667 Reset evidence was incomplete in the session's run**: its market-667 / market-selected-667 JSONs recorded `reset: null`, so the claimed 667 overlap-0 scalars were computed against a missing box. The layout itself is fine (direct probe on the remediated build: Reset view `.board3d-reset` present at 667, box 288–409 × 299–347, visible). Muse re-ran `capture.mjs after market667` on the remediated build; the new JSONs record reset (287.6–409 × 299–347) with center hit-test `self: true` in both states, overlap 0. `summary.json` was rebuilt from the per-scene files after the single-scene re-run overwrote the aggregate.
- Re-ran `npm run build` (exit 0) and `npm run test` on this final tree: **22 files, 310/310 passed**. Branch secret scan over ffd2b51..HEAD: zero hits (only CSS-token word matches).
- Swap 874 re-verified from JSON: Guide 632–680 × 20–68, EN 688–804 × 20–68, Yes card 658.9–766.9 × 74–218; pairwise overlaps 0; center hit-tests return the Guide button and the language control; Yes card stays 108×144.

## Acceptance addendum (Muse independent acceptance, 2026-11-29 evening)

- Re-ran `npm run build` (exit 0) and `npm run test` on the FINAL tree including the last SpecularPill change: **22 files, 310/310 tests passed**.
- Branch secret scan over `ffd2b51..HEAD` (rg for api keys / secrets / tokens / passwords / Bailian / dashscope / Authorization): **zero hits** (one false positive: the word "token" in a diff header for `tokens.css`).
- hugeicons check re-run independently: no hugeicons dependency in `package.json`; 22 inline SVG `d=` attributes in the source — matches the report; only provenance comments mention hugeicons.
- safearea.spec.ts still fails — investigated: the spec looks for market action buttons inside `.phone-rail`, but the phone-market controls live in `.phone-market-float`, which predates this round (33 occurrences in `ffd2b51`'s `src/phone.css`). This is **spec drift, not a regression**; aligning the spec is a separate spec-only item (same class as keyboard.spec / mobile.spec), not part of this round. The spec file itself was not edited; `tests/e2e/helpers.ts` got a minimal 6-line change for overlay close handling.
- Toast 667 capture fix (acceptance): the first after-shots caught the probe toast invisible. Root cause found: the `toast-in` entrance animation's compositor layer is dropped by SwiftShader screenshots at 667 (DOM state provably correct — opacity 1, `elementFromPoint` hits the toast text; the same probe renders visibly at 874). Fixed in the capture script: wait for the toast's own opacity, then strip the entrance animation on the PROBE element only for the photo (geometry unchanged). Both toast shots now visibly show the probe toast with 0 px² overlap.
- Screenshots spot-checked by the acceptor: market-selected-874 (no card/button overlap, math `12 − 3 = 9` in the rail, stray fragment gone), reflection-874 (four cards in 2×2), first-market-874 (marks legend, child-readable), toast-667/874 (toast visible, Reset view clear).
- Known limits carried forward: toast evidence is a geometry probe (a real invite toast was not reproduced in this environment); the full-game keyboard drive remains environment debt, covered for batch 1 by the (d) evidence path.

## Remaining caveats

- The safearea spec does not pass because it explicitly looks for market action buttons inside `.phone-rail`, while the implemented phone-market interaction surface is in `.phone-market-float`.
- A real gameplay toast could not be timed/reproduced in the capture environment; zero overlap is exact geometry but uses the documented probe.
- SwiftShader/software WebGL made capture very slow; all final evidence files nevertheless use the production preview build with no demo bar visible in captured frames.
