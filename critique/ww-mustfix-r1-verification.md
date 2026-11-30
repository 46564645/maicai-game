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
<!-- FIVE_SIZE_SWEEP_START -->
## Five-size sweep (ww item 7, final build)

Method: all evidence in this section was captured from the final demo build served at `http://localhost:4173` (`VITE_DEMO_BAR=1`, `/tmp/mustfix-rem-dist`) with `scripts/ww-mustfix-r1-capture.mjs`. Sizes were 667×375 and 874×402 phone-landscape (with the capture-only safe-area CSS injection used by the existing harness) plus 1024×768, 1280×800, and 1440×900 desktop. Phone/desktop geometry is CSS pixels. Loading failure was forced by aborting `models/display-fruit.glb`; WebGL failure was forced by making canvas `getContext('webgl'/'webgl2')` return null; both are labeled in their JSON `capture` blocks. Event cards are real gameplay cards reached through station 5: Wet clothes used seed 5; Grandma shares greens used seed 3.

Measurement-completeness rule applied here: a zero overlap is reported only when both boxes are non-null in the same JSON. Null boxes are called out as gaps rather than treated as zero. `summary-five-size.json` was rebuilt from the per-scene JSON files after the captures because concurrent capture jobs can overwrite the aggregate.

Cross-scene findings:

- **Loading:** the real splash was captured at all five sizes. Progress values differ (36–98%) because the shots were taken while the real GLB request was delayed. The failure card is visible at all sizes and its Retry button measures 160×56 with a center hit-test on the button. After clicking Retry the forced network failure is still active, so the post-retry state is mixed by design: 874/1024 were reloading with the error hidden (88%/78%), while 667/1280/1440 had already failed again. This is forced-failure behavior, not evidence of a product retry-loop defect.
- **WebGL failure:** the friendly error is visible at all five sizes and Try again measures 160×56 with a center hit-test on the button. Because WebGL remains disabled in the forced context, Try again correctly returns to the same error (`errorVisible: true`, `canvasCount: 0`). Layout finding: on phone landscape the error text overlaps the right phone rail — 7337 px² at 667 and 2040.9 px² at 874; desktop sizes have no rail overlap.
- **Board:** all five clean-board shots have no popup, no board error, a full-viewport canvas, and a visible Reset control.
- **Event cards:** Wet clothes is a real `.event-story` card at every size (not a weather card), seed 5; Grandma shares greens is real at 1280, seed 3. Story text is not horizontally or vertically truncated in any of the six JSON measurements. On phone landscape the story card itself extends above the viewport (667 y=-101, bottom 331; 874 y=-44, bottom 358) while the readable text remains visible in the captured frames.
- **Guide:** every captured recipe-name measurement is untruncated (p1 Tomato & Egg/Tomato/Egg/Green Onion; p2 Fish). A separate layout finding appears on phone p3: at 667 the Next control is y=437.5–485.5, entirely below the 375px viewport and outside the popup; at 874 it is inside the viewport but below the popup bottom. Desktop p3 measurements keep Next inside the popup.
- **Reflection:** at 667, 3 of the 4 reflection texts are clamped/truncated by the two-line `.reflection-text` clamp (`scrollHeight` 61 vs `clientHeight` 40 for the longer lines). The list itself is scrollable (130/124) but no card is clipped by the list, so the clipping is text clamping rather than list scrolling. There is no expansion control in the captured UI; therefore children cannot read the full text of those three cards at 667. The Play again box also extends to y=388 in a 375px-high viewport. At 1024 all four full texts fit (`truncated 0/4`), but the fourth card is partially clipped by the scrollable list (341/307, `overflow-y:auto`); at 1440 all four are fully visible. Answer to ww's readability question: full text is readable without scrolling at 1024/1440, but not in three cards at 667; at 1024 the list can scroll to reveal the fourth card, while 667 does not provide a way to unclamp the text.
- **Toast:** 1280/1440 use the labeled geometry probe. A real partner-invite toast was attempted through the real invite flow; seed 1 completed without a toast in this run (`toast 1280 miss seed 1`), and the earlier sweep likewise missed seeds 1–3+. The probe uses production `.toast-stack`/`.toast` classes and is marked `toastCapture: geometry-probe` in JSON. It verifies geometry only, not live queue timing. Both boxes are non-null and overlap is 0 px².
- **Market:** 1024 and 1280 have zero rectangle overlap between All done and Reset in both selected and unselected states, but their center hit-tests are intercepted by the transparent market popup footer (`panel-foot`/`panel-foot-row`). At 1440 the overlap is **not fixed**: unselected overlap 854.8 px² and selected overlap 86.4 px²; the Reset center hit-test hits the market popup. Thus the round's market/Reset visual fix passes at 667/874/1024/1280 geometry but fails at 1440.
- **First-market MetaIcon:** the 667 explanation is present and child-readable, but its box is y=46–381 in a 375px-high viewport; the bottom 6px are below the screen and the Got it button is visibly clipped. This is a real phone-layout finding, not a capture artifact.
- **SwiftShader gaps:** desktop guide screenshots are the main environment-sensitive artifact. The first multi-size guide run hit repeated `page.screenshot: Timeout 180000ms exceeded` after `fonts loaded`; single-size retries were run where noted below. Any cell shown as `—` is a real gap, not a zero measurement.


