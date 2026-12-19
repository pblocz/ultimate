---
id: ULT-177
title: The Thread and Branch composer modes block attached images
status: To refine
assignee: []
created_date: '2026-12-19T16:02:11Z'
updated_date: '2026-12-19T16:50:50Z'
labels:
  - ui
  - threads
  - lineage
milestone: m-6
dependencies: []
type: bug
ordinal: 212000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "Create a bug on why threads and branch pull blocks images and start a refinement". Screenshot on a phone: the Thread pill is selected in @ultimate's composer and the draft holds one image. Send refuses it with the red text "Images stay here: remove them to send elsew…".

Cause: in `web/src/app/composer.tsx`, `send()` checks `if (target && images.length)` and sets the error "Images stay here: remove them to send elsewhere". `target` is `legacy ?? mode`, so the check applies to every composer mode: Thread, Branch and New. The destinations have no image input: `ComposerMode.send` is `(text: string) => Promise<unknown>` (`web/src/sdk/types.ts`); the `threads` start action takes `{at?, text?}` (`extensions/threads/refs.ts`); the `lineage` `startBranch` action takes `{text, starter?, path?, title?, isolated?, settings?, family?, thinkingLevel?}` (`extensions/lineage/refs.ts`). Thread mode sets `files: true`, so files go along as their paths, but images stay in the draft. The `branch` tool does accept images (`extensions/lineage/branch.ts`).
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
Refinement in progress, #322893. Decision (user, message 3163): Change the composer mode rule so attached images go along with a mode send. The user said: "Change the rule: images go along" and "The rule does not make sense, already agent can use branch tool and start a branch with images". Thread and Branch carry the draft's attached images with the new conversation's first message. `docs/extensions/renderers.md` and the `ComposerMode` contract change from "Inline images never go along" to an opt-in, as `files` already is a flag on the mode.

Refinement in progress, #322893. Decision (user, message 3174): New mode also carries attached images into the fresh conversation's first message, after it clears the current conversation. The user asked: "Why would we not just enable to all? Is there any reason to keep the exception?" No reason to keep a per-mode exception exists: all three offered modes (New, Thread, Branch) carry images, so the `ComposerMode` contract always gives `send` the draft's images as a second argument, with no per-mode opt-in flag. The only target that stays text-only is a legacy `ComposerRedirect` (`ComposerTarget`), which takes `send(text)` and has no user in the repository today; draft fix [agent, not a user decision]: its refusal of images stays as a non-goal.

Refinement in progress, #322893. Decision (user, message 3188): A Thread or Branch send uploads each attached image first and passes references, as Normal does, so all modes carry up to 20 images. The composer uploads each attached image in its own request once (reusing the staged reference on a retry, as Normal does) and gives the chosen mode's send the returned references. New submits the references to the fresh conversation. The Thread and Branch actions receive the references; the web action route resolves them with the existing staged upload store and consumes them on success (keeping them on failure), as the submit route does. This replaces the earlier draft approach of base64 image bytes in the action arguments. The action request and action context gain the image references.
<!-- SECTION:NOTES:END -->
