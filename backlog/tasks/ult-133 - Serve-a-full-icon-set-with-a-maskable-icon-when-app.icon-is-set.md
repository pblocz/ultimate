---
id: ULT-133
title: Serve a full icon set with a maskable icon when app.icon is set
status: To refine
assignee: []
created_date: '2026-12-15T02:38:11Z'
updated_date: '2026-12-15T13:56:44Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #240221. Scope decision, user: a project gets an optional second settings key `app.iconMaskable` that names a PNG for the maskable manifest entry, and the extension falls back to the resized `app.icon` picture for the maskable entry when that key is unset. Rejected: one `app.icon` file for every role, because the PWA guidance advises against one image for both roles; no maskable entry when the key is unset, because a one-file project would keep the Android fallback; and making a padded maskable copy from `app.icon`, because transparent or rounded artwork on a solid tile can look wrong. Sources checked with the decision: web.dev "Adaptive icon support in PWAs with maskable icons" (safe zone radius 40 percent of the width, opaque full-bleed image, do not use one icon as both `any` and `maskable`), MDN "Define your app icons" (safe-zone diameter 80 percent, opaque background, generate sizes from one large image), `@vite-pwa/assets-generator` (one source image, maskable made by padding on a background colour; issue #51 asks for a separate maskable image) and `vite-plugin-favicons-inject` (`manifestMaskable` takes a second file).

Refinement in progress, #240221. Independent refinement-review findings resolved as draft fixes (not user decisions). Finding 1, icon URLs and the old `/app-icon.png`: fixed in Approach and criterion 1. The Approach now states that each icon entry and page link points at its own URL, the identity path check covers every icon URL, and `/app-icon.png` is no longer served when `app.icon` is set. The implementation rewrites the identity tests that hold the one-entry contract; they are inside `extensions/web/`, which the Files list names. Finding 2, the resize cache: fixed by adding criterion 9. An edited source icon must show on the next request without a restart, so a wrong cache key fails the check. Finding 3, an undecodable PNG: fixed in the Approach (a PNG the chunk check accepts but the decoder rejects counts as unusable) and in criteria 5 and 7. Finding 4, type declarations for `pngjs`: fixed in the Files list and Approach. `@types/pngjs` joins `package.json` and `pnpm-lock.yaml` as a dev dependency; the network and pnpm store are available. Finding 5, criterion 6 passing on the base revision: no change. It guards preserved behavior, and the same test passing before the change is its correct shape. Excess detail: the apple-touch link's `type="image/png"` claim is removed from the Approach and criterion 4, because the stock link has no `type`; the favicon keeps it. The repeated three-entry shape, 32/180 sizes and pngjs entries are removed from Choices I made and stay in the Outcome and Approach. Criterion 9 (docs) now names the current false sentences in `docs/settings.md` and `extensions/web/README.md`. No design document becomes false.
<!-- SECTION:NOTES:END -->
