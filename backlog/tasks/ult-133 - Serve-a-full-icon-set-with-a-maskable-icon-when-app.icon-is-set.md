---
id: ULT-133
title: Serve a full icon set with a maskable icon when app.icon is set
status: Done
assignee: []
created_date: '2026-12-15T02:38:11Z'
updated_date: '2026-12-15T21:47:37Z'
labels:
  - ui
  - web
milestone: m-7
dependencies: []
priority: medium
ordinal: 165000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "The problem is in how `extensions/web/identity.ts` builds the manifest when `app.icon` is set."

What the code does now:

- `manifestOf` starts with the stock manifest and replaces the whole icons array with one entry: `{ "src": "/app-icon.png", "sizes": "1254x1254", "type": "image/png" }`.
- The stock manifest `web/public/manifest.webmanifest` lists three icons: 192×192, 512×512, and a 512×512 icon with `"purpose": "maskable"`. All three disappear when `app.icon` is set.
- The size is read from the PNG itself and is not resized. `/app-icon.png` serves the original file with `Cache-Control: no-cache`.
- `pageOf` also points the favicon and the apple-touch icon at `/app-icon.png`.
- The tests in `extensions/web/test/app-identity.test.ts` and `served-identity.test.ts` require this single-entry result, so the behaviour is intentional for the current contract.

The issues this causes:

- **Missing `purpose: "maskable"`.** A manifest icon without a purpose is treated as any. Android will not use maskable mode; Chrome Android puts the icon on a padded background or applies a legacy mask. Our maskable-safe artwork does not help until the manifest declares that purpose.
- **No standard sizes.** PWA audits and platform expectations are 192×192 and 512×512. The manifest lists only 1254×1254, and every browser scales it itself.
- **One file for conflicting roles.** A maskable icon needs a full-bleed background and content inside the central 80% circle. An any icon, favicon or apple-touch icon can use the whole canvas, and may have rounded corners. One file cannot do both well. `icon-dark.png` had rounded corners and a border, which Android crops. `icon-maskable-dark.png` is safe for masking but looks small as a favicon and lacks the border.
- **File size.** `/app-icon.png` is 167 KB and is served for every use, including the tiny favicon and the 180×180 apple-touch icon. The stock icons are 3 to 14 KB.
- **Installed apps update slowly.** Chrome reads the manifest at install and at its periodic manifest update check. A changed `app.icon` reaches an installed app only after that check and the user's acceptance.

The fix, in the user's words: "keep the stock 192 and 512 entries, add a `purpose: "maskable"` entry, and serve properly sized files instead of one original PNG. There is no settings-only fix because `manifestOf` always writes one entry."
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 When `app.icon` is set, the manifest lists three icons: 192×192, 512×512, and 512×512 with `"purpose": "maskable"`; the first two have no maskable purpose. Check: one fast test in `extensions/web/test/`: with a square `app.icon` PNG set, the served manifest's `icons` array holds those three entries in that order with those `sizes` and `purpose` values.
- [x] #2 Each manifest icon URL serves a PNG whose width and height equal its declared size, scaled from the right source. Check: one fast test with a source PNG that is red above and blue below: the 192 URL serves a 192×192 PNG with red above blue, the 512 URL serves a 512×512 PNG with red above blue, and the maskable URL serves 512×512 with red above blue when no maskable key is set.
- [x] #3 `app.iconMaskable` supplies the maskable picture, and the any icons keep coming from `app.icon`. Check: one fast test with a red `app.icon` and a blue `app.iconMaskable`: the 192 and 512 any URLs serve red PNGs at their declared sizes and the maskable URL serves a blue 512×512 PNG.
- [x] #4 The page's favicon and apple-touch links serve sized PNGs from `app.icon`, and the favicon link carries `type="image/png"`. Check: one fast test over the served page and icon URLs: the favicon URL serves a 32×32 PNG, the apple-touch URL serves a 180×180 PNG, and the favicon link tag's `type` reads `image/png`.
- [x] #5 An unusable `app.iconMaskable` falls back to the `app.icon` picture for the maskable entry. Check: one fast test with a blank path, a missing file, a non-PNG file, a PNG whose data cannot decode and a path outside the project: the maskable URL serves the 512×512 PNG made from `app.icon`.
- [x] #6 A usable `app.iconMaskable` without a usable `app.icon` leaves the stock manifest, page links and icons. Check: one fast test: with only `app.iconMaskable` set, the served manifest equals the stock manifest and the page links stay `/favicon.svg` and `/icons/icon-180.png`.
- [x] #7 A PNG that passes the chunk check but fails to decode keeps the stock icons. Check: one fast test with an `app.icon` PNG whose image data is not valid zlib data: the served manifest equals the stock manifest.
- [x] #8 A non-square PNG scales to fit and centers on a transparent square. Check: one fast test with a 96×48 source PNG that is red on the left and blue on the right: the 192×192 icon has transparent rows above and below, and its middle rows hold the red left half and the blue right half.
- [x] #9 An edited source icon shows on the next request, without a restart. Check: one fast test: request the icon, rewrite the source PNG with different pixels, and request it again; the second response holds the new pixels.
- [x] #10 Stock icons and page links stay unchanged when no `app.icon` is usable, including with only `app.name` set. Check: the existing stock and `app.name` tests in `extensions/web/test/` pass unchanged.
- [x] #11 `docs/settings.md` and `extensions/web/README.md` describe the new icon set. Check: read both files: they state that `app.iconMaskable` is a string path inside the project, applies only once the project is chosen, and an unset or unusable value uses `app.icon`; that `app.icon` fills the 192×192 and 512×512 any icons, the 512×512 maskable fallback, the 32×32 favicon and the 180×180 apple-touch icon; that both paths are validated inside the project; and neither file still calls `app.icon` the manifest's only icon or says the manifest lists the size read from the file.
- [x] #12 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