### Loading splash, failure, and retry
| size | loading | failure | after Retry | key numbers |
|---|---|---|---|---|
| 667 | [PNG](shots/ww-mustfix-r1/after/loading-667.png) / [JSON](shots/ww-mustfix-r1/after/loading-667.json) | [PNG](shots/ww-mustfix-r1/after/loading-fail-667.png) / [JSON](shots/ww-mustfix-r1/after/loading-fail-667.json) | [PNG](shots/ww-mustfix-r1/after/loading-retry-667.png) / [JSON](shots/ww-mustfix-r1/after/loading-retry-667.json) | progress 98%; retry 253.5,257.2 160.0×56.0 hit yes; after retry err yes progress 100 |
| 874 | [PNG](shots/ww-mustfix-r1/after/loading-874.png) / [JSON](shots/ww-mustfix-r1/after/loading-874.json) | [PNG](shots/ww-mustfix-r1/after/loading-fail-874.png) / [JSON](shots/ww-mustfix-r1/after/loading-fail-874.json) | [PNG](shots/ww-mustfix-r1/after/loading-retry-874.png) / [JSON](shots/ww-mustfix-r1/after/loading-retry-874.json) | progress 52%; retry 357.0,270.7 160.0×56.0 hit yes; after retry err no progress 88 |
| 1024 | [PNG](shots/ww-mustfix-r1/after/loading-1024.png) / [JSON](shots/ww-mustfix-r1/after/loading-1024.json) | [PNG](shots/ww-mustfix-r1/after/loading-fail-1024.png) / [JSON](shots/ww-mustfix-r1/after/loading-fail-1024.json) | [PNG](shots/ww-mustfix-r1/after/loading-retry-1024.png) / [JSON](shots/ww-mustfix-r1/after/loading-retry-1024.json) | progress 36%; retry 432.0,453.7 160.0×56.0 hit yes; after retry err no progress 78 |
| 1280 | [PNG](shots/ww-mustfix-r1/after/loading-1280.png) / [JSON](shots/ww-mustfix-r1/after/loading-1280.json) | [PNG](shots/ww-mustfix-r1/after/loading-fail-1280.png) / [JSON](shots/ww-mustfix-r1/after/loading-fail-1280.json) | [PNG](shots/ww-mustfix-r1/after/loading-retry-1280.png) / [JSON](shots/ww-mustfix-r1/after/loading-retry-1280.json) | progress 50%; retry 560.0,469.7 160.0×56.0 hit yes; after retry err yes progress 100 |
| 1440 | [PNG](shots/ww-mustfix-r1/after/loading-1440.png) / [JSON](shots/ww-mustfix-r1/after/loading-1440.json) | [PNG](shots/ww-mustfix-r1/after/loading-fail-1440.png) / [JSON](shots/ww-mustfix-r1/after/loading-fail-1440.json) | [PNG](shots/ww-mustfix-r1/after/loading-retry-1440.png) / [JSON](shots/ww-mustfix-r1/after/loading-retry-1440.json) | progress 44%; retry 640.0,519.7 160.0×56.0 hit yes; after retry err yes progress 2 |

