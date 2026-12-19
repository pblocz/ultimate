---
id: ULT-177
title: The Thread and Branch composer modes block attached images
status: Done
assignee: []
created_date: '2026-12-19T16:02:11Z'
updated_date: '2026-12-19T18:57:27Z'
labels:
  - ui
  - threads
  - lineage
milestone: m-6
dependencies: []
type: epic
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

The composer's mode switch sends the draft elsewhere: New starts a fresh conversation, Thread starts a thread of the source conversation, and Branch starts a branch. When the draft holds an attached image, Send refuses it in every mode with the red text `Images stay here: remove them to send elsewhere`, and the image stays in the draft. The user reported it on a phone with the Thread pill selected and one attached image.

**Why:** The user's words: "Create a bug on why threads and branch pull blocks images and start a refinement". Success: with the New, Thread or Branch pill chosen, Send carries the draft's attached images with the text into the conversation the mode starts. The modes have no reason to refuse them: the `branch` tool already starts a branch with images.

### Outcome

With the New, Thread or Branch pill chosen, Send uploads each attached image once and gives the references to the mode, so New, Thread and Branch carry the images into the new conversation's first message, up to the same 20 images Normal mode allows.

### Children

In order. Each child can land and work alone.

1. ULT-177.1 Let an extension action carry staged image references: the web action route resolves staged image references with the existing upload store, gives the resolved images to the action, and consumes the references on success. Lands alone; no visible change until a caller sends references.
2. ULT-177.2 The composer modes carry attached images: the composer uploads each attached image once and gives the chosen mode's send the references; `ComposerMode.send` takes them, and New, Thread and Branch carry the images with the text into the new conversation's first message. Waits on ULT-177.1.

**Why this cut:** The work spans two concerns with different owners. The core action transport is a reusable action capability in `shared/`, `server/`, `extensions/web/` and the SDK action call; the composer modes are a contract change across `web/` and the `threads`, `lineage` and `agent` extensions. ULT-177.1 lands and works alone with its own tests, and ULT-177.2 builds on it; one task would mix a core protocol change with three extension UI changes.

### Non-goals

- Do not carry attached files with the Branch or New modes: their refusal of files stays, and Thread keeps sending files as paths.
- Do not change a legacy `ComposerRedirect` target: its `send(text)` takes text only, and its refusal of images stays. No extension in the repository uses it today.
- Do not allow an image-only Branch start: a branch start still needs text for its intent and title.
- Do not change how a thread or branch transcript renders images, or store images as files (ULT-166 owns the file store).
- Do not change New's behavior after a successful clear followed by a failed submit: a retry clears again, as the earlier New task recorded.

### Decisions

1. The composer mode rule: the attached images go along with every offered mode (New, Thread, Branch); the documented rule "Inline images never go along" changes. [user]
2. Transport: each attached image uploads first and the mode passes references, as Normal does, so all modes carry up to 20 images within the 12 MiB action request body limit. Rejected: base64 image bytes in the action arguments, because about five full-size images fail with `Request too large`; rejected: capping Thread and Branch at what fits one request, because it gives a different limit from Normal and New. [user]
3. Split: the work is two tasks, the action transport first and the composer modes second, which depends on it. [user]
4. Rejected alternatives checked by the Sol surveyor: create the destination conversation first and submit from the browser, because a failed submit leaves an empty thread and Branch would lose its durable first input and the admission before the start returns that Backlog and Project Git rely on; a web-extension upload service or references inside the action arguments, because handlers would depend on the optional web extension or the route would know each action's argument fields, and resolved bytes would enter the traced arguments; reuse the attachments or messages image paths, because they give host paths or stored-history references, not images from an unsent draft.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #322893. Decision (user, message 3163): Change the composer mode rule so attached images go along with a mode send. The user said: "Change the rule: images go along" and "The rule does not make sense, already agent can use branch tool and start a branch with images". Thread and Branch carry the draft's attached images with the new conversation's first message. `docs/extensions/renderers.md` and the `ComposerMode` contract change from "Inline images never go along" to an opt-in, as `files` already is a flag on the mode.