When a project sets `app.icon` in its `.ultimate/settings.json`, the web extension replaces the manifest's three stock icons with one entry at the source PNG's own size. It also points the page's favicon and apple-touch links at the same large file. An installed app therefore has no maskable icon and no standard 192 and 512 sizes, and every use downloads the whole picture. A maskable icon also needs different artwork from an `any` icon: a full-bleed opaque background with the content inside the central 80 percent circle.

**Why:** the user's report. Success: the installed app has the standard manifest icon set made from the project's pictures, with a separate `maskable` entry, and each role gets a PNG sized for it.

### Outcome

When `app.icon` is set, the manifest lists 192×192 and 512×512 `any` icons and a 512×512 `maskable` icon made from the project's pictures. The page's favicon and apple-touch icon serve a 32×32 and a 180×180 PNG.

### Approach

`extensions/web/identity.ts` keeps reading `app.icon` and now also reads `app.iconMaskable`. Both paths get the validation that `app.icon` has today: the file resolves inside the project through `realpath`, and it is a whole PNG. A PNG that the chunk check accepts but the decoder rejects counts as unusable.

The extension builds the icons from those two pictures. The `any` icons, the favicon and the apple-touch icon come from `app.icon`. The maskable icon comes from `app.iconMaskable` when it is set and usable, and from `app.icon` otherwise. Each output is scaled to its target square and encoded as PNG. The manifest keeps the stock shape: 192×192 and 512×512 with no `purpose` field, and a separate 512×512 entry with `"purpose": "maskable"`. The page's favicon link points at the 32×32 PNG with `type="image/png"`, and its apple-touch link at the 180×180 PNG with its current attributes.

Resizing uses `pngjs`, added as a direct runtime dependency (`package.json`, `pnpm-lock.yaml`), and `@types/pngjs` as a dev dependency. `pngjs` decodes and encodes every PNG color type and interlace mode, and the extension's own code only scales the decoded pixels. The resized bytes are reused while the source files do not change, so a page request does not decode and resize them again.

Each icon entry and page link points at its own URL, and the identity path check covers every icon URL. `/app-icon.png` is no longer served when `app.icon` is set. The stock manifest, page links and icons stay as they are when no usable `app.icon` is set.

### Scope

**Size:** one branch, the `web` extension, one document, and the dependency files.

**Non-goals:**
- Do not change the stock icons, the stock manifest or the service worker.
- Do not accept SVG sources or convert between formats: both keys take PNG files, as `app.icon` does today.
- Do not make a maskable copy from `app.icon` by adding padding and a background colour.
- Do not emit an `"any maskable"` entry or any icon size other than the ones in the Outcome.
- Do not add a Settings page section or an upload control.
- Do not change how Chrome refreshes the manifest of an installed app.