### WebGL failure card and retry
| size | failure | after Try again | key numbers |
|---|---|---|---|
| 667 | [PNG](shots/ww-mustfix-r1/after/webgl-fail-667.png) / [JSON](shots/ww-mustfix-r1/after/webgl-fail-667.json) | [PNG](shots/ww-mustfix-r1/after/webgl-fail-retry-667.png) / [JSON](shots/ww-mustfix-r1/after/webgl-fail-retry-667.json) | retry 253.5,197.5 160.0×56.0 hit yes; text×rail 7337px²; after retry err yes, canvas 0 |
| 874 | [PNG](shots/ww-mustfix-r1/after/webgl-fail-874.png) / [JSON](shots/ww-mustfix-r1/after/webgl-fail-874.json) | [PNG](shots/ww-mustfix-r1/after/webgl-fail-retry-874.png) / [JSON](shots/ww-mustfix-r1/after/webgl-fail-retry-874.json) | retry 357.0,211.0 160.0×56.0 hit yes; text×rail 2040.9px²; after retry err yes, canvas 0 |
| 1024 | [PNG](shots/ww-mustfix-r1/after/webgl-fail-1024.png) / [JSON](shots/ww-mustfix-r1/after/webgl-fail-1024.json) | [PNG](shots/ww-mustfix-r1/after/webgl-fail-retry-1024.png) / [JSON](shots/ww-mustfix-r1/after/webgl-fail-retry-1024.json) | retry 432.0,394.0 160.0×56.0 hit yes; after retry err yes, canvas 0 |
| 1280 | [PNG](shots/ww-mustfix-r1/after/webgl-fail-1280.png) / [JSON](shots/ww-mustfix-r1/after/webgl-fail-1280.json) | [PNG](shots/ww-mustfix-r1/after/webgl-fail-retry-1280.png) / [JSON](shots/ww-mustfix-r1/after/webgl-fail-retry-1280.json) | retry 560.0,410.0 160.0×56.0 hit yes; after retry err yes, canvas 0 |
| 1440 | [PNG](shots/ww-mustfix-r1/after/webgl-fail-1440.png) / [JSON](shots/ww-mustfix-r1/after/webgl-fail-1440.json) | [PNG](shots/ww-mustfix-r1/after/webgl-fail-retry-1440.png) / [JSON](shots/ww-mustfix-r1/after/webgl-fail-retry-1440.json) | retry 640.0,460.0 160.0×56.0 hit yes; after retry err yes, canvas 0 |

### Clean board
| size | evidence | key numbers |
|---|---|---|
| 667 | [PNG](shots/ww-mustfix-r1/after/board-667.png) / [JSON](shots/ww-mustfix-r1/after/board-667.json) | canvas 0.0,0.0 667.0×375.0; reset 287.6,299.0 121.4×48.0; popups 0; error no |
| 874 | [PNG](shots/ww-mustfix-r1/after/board-874.png) / [JSON](shots/ww-mustfix-r1/after/board-874.json) | canvas 0.0,0.0 874.0×402.0; reset 482.5,326.0 121.4×48.0; popups 0; error no |
| 1024 | [PNG](shots/ww-mustfix-r1/after/board-1024.png) / [JSON](shots/ww-mustfix-r1/after/board-1024.json) | canvas 0.0,0.0 1024.0×768.0; reset 712.2,516.0 121.4×48.0; popups 0; error no |
| 1280 | [PNG](shots/ww-mustfix-r1/after/board-1280.png) / [JSON](shots/ww-mustfix-r1/after/board-1280.json) | canvas 0.0,0.0 1280.0×800.0; reset 941.9,548.0 121.4×48.0; popups 0; error no |
| 1440 | [PNG](shots/ww-mustfix-r1/after/board-1440.png) / [JSON](shots/ww-mustfix-r1/after/board-1440.json) | canvas 0.0,0.0 1440.0×900.0; reset 1036.6,648.0 121.4×48.0; popups 0; error no |

### Event cards
| card/size | evidence | key numbers |
|---|---|---|
| Wet clothes 667 | [PNG](shots/ww-mustfix-r1/after/event-wet-667.png) / [JSON](shots/ww-mustfix-r1/after/event-wet-667.json) | seed 5; card Wet clothes; story 435.0,-101.0 154.0×432.0; text trunc no |
| Wet clothes 874 | [PNG](shots/ww-mustfix-r1/after/event-wet-874.png) / [JSON](shots/ww-mustfix-r1/after/event-wet-874.json) | seed 5; card Wet clothes; story 629.8,-44.0 166.2×402.0; text trunc no |
| Wet clothes 1024 | [PNG](shots/ww-mustfix-r1/after/event-wet-1024.png) / [JSON](shots/ww-mustfix-r1/after/event-wet-1024.json) | seed 5; card Wet clothes; story 300.4,325.2 547.2×201.6; text trunc no |
| Wet clothes 1280 | [PNG](shots/ww-mustfix-r1/after/event-wet-1280.png) / [JSON](shots/ww-mustfix-r1/after/event-wet-1280.json) | seed 5; card Wet clothes; story 398.0,330.0 608.0×224.0; text trunc no |
| Wet clothes 1440 | [PNG](shots/ww-mustfix-r1/after/event-wet-1440.png) / [JSON](shots/ww-mustfix-r1/after/event-wet-1440.json) | seed 5; card Wet clothes; story 508.4,391.2 547.2×201.6; text trunc no |
| Grandma shares greens 1280 | [PNG](shots/ww-mustfix-r1/after/event-grandma-1280.png) / [JSON](shots/ww-mustfix-r1/after/event-grandma-1280.json) | seed 3; card Grandma shares greens; story 428.4,367.2 547.2×201.6; text trunc no |