Refinement in progress, #322893. Decision (user, message 3174): New mode also carries attached images into the fresh conversation's first message, after it clears the current conversation. The user asked: "Why would we not just enable to all? Is there any reason to keep the exception?" No reason to keep a per-mode exception exists: all three offered modes (New, Thread, Branch) carry images, so the `ComposerMode` contract always gives `send` the draft's images as a second argument, with no per-mode opt-in flag. The only target that stays text-only is a legacy `ComposerRedirect` (`ComposerTarget`), which takes `send(text)` and has no user in the repository today; draft fix [agent, not a user decision]: its refusal of images stays as a non-goal.

Refinement in progress, #322893. Decision (user, message 3188): A Thread or Branch send uploads each attached image first and passes references, as Normal does, so all modes carry up to 20 images. The composer uploads each attached image in its own request once (reusing the staged reference on a retry, as Normal does) and gives the chosen mode's send the returned references. New submits the references to the fresh conversation. The Thread and Branch actions receive the references; the web action route resolves them with the existing staged upload store and consumes them on success (keeping them on failure), as the submit route does. This replaces the earlier draft approach of base64 image bytes in the action arguments. The action request and action context gain the image references.

Refinement in progress, #322893. Survey (Sol family subagent, read-only, at user request in message 3197) reviewed the approach chosen in message 3188. Verdict: keep staged image references in the action request for Thread and Branch, and keep New on api.submit; the proposed action-reference transport is the smallest coherent change. No simpler alternative was found. Checked and rejected: creating the destination conversation first and submitting from the browser (leaves an empty thread on failure; Branch would lose the durable first input and the guarantee that startBranch admits it before returning, which Backlog and Project Git rely on); a web-extension service or references inside action args (couples handlers to the optional web extension or makes the route know arg shapes; resolved bytes would enter traced args); reusing attachments (host file paths) or messages images (stored entries only). Survey details to fold into the draft: share the submit route reference parser and resolver; refuse a malformed list or more than 20 references before reading staged files; consume references after action success; store resolved images (not expiring references) in the durable threads.start and lineage.prompt task inputs; use the same content builder and lineage:prompt id for the branch action immediate submit and the task; reuse the submit model image-limit admission policy for Thread and Branch against the destination model before the fork commits; for New, submit when there is text or an image, and keep today's clear-then-submit retry behavior as a non-goal. Survey recommends the two-task split.

Draft 1 (unapproved), #322893

### Problem

The composer's mode switch sends the draft elsewhere: New starts a fresh conversation, Thread starts a thread of the source conversation, and Branch starts a branch. When the draft holds an attached image, Send refuses it in every mode with the red text `Images stay here: remove them to send elsewhere`, and the image stays in the draft. The user reported it on a phone with the Thread pill selected and one attached image.

**Why:** The user's words: "Create a bug on why threads and branch pull blocks images and start a refinement". Success: with the New, Thread or Branch pill chosen, Send carries the draft's attached images with the text into the conversation the mode starts. The modes have no reason to refuse them: the `branch` tool already starts a branch with images.

### Outcome

With the New, Thread or Branch pill chosen, Send uploads each attached image once and gives the references to the mode, so New, Thread and Branch carry the images into the new conversation's first message, up to the same 20 images Normal mode allows.

### Children

In order. Each child can land and work alone.

1. Let an extension action carry staged image references: the web action route resolves staged image references with the existing upload store, gives the resolved images to the action, and consumes the references on success. Lands alone; no visible change until a caller sends references.
2. The composer modes carry attached images: the composer uploads each attached image once and gives the chosen mode's send the references; `ComposerMode.send` takes them, and New, Thread and Branch carry the images with the text into the new conversation's first message. Waits on child 1.

**Why this cut:** The work spans two concerns with different owners. The core action transport is a reusable action capability in `shared/`, `server/`, `extensions/web/` and the SDK action call; the composer modes are a contract change across `web/` and the `threads`, `lineage` and `agent` extensions. Child 1 lands and works alone with its own tests, and child 2 builds on it; one task would mix a core protocol change with three extension UI changes.

### Non-goals