**Files:**
- `extensions/web/`: the identity module, the bundle handler, their tests and the README.
- `docs/settings.md`: the `app.icon` and `app.iconMaskable` keys.
- `package.json`, `pnpm-lock.yaml`: `pngjs` and `@types/pngjs` as direct dependencies.

### Decisions

1. Which picture the maskable manifest entry uses: an optional `app.iconMaskable` key names a second PNG, and the extension resizes `app.icon` for the maskable entry when that key is unset. Rejected: one `app.icon` file for every role, because the PWA guidance advises against one image for both roles; no maskable entry when the key is unset, because a one-file project would keep Android's fallback; and a padded maskable copy made from `app.icon`, because transparent or rounded artwork on a solid tile can look wrong. [user]

### Choices I made

- An unusable `app.iconMaskable` falls back to `app.icon` for the maskable entry only, and a usable `app.iconMaskable` without a usable `app.icon` leaves all icons stock. Reason: each unusable value falls back on its own, as ULT-120 set, and the project's artwork never mixes with the stock icons.
- A non-square PNG is scaled to fit inside the square and centered, with transparent padding. Reason: the picture stays whole and is not stretched.

### Post-landing checks

Optional manual checks, not submission evidence, because the running host serves the installed application:

- In an installed Chrome or Edge app, the Applications panel's Manifest section lists the three icons, and "Show only the minimum safe area for maskable icons" crops the maskable icon as the artwork expects.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #240221. Scope decision, user: a project gets an optional second settings key `app.iconMaskable` that names a PNG for the maskable manifest entry, and the extension falls back to the resized `app.icon` picture for the maskable entry when that key is unset. Rejected: one `app.icon` file for every role, because the PWA guidance advises against one image for both roles; no maskable entry when the key is unset, because a one-file project would keep the Android fallback; and making a padded maskable copy from `app.icon`, because transparent or rounded artwork on a solid tile can look wrong. Sources checked with the decision: web.dev "Adaptive icon support in PWAs with maskable icons" (safe zone radius 40 percent of the width, opaque full-bleed image, do not use one icon as both `any` and `maskable`), MDN "Define your app icons" (safe-zone diameter 80 percent, opaque background, generate sizes from one large image), `@vite-pwa/assets-generator` (one source image, maskable made by padding on a background colour; issue #51 asks for a separate maskable image) and `vite-plugin-favicons-inject` (`manifestMaskable` takes a second file).

Refinement in progress, #240221. Independent refinement-review findings resolved as draft fixes (not user decisions). Finding 1, icon URLs and the old `/app-icon.png`: fixed in Approach and criterion 1. The Approach now states that each icon entry and page link points at its own URL, the identity path check covers every icon URL, and `/app-icon.png` is no longer served when `app.icon` is set. The implementation rewrites the identity tests that hold the one-entry contract; they are inside `extensions/web/`, which the Files list names. Finding 2, the resize cache: fixed by adding criterion 9. An edited source icon must show on the next request without a restart, so a wrong cache key fails the check. Finding 3, an undecodable PNG: fixed in the Approach (a PNG the chunk check accepts but the decoder rejects counts as unusable) and in criteria 5 and 7. Finding 4, type declarations for `pngjs`: fixed in the Files list and Approach. `@types/pngjs` joins `package.json` and `pnpm-lock.yaml` as a dev dependency; the network and pnpm store are available. Finding 5, criterion 6 passing on the base revision: no change. It guards preserved behavior, and the same test passing before the change is its correct shape. Excess detail: the apple-touch link's `type="image/png"` claim is removed from the Approach and criterion 4, because the stock link has no `type`; the favicon keeps it. The repeated three-entry shape, 32/180 sizes and pngjs entries are removed from Choices I made and stay in the Outcome and Approach. Criterion 9 (docs) now names the current false sentences in `docs/settings.md` and `extensions/web/README.md`. No design document becomes false.

Approved by the user on 2026-12-15 in #240221.

Rejected: one `app.icon` file for every role, because the PWA guidance advises against one image for both roles, since a maskable icon needs a full-bleed opaque background and the content inside the central 80 percent circle.
Rejected: no maskable manifest entry when `app.iconMaskable` is unset, because a one-file project would keep Android's fallback treatment.
Rejected: a padded maskable copy made from `app.icon` on the manifest background colour, because transparent or rounded artwork on a solid tile can look wrong.