### Guide pages
| page/size | evidence | key numbers |
|---|---|---|
| p1 667 | [PNG](shots/ww-mustfix-r1/after/guide-p1-667.png) / [JSON](shots/ww-mustfix-r1/after/guide-p1-667.json) | next 501.0,275.5 96.0×48.0; names 4/4 untruncated |
| p2 667 | [PNG](shots/ww-mustfix-r1/after/guide-p2-667.png) / [JSON](shots/ww-mustfix-r1/after/guide-p2-667.json) | next 501.0,300.5 96.0×48.0; names 1/1 untruncated |
| p3 667 | [PNG](shots/ww-mustfix-r1/after/guide-p3-667.png) / [JSON](shots/ww-mustfix-r1/after/guide-p3-667.json) | next 501.0,437.5 96.0×48.0; no recipe names on page; next outside popup, next offscreen |
| p4 667 | [PNG](shots/ww-mustfix-r1/after/guide-p4-667.png) / [JSON](shots/ww-mustfix-r1/after/guide-p4-667.json) | next 484.3,269.5 112.7×48.0; no recipe names on page |
| p1 874 | [PNG](shots/ww-mustfix-r1/after/guide-p1-874.png) / [JSON](shots/ww-mustfix-r1/after/guide-p1-874.json) | next 708.0,289.0 96.0×48.0; names 4/4 untruncated |
| p2 874 | [PNG](shots/ww-mustfix-r1/after/guide-p2-874.png) / [JSON](shots/ww-mustfix-r1/after/guide-p2-874.json) | next 708.0,314.0 96.0×48.0; names 1/1 untruncated |
| p3 874 | [PNG](shots/ww-mustfix-r1/after/guide-p3-874.png) / [JSON](shots/ww-mustfix-r1/after/guide-p3-874.json) | next 708.0,347.5 96.0×48.0; no recipe names on page |
| p4 874 | [PNG](shots/ww-mustfix-r1/after/guide-p4-874.png) / [JSON](shots/ww-mustfix-r1/after/guide-p4-874.json) | next 691.3,283.0 112.7×48.0; no recipe names on page |
| p1 1024 | [PNG](shots/ww-mustfix-r1/after/guide-p1-1024.png) / [JSON](shots/ww-mustfix-r1/after/guide-p1-1024.json) | next 782.0,565.0 96.0×48.0; names 4/4 untruncated |
| p2 1024 | [PNG](shots/ww-mustfix-r1/after/guide-p2-1024.png) / [JSON](shots/ww-mustfix-r1/after/guide-p2-1024.json) | next 782.0,590.0 96.0×48.0; names 1/1 untruncated |
| p3 1024 | [PNG](shots/ww-mustfix-r1/after/guide-p3-1024.png) / [JSON](shots/ww-mustfix-r1/after/guide-p3-1024.json) | next 782.0,614.8 96.0×48.0; no recipe names on page |
| p4 1024 | [PNG](shots/ww-mustfix-r1/after/guide-p4-1024.png) / [JSON](shots/ww-mustfix-r1/after/guide-p4-1024.json) | next 765.3,559.0 112.7×48.0; no recipe names on page |
| p1 1280 | [PNG](shots/ww-mustfix-r1/after/guide-p1-1280.png) / [JSON](shots/ww-mustfix-r1/after/guide-p1-1280.json) | next 910.0,581.0 96.0×48.0; names 4/4 untruncated |
| p2 1280 | [PNG](shots/ww-mustfix-r1/after/guide-p2-1280.png) / [JSON](shots/ww-mustfix-r1/after/guide-p2-1280.json) | next 910.0,606.0 96.0×48.0; names 1/1 untruncated |
| p3 1280 | [PNG](shots/ww-mustfix-r1/after/guide-p3-1280.png) / [JSON](shots/ww-mustfix-r1/after/guide-p3-1280.json) | next 910.0,630.8 96.0×48.0; no recipe names on page |
| p4 1280 | [PNG](shots/ww-mustfix-r1/after/guide-p4-1280.png) / [JSON](shots/ww-mustfix-r1/after/guide-p4-1280.json) | next 893.3,575.0 112.7×48.0; no recipe names on page |
| p1 1440 | [PNG](shots/ww-mustfix-r1/after/guide-p1-1440.png) / [JSON](shots/ww-mustfix-r1/after/guide-p1-1440.json) | next 990.0,631.0 96.0×48.0; names 4/4 untruncated |
| p2 1440 | [PNG](shots/ww-mustfix-r1/after/guide-p2-1440.png) / [JSON](shots/ww-mustfix-r1/after/guide-p2-1440.json) | next 990.0,656.0 96.0×48.0; names 1/1 untruncated |
| p3 1440 | — / [JSON](shots/ww-mustfix-r1/after/guide-p3-1440.json) | next 990.0,680.8 96.0×48.0; no recipe names on page |
| p4 1440 | [PNG](shots/ww-mustfix-r1/after/guide-p4-1440.png) / [JSON](shots/ww-mustfix-r1/after/guide-p4-1440.json) | next 973.3,625.0 112.7×48.0; no recipe names on page |