- Do not carry attached files with the Branch or New modes: their refusal of files stays, and Thread keeps sending files as paths.
- Do not change a legacy `ComposerRedirect` target: its `send(text)` takes text only, and its refusal of images stays. No extension in the repository uses it today.
- Do not allow an image-only Branch start: a branch start still needs text for its intent and title.
- Do not change how a thread or branch transcript renders images, or store images as files (ULT-166 owns the file store).
- Do not change New's behavior after a successful clear followed by a failed submit: a retry clears again, as the earlier New task recorded.

### Decisions

1. The composer mode rule: the attached images go along with every offered mode (New, Thread, Branch); the documented rule "Inline images never go along" changes. [user]
2. Transport: each attached image uploads first and the mode passes references, as Normal does, so all modes carry up to 20 images within the 12 MiB action request body limit. Rejected: base64 image bytes in the action arguments, because about five full-size images fail with `Request too large`; rejected: capping Thread and Branch at what fits one request, because it gives a different limit from Normal and New. [user]
3. Split: the work is two tasks, the action transport first and the composer modes second, which depends on it. [user]
4. Rejected alternatives checked by the Sol surveyor: create the destination conversation first and submit from the browser, because a failed submit leaves an empty thread and Branch would lose its durable first input and the admission before the start returns that Backlog and Project Git rely on; a web-extension upload service or references inside the action arguments, because handlers would depend on the optional web extension or the route would know each action's argument fields, and resolved bytes would enter the traced arguments; reuse the attachments or messages image paths, because they give host paths or stored-history references, not images from an unsent draft.

### Documentation check

- The composer mode rule (child 2): `docs/extensions/renderers.md` and the `ComposerMode` comment in `web/src/sdk/types.ts` change with child 2 and get a criterion there.
- The action image-reference API (child 1): `docs/extensions/actions.md` and `docs/extensions/sdk.md` change with child 1 and get a criterion there.
- The extension behavior (child 2): `extensions/threads/README.md`, `extensions/lineage/README.md` and `extensions/agent/README.md` change with child 2 and get a criterion there.
- No new named pattern or changed pattern rule in `docs/architecture/patterns.md`; the transport reuses the staged upload reference pattern of `submit`.
- An epic has no criteria, so the independent refinement review is skipped; each child gets its own review in its own refinement.

Approved by the user on 2026-12-19 in #322893. Draft label: `Draft 1 (unapproved), #322893` (epic plan; the user chose Approve and refine the first child here).

Children: ULT-177.1 "Let an extension action carry staged image references" (first); ULT-177.2 "The composer modes carry attached images" (waits on ULT-177.1).

Rejected: create the destination conversation first and submit from the browser, because a failed submit leaves an empty thread and Branch would lose its durable first input and the admission before the start returns that Backlog and Project Git rely on.
Rejected: a web-extension upload service for the action transport, because the handlers would depend on the optional web extension and clean up uploads themselves.
Rejected: references inside the action arguments, because the action route would know each action's argument fields, and resolved bytes would enter the traced arguments.
Rejected: base64 image bytes in the action arguments, because the composer allows up to 20 images of 2 MiB and an action request body is 12 MiB, so about five full-size images fail with `Request too large`.
Rejected: capping Thread and Branch at what fits one action request, because it gives a different limit from Normal and New.
Rejected: reusing the attachments or messages image paths, because they give host paths or stored-history references, not images from an unsent draft.

Refinement review: skipped for an epic, which has no acceptance criteria; each child gets its own refinement review. Documentation check: `docs/extensions/actions.md` and `docs/extensions/sdk.md` go with ULT-177.1; `docs/extensions/renderers.md`, `web/src/sdk/types.ts` and the threads, lineage and agent READMEs go with ULT-177.2; no pattern rule changes.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed by the user's decision on 19 December 2026. Both child tasks landed on ulti-agent-main in #24069: ULT-177.1 "Let an extension action carry staged image references" landed as 3f365cd (commits 9793e9f84 and 80f8f323b), and ULT-177.2 "The composer modes carry attached images" landed as 00cc255 (commit 4a8dda29e). No child remains open. ULT-164, "Close an epic when its last child closes", is not implemented, so the epic closed by hand.
<!-- SECTION:FINAL_SUMMARY:END -->