Refinement review (independent, `refinement-review`): no finding needed the user. Icon URLs and the old `/app-icon.png` contract: fixed in the Approach and criterion 1, which state that each entry and link has its own URL, the identity path check covers every icon URL, and `/app-icon.png` is not served when `app.icon` is set. Resize cache: fixed by criterion 9, where an edited source icon must show on the next request without a restart. Undecodable PNG: fixed in the Approach and criteria 5 and 7, so a PNG the chunk check accepts but the decoder rejects counts as unusable. Types for `pngjs`: fixed in the Files list and Approach with `@types/pngjs` as a dev dependency. Criterion 6 passing on the base revision: no change, because it guards preserved behavior. Excess detail: the apple-touch link no longer claims `type="image/png"`, and the repeated size and dependency entries are removed from Choices I made. Documentation check: `docs/settings.md` and `extensions/web/README.md` hold three sentences this change makes false; both files are in the Files list and criterion 11, and no design document becomes false.

Implementation, branch #246379, range 5af0359ca..883b568cb.

Criteria evidence (fast tests in extensions/web/test/):
1. Criterion 1: served-identity.test.ts "serves the three manifest icons from a square app.icon in order" asserts parsed icons equals 192x192, 512x512 (no purpose), and 512x512 purpose maskable in order; passes at 883b568cb.
2. Criterion 2: served-identity.test.ts "serves each manifest icon at its declared size with the source colours" asserts the 192, 512 and maskable URLs serve 192x192, 512x512, 512x512 PNGs with red above blue from a 64x64 red/blue source; passes.
3. Criterion 3: served-identity.test.ts "serves app.iconMaskable for the maskable icon and app.icon for the any icons" and app-identity.test.ts "uses app.iconMaskable for the maskable icon and app.icon for the any icons" assert red 192/512 any icons and blue 512 maskable; passes.
4. Criterion 4: served-identity.test.ts "serves the page favicon and apple-touch icons sized from app.icon" asserts the favicon link type is image/png, favicon 32x32 and apple-touch 180x180 with image/png responses; passes.
5. Criterion 5: served-identity.test.ts "falls back to app.icon for the maskable icon when app.iconMaskable is unusable" covers blank path, missing file, non-PNG file, undecodable PNG and a path outside the project (and an inside link to outside); each maskable URL serves a 512x512 PNG from app.icon; passes.
6. Criterion 6: served-identity.test.ts "keeps the stock manifest and page links when only app.iconMaskable is usable" and app-identity.test.ts "keeps the stock icons when only app.iconMaskable is usable"; manifest equals the stock file and page links stay stock; passes.
7. Criterion 7: served-identity.test.ts "keeps the stock icons when an app.icon PNG cannot decode" uses undecodablePng (valid deflate image with a corrupted zlib checksum) and asserts the served manifest equals the stock manifest; passes.
8. Criterion 8: served-identity.test.ts "scales a non-square icon to fit and centres it on a transparent square" uses 96x48 red left / blue right: transparent top/bottom rows, red left half and blue right half in the middle rows; passes. Added "scales a tall icon to fit and centres it with transparent columns" for the same centring on the other axis.
9. Criterion 9: served-identity.test.ts "serves an edited source icon on the next request without a restart" rewrites the source and asserts the next request serves the new pixel colour; passes. app-identity.test.ts "reuses the decoded and resized icons while the source file does not change" spies on pngjs read/write and asserts one decode and four resizes across two calls.
10. Criterion 10: the existing stock test "serves the stock name and icons for a project with no app settings" and app.name test "serves app.name as the installed app name, and changes nothing else" in app-identity.test.ts, and their served-identity counterparts, pass unchanged.
11. Criterion 11: docs/settings.md and extensions/web/README.md read: app.iconMaskable is a string path inside the project, applies only once the project is chosen, and an unset or unusable value uses app.icon; app.icon fills 192x192 and 512x512 any icons, the 512x512 maskable fallback, the 32x32 favicon and the 180x180 apple-touch icon; both paths are validated inside the project; the old single-icon and read-from-file-size statements are removed.