### Reflection
| size | evidence | key numbers |
|---|---|---|
| 667 | [PNG](shots/ww-mustfix-r1/after/reflection-667.png) / [JSON](shots/ww-mustfix-r1/after/reflection-667.json) | truncated 3/4; clipped 0/4; list scroll 130/124; replay 220.5,332.0 225.9×56.0 |
| 1024 | [PNG](shots/ww-mustfix-r1/after/reflection-1024.png) / [JSON](shots/ww-mustfix-r1/after/reflection-1024.json) | truncated 0/4; clipped 1/4; list scroll 341/307; replay 399.0,675.2 225.9×56.0 |
| 1280 | [PNG](shots/ww-mustfix-r1/after/reflection-1280.png) / [JSON](shots/ww-mustfix-r1/after/reflection-1280.json) | truncated 0/4; clipped 1/4; list scroll 341/320 (4th card bottom 18px below list bottom, scrollable); replay 527.0,688.0 225.9×56.0 |
| 1440 | [PNG](shots/ww-mustfix-r1/after/reflection-1440.png) / [JSON](shots/ww-mustfix-r1/after/reflection-1440.json) | truncated 0/4; clipped 0/4; list scroll 341/338; replay 607.0,706.0 225.9×56.0 |

### Toast
| size | evidence | key numbers |
|---|---|---|
| 1280 | [PNG](shots/ww-mustfix-r1/after/toast-1280.png) / [JSON](shots/ww-mustfix-r1/after/toast-1280.json) | geometry-probe; toast 421.9,88.0 436.3×48.0; reset 941.9,523.5 121.4×48.0; overlap 0px² |
| 1440 | [PNG](shots/ww-mustfix-r1/after/toast-1440.png) / [JSON](shots/ww-mustfix-r1/after/toast-1440.json) | geometry-probe; toast 501.9,88.0 436.3×48.0; reset 1036.6,623.5 121.4×48.0; overlap 0px² |

### Market
| size | unselected | selected | key numbers |
|---|---|---|---|
| 1024 | [PNG](shots/ww-mustfix-r1/after/market-1024.png) / [JSON](shots/ww-mustfix-r1/after/market-1024.json) | [PNG](shots/ww-mustfix-r1/after/market-selected-1024.png) / [JSON](shots/ww-mustfix-r1/after/market-selected-1024.json) | unselected overlap 0 reset 712.2,448.0 121.4×48.0 end 146.0,611.8 732.0×56.0 resetHit no/panel-foot; selected overlap 0 |
| 1280 | [PNG](shots/ww-mustfix-r1/after/market-1280.png) / [JSON](shots/ww-mustfix-r1/after/market-1280.json) | [PNG](shots/ww-mustfix-r1/after/market-selected-1280.png) / [JSON](shots/ww-mustfix-r1/after/market-selected-1280.json) | unselected overlap 0 reset 941.9,523.5 121.4×48.0 end 274.0,627.8 732.0×56.0 resetHit no/panel-foot-row; selected overlap 0 |
| 1440 | [PNG](shots/ww-mustfix-r1/after/market-1440.png) / [JSON](shots/ww-mustfix-r1/after/market-1440.json) | [PNG](shots/ww-mustfix-r1/after/market-selected-1440.png) / [JSON](shots/ww-mustfix-r1/after/market-selected-1440.json) | unselected overlap 854.8 reset 1036.6,623.5 121.4×48.0 end 354.0,654.2 732.0×56.0 resetHit no/popup; selected overlap 86.4 |