Checks: pnpm exec vp check --no-fmt, vp lint, and vp fmt --check on extensions/web/identity.ts, bundle.ts, test/app-identity.test.ts, test/served-identity.test.ts, test/facet-identity.test.ts, test/png.ts all pass.
Tests: pnpm test --run the three identity test files: 3 files, 26 tests passed.
Mutation: pnpm test:mutation --mutate <changed ranges from 5af0359ca> --testFiles three identity test files --ignoreStatic --force (dependencies changed): 155 killed, 0 survived, 0 no coverage, 0 ignored, 100% score.
Failing run before implementation: same test command at base with the new tests: 16 failed, 8 passed.

Drift: none. Files changed are inside the task Files list. Added extensions/web/test/png.ts as a shared test fixture and two extra tests (cache reuse and tall icon centring).

Implementation final, branch #246379, tip f4df7aa18c554eebe6cd255127a507765cbcce26 (range 5af0359ca..f4df7aa18).

User decision: on question card 2462 the user chose an averaging filter instead of nearest-neighbour sampling.

Final changes beyond the first note: cbc28c0d7 adds badScanlinePng (valid zlib, invalid filter type 9) to cover decodePng rejection and records the corrected failing run on base with a temporary iconUrls export shim (18 failed, 9 passed of 27). 7cd5a6dd0 implements area-weighted averaging in scaleToSquare and adds the 40x40 to 32x32 averaging test (expected [245, 96, 10, 255]). f4df7aa18 clamps sy1 and sx1 to the source size and adds the 300x300 to 180x180 last-row/column regression test, which failed on 7cd5a6dd0 (expected [0,0,0,0] to equal [255,0,0,255]).

Final checks: pnpm exec vp check --no-fmt, pnpm exec vp lint and pnpm exec vp fmt --check on the six changed TypeScript files pass.
Final tests: pnpm test --run extensions/web/test/app-identity.test.ts extensions/web/test/served-identity.test.ts extensions/web/test/facet-identity.test.ts: 3 files, 28 tests passed. The stock and app.name tests pass unchanged on base and at tip.
Final mutation: pnpm test:mutation with changed-line ranges from 5af0359ca to the working tree, the three identity test files, --ignoreStatic --force: 191 mutants, 180 killed, 7 timeout, 4 ignored by Stryker disable comments on the output loops (<= and >= only write zeros into transparent padding or past the Buffer), 0 survived, 0 no coverage, 100% score. The 7 timeouts are mutant-induced loops: line 130 factor multiplication; lines 142 and 146 Math.min to Math.max; lines 139, 144, 152 and 154 decrement update operators.

Drift: user-approved averaging filter choice (card 2462). Added test/png.ts fixture and extra tests for caching, decoder rejection, tall centring, averaging, and last-row/column bounds. All files are inside the task Files list.

Review, #247584, range 5af0359ca..883b568cb: NEEDS CHANGES
- [P2] Failing-run evidence came from the missing iconUrls export, extensions/web/test/app-identity.test.ts:9: fixed in cbc28c0d7 (temporary shim on base, 18 failed, 9 passed, real assertions named)
- [P3] Decoder rejection path untested, extensions/web/identity.ts:129-173: fixed in cbc28c0d7 (badScanlinePng)
- [P3] Resize caches never shrink, extensions/web/identity.ts:96-124: no change: task scope did not ask for a bound
- [P3] Per-request read, inflate and hash, extensions/web/identity.ts:183-186: no change: cost of the next-request behavior
Decisions: user chose an averaging filter on card 2462.

Review follow-up, #247584, range 883b568cb..7cd5a6dd0: NEEDS CHANGES
- [P2] Averaging loop reads past the source for some sizes (300 to 180), extensions/web/identity.ts:scaleToSquare: fixed in f4df7aa18 and proved by the failing regression test on 7cd5a6dd0
- [P3] Seven timeouts unexplained: fixed in f4df7aa18 (named in the commit message and verified as loop-induced)
- [P3] Colour is averaged without alpha weighting, extensions/web/identity.ts:scaleToSquare: no change: accepted as a known limit for this task
- Earlier P2 evidence and P3 decoder findings: verified fixed.

Review follow-up, #247584, range 7cd5a6dd0..f4df7aa18: APPROVED
- Whole range covered: 5af0359ca..f4df7aa18. Blocking findings: none. Non-blocking remaining: alpha fringe limit, unbounded resize caches, per-request file read/inflate/hash.
Decisions: none new.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-15T21:42:30Z

---

Landing audit #248746 checked f4df7aa: passed.
- Criterion 1: met. extensions/web/test/served-identity.test.ts 'serves the three manifest icons from a square app.icon in order' asserts the 192x192, 512x512 and 512x512 maskable entries in order. The tip commit f4df7aa18 records 15 served-identity tests passed and 28 identity tests passed.
- Criterion 2: met. served-identity.test.ts 'serves each manifest icon at its declared size with the source colours' uses a red-above-blue 64x64 source with no maskable key, and asserts 192x192, 512x512 and 512x512 PNGs with red at the top and blue at the bottom. The tip commit records the passing run.
- Criterion 3: met. served-identity.test.ts 'serves app.iconMaskable for the maskable icon and app.icon for the any icons' asserts red 192x192 and 512x512 any icons and a blue 512x512 maskable icon. app-identity.test.ts holds the same check. The tip commit records the passing run.
- Criterion 4: met. served-identity.test.ts 'serves the page favicon and apple-touch icons sized from app.icon' asserts the favicon link type is image/png, the favicon serves a 32x32 PNG and the apple-touch URL serves a 180x180 PNG. The tip commit records the passing run.
- Criterion 5: met. served-identity.test.ts 'falls back to app.icon for the maskable icon when app.iconMaskable is unusable' covers a blank path, a missing file, a non-PNG file, two undecodable PNGs, an outside path and an inside link to outside. Each maskable URL serves a red 512x512 PNG from app.icon.
- Criterion 6: met. served-identity.test.ts 'keeps the stock manifest and page links when only app.iconMaskable is usable' asserts the served manifest equals the stock file and the page links stay /favicon.svg and /icons/icon-180.png. app-identity.test.ts holds the same check.
- Criterion 7: met. served-identity.test.ts 'keeps the stock icons when an app.icon PNG cannot decode' uses undecodablePng and badScanlinePng, and asserts the served manifest equals the stock manifest. The tip commit records the passing run.
- Criterion 8: met. served-identity.test.ts 'scales a non-square icon to fit and centres it on a transparent square' uses a 96x48 red-left blue-right source, and asserts transparent rows above and below and the red left half and blue right half in the middle row.
- Criterion 9: met. served-identity.test.ts 'serves an edited source icon on the next request without a restart' reads the icon, rewrites the source in blue, and asserts the next request serves the new pixel. The tip commit records the passing run.
- Criterion 10: met. The stock and app.name tests in app-identity.test.ts are absent from the diff, so they pass unchanged; the served-identity counterparts also pass. The served-identity stock test only replaces an inline readFile with a helper that reads the same stock manifest. The tip commit records the passing run on all three identity test files.
- Criterion 11: met. read docs/settings.md and extensions/web/README.md at the tip. Both state that app.iconMaskable is a project PNG path, applies only once the project is chosen, and falls back to app.icon when unset or unusable. Both list the 192x192 and 512x512 any icons, the maskable fallback, the 32x32 favicon and the 180x180 apple-touch icon, and the inside-project validation of both paths. The old single-icon and read-from-file-size sentences are removed.
- Criterion 12: met. The Review sections of #247584 cover ranges 5af0359ca..883b568cb, 883b568cb..7cd5a6dd0 and 7cd5a6dd0..f4df7aa18, which end at the tip. The two P2 findings are fixed in cbc28c0d7 and f4df7aa18, both inside ulti-agent-main..tip, and the last review approves the tip. The P3 entries have results with reasons.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 1acf963fdc939530cd58a9ff806e95576de8a1a2 on ulti-agent-main (#24069), 5 commits.

The branch serves a full icon set when app.icon is set: 192×192 and 512×512 any manifest icons, a 512×512 maskable icon from app.iconMaskable or app.icon, a 32×32 favicon and a 180×180 apple-touch icon. The identity module and bundle handler scale the PNGs with an averaging filter, cache the resized bytes by source content, and validate both paths inside the project. Fast tests in extensions/web/test/ prove criteria 1 to 10, both docs describe the keys, and a recorded review covers the tip f4df7aa18 with no blocking finding left. Limits remain: the resize cache has no size bound, the averaging filter does not weight colour by alpha, and the installed-app manifest check stays a manual post-landing check. No landing or push has happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->