### First-market MetaIcon explanation
| size | evidence | key numbers |
|---|---|---|
| 667 | [PNG](shots/ww-mustfix-r1/after/first-market-667.png) / [JSON](shots/ww-mustfix-r1/after/first-market-667.json) | intro 62.0,46.0 543.0×335.0; bottom 6px below viewport |

<!-- FIVE_SIZE_SWEEP_END -->

## Sweep acceptance addendum (Muse, 2026-11-30 evening)

The sweep session exited after 11 commits with the verification doc and the last guide/toast files uncommitted. I verified the session's work myself and filled the gaps before committing:

- **Gap fills (mine, same capture script, same build):** guide-p3-1280.png, guide-p4-1280.png, guide-p4-1440.png, reflection-1280.json/png (truncated 0/4, clipped 1/4, list scroll 341/320, replay 527.0,688.0 225.9×56.0). The guide table rows and the reflection table above now link the filled files.
- **guide-p3-667 clean re-shoot (mine):** the session's p3-667 PNG was contaminated by a mid-capture WebGL context loss (the board error overlay bled through the guide). I re-shot guide667; the new p3-667.png is clean and the Next-offscreen finding stands unchanged (Next y=437.5–485.5, popup bottom 355, viewport 375).
- **Correction — `boardErrorTextRail` in guide scenes is a false positive:** the session's `vis()` check does not test opacity, so the hidden board-error element (present in the DOM, not rendered) was counted as visible in the guide-667 JSONs (7337 px²). The clean guide-p1-667.png shows no error, and the re-shoot's guide-667 JSONs record `boardErrorText: null`. The metric is real only in the webgl-fail scenes, where the error text is visibly overlapped by the right rail (667: 7337 px², 874: 2040.9 px² — confirmed by the PNGs).
- **No src/ changes in the sweep** (128 files changed ffd2b51..HEAD are capture script + shots + doc only). Build + full test re-run on the final tree: see the package log (310/310).

### New findings for ww to classify — NOT fixed in this round, disclosed here

These surfaced from the five-size evidence and were not part of the authorised must-fix scope (6 layout items + A/B + 4px). No code was changed for any of them:

1. **Market × Reset at desktop:** 1440 unselected overlap 854.8 px² / selected 86.4 px², and the Reset centre hit-test hits the market popup in both states — Reset is not clickable while the market is open at 1440. At 1024/1280 the rectangles do not overlap (0 px²) but the Reset centre hit-test is still intercepted by the transparent market popup footer (`panel-foot` / `panel-foot-row`), so Reset is not clickable during the market at any desktop size. Phone sizes (667/874) are unaffected: overlap 0 and the hit-test reaches Reset. Per ww's desktop 口径 this is a desktop-scope item for ww, not a must-fix-round fix.
2. **WebGL failure card text × right rail (phone):** the error text runs under the rail — 667: 7337 px², 874: 2040.9 px² ("Oops! The board didn't start. Tap Try…" is cut at the rail edge in both PNGs). The Try again button itself measures 160×56 and is clickable. The error card is pre-existing code, untouched by this round (baseline debt, same class as the 4px overflow) — fix is ww's call.
3. **Guide p3 Next at 667:** Next is y=437.5–485.5, entirely below the 375px viewport and 82px below the popup bottom (popup 62,20 543×335) — a child on p3 at 667 cannot see or tap Next. At 874 Next is on screen (y=347.5–395.5) but 13.5px below the popup bottom. Desktop p3 keeps Next inside the popup.
4. **First-market MetaIcon explanation at 667:** the intro box is y=46–381 in a 375px viewport; the Got it button is visibly clipped at the bottom edge (the × close is visible and usable).
5. **Reflection readability at 667:** 3 of 4 reflection texts are clamped by the two-line `.reflection-text` clamp with no expansion control in the UI, so children cannot read the full text of those three cards; Play again extends to y=388 in a 375px viewport. At 1024/1280 all four full texts fit (4th card scrollable into view); at 1440 all four are fully visible.

The sweep's `summary-five-size.json` is the capture script's own merge of the per-scene JSONs (each run merges its results into it); the gap-fill runs updated it with the filled scenes.
