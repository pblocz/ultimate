---
id: ULT-165
title: Upload each image separately and fit model requests to model image limits
status: Done
assignee: []
created_date: '2026-12-18T14:35:54Z'
updated_date: '2026-12-18T22:05:28Z'
labels: []
dependencies: []
ordinal: 199000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "there seems to be a limit on four attachments or at least four images on a message. Is there a reason for that?" ... "Okay, let's create a task to find an alternative way because this is really not good."

Facts (18 December 2026):
- `shared/protocol.ts` sets `maxImages = 4` and `maxImageBytes = 2 MiB`. The limit applies to inline images on one message: the composer submit (`web/src/components/image-paste.tsx` and `server/conversation-host.ts`), messages between conversations (`extensions/messages/images.ts`) and Telegram image messages (`extensions/telegram/server.ts`).
- The composer shrinks images over 2 MiB or 2000 px before attaching them (`web/src/components/image-resize.ts`). Once four are attached, more are refused with `Attach up to 4 images.`.
- Uploaded files through `extensions/attachments` are a separate path: the file is uploaded to the host and its path is sent in the text. No count limit, 8 MB per file.
- The limit comes from commit `98c67b531` (12 October 2026, pasted screenshots). Images travel base64 inside the submit request, and the web route caps the submit body at 12 MiB. Four 2 MiB images are about 10.7 MiB in base64 and fit; a fifth would exceed the body limit; the same 12 MiB limit covers extension actions such as voice recordings.
- The limit is not a setting. `docs/extensions/channel-host.md` states the channel contract with four images.

The task is for the refinement to find an alternative way to carry more images or attachments on a message without the hard four-image cap.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The composer accepts up to 20 images and refuses the 21st with `Attach up to 20 images.`. Check: one fast test over the composer attach flow with 21 images: 20 attach and the error is `Attach up to 20 images.`.
- [x] #2 On Send, the composer uploads each image in its own request and the submit carries references, not image bytes. Check: one fast composer test with three images: the test sees three upload requests, one submit request, and a submit body with three references and no image data.
- [x] #3 The web route resolves upload references and stores the image blocks. Check: one fast test over the web routes uploads five 2 MiB images one at a time (about 13.4 MiB in base64, over the old 12 MiB submit body limit), submits their five references, and finds five Pi image blocks in order in the stored entry.
- [x] #4 An unsupported image type or malformed base64 is refused with the existing validation error, and an image over 2 MiB decoded is refused with `Image exceeds 2 MiB`; no message is stored. Check: one fast test over the upload and submit path with each bad input.
- [x] #5 A staged reference works for a retry after a failed submit, is removed after a successful submit, and is refused once expired. Check: one fast test over the upload and submit path: a failed submit keeps the reference for a retry, a successful submit consumes it, and an expired reference fails with an error and stores no message.
- [x] #6 An image-only message and a text-plus-image message still store the same Pi blocks in order and keep them after the server reopens. Check: one fast test over the upload and submit path with both message shapes and a reopened harness.
- [x] #7 `/skill:` expansion and images queued as steer or follow-up keep their Pi image blocks. Check: the existing fast tests for skill expansion with an image and for queued steer and follow-up, updated to the upload-then-submit path, pass.
- [x] #8 A failed upload or a failed submit keeps the draft's text and images and shows the error. Check: one fast composer test for each failure: the text, images and error remain in the draft.
- [x] #9 The channel host accepts 20 images and refuses 21 with `At most 20 images`. Check: one fast test over the channel host submit: 20 images are accepted with image blocks and 21 are rejected with `At most 20 images`.
- [x] #10 Image forwarding, `ask_user` and branch first messages allow an entry with 20 images and refuse 21 with `images: entry <id> has 21 images; at most 20 go along`. Check: fast tests over message forwarding, `ask_user` images and branch start: 20 images succeed and 21 are refused with that text.
- [x] #11 Telegram takes up to 20 photos from one message and skips later photos. Check: one fast test of Telegram's photo selection with 21 image attachments returns 20 images and skips the rest.
- [x] #12 A request over the model's `maxPerRequest` replaces the oldest image blocks with `[Earlier image omitted]` in that request copy until the count fits, keeps the newest images, and leaves the stored entry with every image. Check: one fast test over the budget policy with a count limit: the request has the exact oldest images replaced and the newest kept, and the history entry keeps all images.
- [x] #13 A request over the model's `maxRequestBytes` replaces the oldest image blocks until the serialized `messages` fit the limit, keeps the newest images, and leaves the stored entry with every image. When the text alone already exceeds the limit, every image is replaced and the provider call continues unchanged. Check: one fast test over the budget policy with a byte limit: the serialized messages fit the limit and the newest images remain; a text-only over-limit request has every image replaced.
- [x] #14 The cut moves in batches: when a request first exceeds the model's image count by one image, more than one oldest image is replaced, and adding one newer image does not replace another older image. Check: one fast test over the policy with a count limit: the first over-limit request replaces more than one oldest image, and one new image leaves that replaced set unchanged.
- [x] #15 Images in tool results count toward the budget. Check: one fast test over the policy with an old tool-result image and a newer user image: the old tool-result image becomes `[Earlier image omitted]` and the newer user image stays.
- [x] #16 The core budget policy runs on a real generation request. Check: one fast harness test with the policy installed, a model that has `inputLimits` and a history with images: the captured provider request contains `[Earlier image omitted]` for the oldest images and fits the limit, and the stored entry keeps every image.
- [x] #17 A submit whose own images exceed the model's `inputLimits` is refused before storage with an error naming the model's limit, and no model request runs. Check: fast tests over submit for each of `maxPerMessage`, `maxPerRequest` and `maxRequestBytes` separately: the submit fails with the limit error, no entry is written, and the faux model receives no request.
- [x] #18 A model without `inputLimits` keeps every image unchanged in its request. Check: one fast test over the policy with a model that has no `inputLimits`: the messages come back unchanged.
- [x] #19 The documents state the changed contract and policy. Check: read `docs/extensions/channel-host.md`, `extensions/telegram/README.md` and `docs/architecture/core-and-extensions.md`: the first says up to 20 images, the second says up to 20 images, and the third states that message entries keep the Pi image blocks and a core generation policy fits request copies to the selected model's `inputLimits`, with the reason.
- [x] #20 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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
## Problem

A message can carry at most four images. All images ride inside the JSON body of one web submit request. `extensions/web/routes.ts` caps that body at 12 MiB, and four 2 MiB images already take about 10.7 MiB in base64. The composer refuses the fifth image with `Attach up to 4 images.`. The channel host, image forwarding, `ask_user`, branch first messages and Telegram use the same `maxImages = 4`.

Pi's model data carries per-model image limits (`maxPerMessage`, `maxPerRequest`, `maxRequestBytes` in `inputLimits.images` and `inputLimits.maxRequestBytes`), but Ultimate reads none of them. A long history can therefore send more images or bytes than the selected model accepts.

**Why:** User: "there seems to be a limit on four attachments or at least four images on a message. Is there a reason for that?" and "Okay, let's create a task to find an alternative way because this is really not good." Success: a message carries up to 20 images, image bytes no longer share the submit body limit, and each conversation generation request stays within the selected model's image limits.

## Outcome

A message carries up to 20 images, each uploaded in its own request, and every conversation generation request replaces old images with text in that request only to stay within the model's image limits.

## Approach

- **Upload transport:** the composer uploads each attached image in its own request when Send runs. The call is a core web-channel command in `extensions/web/routes.ts`, beside `/api/conversations/:id/submit`, exposed through the SDK like `api.submit`. Each upload returns a short-lived random reference. The submit request carries text and references only. The web route resolves the references into the existing `InputImage` list for `conversation-host`. `conversation-host` validates each image as today (supported MIME, canonical base64, 2 MiB decoded) and stores the same Pi `image` blocks in the entry. Channel adapters keep sending base64 images in process through the channel host contract.
- **Staged references:** an upload reference works only through the admitted web channel, lives 10 minutes, and is removed after a successful submit or on expiry. A failed submit keeps its references for retry. A server open clears old staged uploads.
- **Cap:** `maxImages = 20` in `shared/protocol.ts`. The composer refuses the 21st image with `Attach up to 20 images.`. The channel host refuses more than 20 with `At most 20 images`. Forwarding, `ask_user`, branch first messages and Telegram use 20.
- **Request budget:** a core generation policy, in `server/`, receives each `GenerationTask` request copy before the provider call. It reads the run's model from `AgentDoc` on the first request of the run and keeps that model in task memo for later requests of the same run. With the model's `inputLimits`, it replaces the oldest image blocks in the request copy with a text block `[Earlier image omitted]` until the request fits `maxPerRequest` and the serialized `messages` fit `maxRequestBytes`, keeping the newest images. The cut moves in batches of at least two images so one new image does not rewrite the cached prefix. Images in user messages and tool results count. Stored entries and the transcript keep every image. The provider remains the final check of the full request; if removing every image still leaves the request over a limit, the provider error shows as today. The policy covers `GenerationTask` requests only, not compaction or other model calls.
- **Fail fast:** a submit whose own images exceed the conversation model's `inputLimits` is refused before the message is stored: count against `maxPerMessage` and `maxPerRequest`, and serialized image bytes against `maxRequestBytes`. The error names the model's limit and no model call runs. The check uses the model selected at submit and runs in `conversation-host`, so web and channel submissions share it.
- **Docs:** `docs/extensions/channel-host.md` and `extensions/telegram/README.md` state the cap of 20 images. `docs/architecture/core-and-extensions.md` states the core image-budget policy and its reason.

## Scope

**Size:** one branch.

**Non-goals:**
- Do not move images from message entries to a file store, add a replay window, or serve stored images from disk. ULT-166 owns that long-term design.
- Do not change how drafts persist images across a reload; `maxStoredImageChars` and inline draft storage stay.
- Do not change the 2 MiB per-image limit, the 2000 px browser resize, the supported image types, or the 12 MiB action body limit.
- Do not add a per-message byte total; the app-side guard is 20 images.
- Do not merge Telegram albums into one message.
- Do not apply the image budget to compaction, summary or other model calls outside `GenerationTask`.

**Files:**
- `shared/protocol.ts`: `maxImages` and the web submit image reference type.
- `web/`: composer upload-before-submit, the SDK upload command, upload failure handling, submit references.
- `server/`: submit validation with the model limit and the core request-budget policy.
- `extensions/web/`: image upload route, submit resolution, route body limits, staged upload cleanup.
- `extensions/messages/`: forwarding image limit and its README if it names a number.
- `extensions/telegram/`: photo limit, photo selection helper and README.
- `docs/extensions/channel-host.md`: channel image contract.
- `docs/architecture/core-and-extensions.md`: the image-budget policy and its reason.

## Decisions

1. Direction: staged image upload plus a request-time `inputLimits` budget (Option D). ULT-166 is the epic for Option A, the long-term fix. [user]
2. App-side per-message guard: 20 images. [user]
3. History over the model's image budget: replace the oldest history images with text in that request only, moving the cut in batches; a new message whose own images exceed the budget stops with an error before the provider call. [user]
4. Upload transport: a core web-channel command beside `submit`, reached through the SDK, not an extension action. [user]

## Choices I made

- Upload each image when Send runs, not when it is attached. Drafts keep their current inline storage and reload behavior.
- Keep the same Pi image blocks in entries, so transcript previews, forwarding, question cards, branch first messages and Telegram stay as today.
- Replace each omitted image block with a text block reading `[Earlier image omitted]`.
- Keep the budget policy in the core so every conversation gets it; the implementation chooses how the hook is installed.
- Treat `maxRequestBytes` against the serialized `messages` the hook receives, and let the provider be the final check of the full request.
- A staged upload reference lives 10 minutes, is consumed by a successful submit, stays for retry after a failed submit, and is cleared on expiry or server open.
- Capture the run's model from `AgentDoc` on its first request in task memo, so a model change during an active run applies on the next run.
- Do the fail-fast check at submit in `conversation-host` against the model selected then; the request hook never throws to stop a request.
- State the core image-budget policy and its reason in `docs/architecture/core-and-extensions.md`.
- The work spans `shared/`, `web/`, `server/` and three extensions (more than three modules). It stays one task because the user chose Option D as one minimal-change task and put only the long-term Option A work in the ULT-166 epic.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #306028

Research for ULT-165, requested by the user: upstream latest, other agents and gateways, and a review by an Opus 5.5 subagent of the options.

- Upstream `HazAT/ultimate` `main` (18 Dec 2026) still sets `maxImages = 4` in `shared/protocol.ts` and `server/api.ts`, with the 12 MB media body limit. No open PR or issue changes it. Its attachments extension uploads files up to 8 MB, and a `GenerationTask.beforeRequest` hook reads audio files from the attachments folder into native audio parts for models that accept audio; the message keeps only the path.
- Pi 1.9.0 has no per-message image count. `pi-ai` model data carries `inputLimits.images` (`maxPerMessage`, `maxPerRequest`, `maxRequestBytes`): Anthropic 100/600 images and 32 MiB request, Google 3600 and 20 MiB, OpenAI 1500 and 512 MiB, Bedrock `maxPerMessage` 20. `pi-durable` `tools/image-processor.js` reads only `inputLimits.images.resize`, and Ultimate reads no `inputLimits`.
- Peers: Hermes Agent stores images by SHA-256 under `native-inputs/<sha256>/` with text rows naming the path, builds data-URL parts at request time, replays a few recent images (default 3) in batches for prompt-cache stability, retires old tool-result screenshots at provider limits (20 images if any image is over 2000 px, else 100; 24 MB image budget), and shrinks images after a provider 413. Nanobot streams uploads to `/api/attachments` (default 4 per message, 6 MiB per file, 24 MiB total), stores data URLs at `data/session-images/<sha256>` with `image_attachment` references, and reloads them at request time. Codex stores images content-addressed in SQLite; Open WebUI stores file links and converts them at request time; Cline and Roo Code allow 20 images per message; Goose allows 10; OpenCode uses `uri` attachments (`file://` or `data:`) with image normalization and no count cap.
- Opus 5.5 subagent review (`anthropic/claude-opus-5-5`, 18 Dec 2026): Option B removes the cap and is safe for previews and forwarding, but the four-image cap was also an accidental guard against provider limits. Option A is the right long-term design but an epic (storage, previews, forwarding, question cards, Telegram, retention, replay). Option C rejected: it keeps a cap, does not fix the draft storage limit (`maxStoredImageChars = 2_000_000` in `web/src/app/draft-images.ts`, about 1.5 MiB of images), and adds no provider guard. Proposed Option D: staged upload through an attachments-style upload action (one image per request, submit names uploads; server stores the same Pi image blocks, so existing previews, forwarding, question cards and Telegram stay), plus a `GenerationTask.beforeRequest` hook that fits images to the model's `inputLimits` (drop oldest images to a text placeholder in batches, fail fast when the new message alone exceeds the budget), and replace the fixed `maxImages` with a sanity cap or a byte total in the channel contract, forwarding and Telegram. Telegram albums are not merged today: each photo is a separate message, so the count cap barely affects Telegram.
- Open user decisions for Option D: the new per-message guard (no count cap, a sanity cap such as 20, or a byte total); the history-over-budget rule (drop oldest images with a placeholder or stop the turn with an error); whether D is one task or an epic (staged upload first, request budget second); whether Telegram album merging joins the work.

Refinement in progress, #306028

- The investigation requested by the user is recorded as backlog doc-4: `backlog/docs/investigations/doc-4 - Images-on-a-message-the-four-image-limit-and-alternatives.md` (commit `aee0bf413` in `/repo/src`). It holds the current code facts, upstream latest, Pi `inputLimits`, provider documentation, Hermes, Nanobot, the other agents, the options and the Opus 5.5 subagent review and results.
- User direction (18 Dec 2026, #306028): do Option D first as the minimal change, and create an epic for Option D. The exact scope of the minimal change and which task is the epic are not settled yet.

Refinement in progress, #306028

- User clarification (18 Dec 2026, #306028): the epic is for Option A, the long-term fix. Created ULT-166, type `epic`, "Store message images as files and load them at request time", with the Option A outcome and links to ULT-165 and doc-4. ULT-165 remains the task for the minimal change, Option D (staged image upload plus request-time `inputLimits` budget).
- Still open for ULT-165 before the draft: the per-message image guard (no count cap with a byte total, a count cap such as 20, or no guard beyond the model budget), and the history-over-budget rule (replace the oldest images with text or stop the turn).

Refinement in progress, #306028

- Decision (user, 18 Dec 2026, #306028): the app-side per-message image guard becomes a sanity cap of 20 images. It replaces `maxImages = 4` in the composer, the channel host contract, forwarding and Telegram. Each image stays at 2 MiB. The request-time `inputLimits` budget still drops older history images and fails fast when a new message exceeds the model's limit.

Refinement in progress, #306028

- Decision (user, 18 Dec 2026, #306028): when a model request would exceed the model's `inputLimits` because of images in earlier turns, the `beforeRequest` hook replaces the oldest history images with a short text placeholder in that request only, moving the cut in batches so the prompt-cache prefix stays stable. Stored entries and the transcript keep every image. A new message whose own images exceed the model's budget stops with an error before the provider call.

Refinement in progress, #306028

Independent refinement review of Draft 1 (`/home/node/refine/ULT-165/draft-1.md`) by the `refinement-review` subagent (model `openai-codex/gpt-6.1-terra`) returned 8 minor findings, 1 excess-detail finding and 7 questions.

Settled findings for Draft 2:
- The check for the separate uploads moves to the composer, and the route check keeps resolution and stored order (criterion 2 split).
- The failed-send check covers both upload and submit failures and asserts text, images and error (criterion 6).
- Forwarding, `ask_user` and branch first messages each get a check on the shared limit (criterion 8).
- Count and byte limits are tested separately, naming which oldest images disappear and which newest remain (criterion 9); each of `maxPerMessage`, `maxPerRequest` and `maxRequestBytes` gets its own fail-fast check with no stored input and no model request (criterion 12).
- One fast harness test runs a real generation request with the core budget policy installed (new criterion).
- Telegram photo selection gets a fast check for the cap of 20 (new criterion).
- `maxRequestBytes` is measured on the serialized `messages` the hook receives; the provider remains the final check of the full request. If removing every image still leaves the request over a limit, the provider error shows as today.
- A staged upload reference lives 10 minutes, is removed on a successful submit or expiry, and stays for retry after a failed submit.
- The budget hook takes the run's model from `AgentDoc` on the run's first request and keeps it in task memo for later requests of that run; a model change applies to the next run. The fail-fast check at submit uses the model selected then.
- The policy covers conversation generation requests (`GenerationTask`), not compaction or other model calls. The hook never throws to stop a request; the submit check is the fail-fast boundary.
- Excess detail removed: no required hook-installation analogy or internal placement in the task. Add `docs/architecture/core-and-extensions.md` to Files with a criterion for the core image-budget policy and its reason.
- Open design question to the user: the upload transport is a core web-channel `/api/*` command beside `submit`, or an extension action in a core-tier extension (the Action pattern in `docs/architecture/patterns.md`).

Refinement in progress, #306028

## Draft 2 (unapproved), #306028

# ULT-165 — Upload each image separately and fit model requests to model image limits

## Problem

A message can carry at most four images. All images ride inside the JSON body of one web submit request. `extensions/web/routes.ts` caps that body at 12 MiB, and four 2 MiB images already take about 10.7 MiB in base64. The composer refuses the fifth image with `Attach up to 4 images.`. The channel host, image forwarding, `ask_user`, branch first messages and Telegram use the same `maxImages = 4`.

Pi's model data carries per-model image limits (`maxPerMessage`, `maxPerRequest`, `maxRequestBytes` in `inputLimits.images` and `inputLimits.maxRequestBytes`), but Ultimate reads none of them. A long history can therefore send more images or bytes than the selected model accepts.

**Why:** User: "there seems to be a limit on four attachments or at least four images on a message. Is there a reason for that?" and "Okay, let's create a task to find an alternative way because this is really not good." Success: a message carries up to 20 images, image bytes no longer share the submit body limit, and each conversation generation request stays within the selected model's image limits.

## Outcome

A message carries up to 20 images, each uploaded in its own request, and every conversation generation request replaces old images with text in that request only to stay within the model's image limits.

## Approach

- **Upload transport:** the composer uploads each attached image in its own request when Send runs. The call is a core web-channel command in `extensions/web/routes.ts`, beside `/api/conversations/:id/submit`, exposed through the SDK like `api.submit`. Each upload returns a short-lived random reference. The submit request carries text and references only. The web route resolves the references into the existing `InputImage` list for `conversation-host`. `conversation-host` validates each image as today (supported MIME, canonical base64, 2 MiB decoded) and stores the same Pi `image` blocks in the entry. Channel adapters keep sending base64 images in process through the channel host contract.
- **Staged references:** an upload reference works only through the admitted web channel, lives 10 minutes, and is removed after a successful submit or on expiry. A failed submit keeps its references for retry. A server open clears old staged uploads.
- **Cap:** `maxImages = 20` in `shared/protocol.ts`. The composer refuses the 21st image with `Attach up to 20 images.`. The channel host refuses more than 20 with `At most 20 images`. Forwarding, `ask_user`, branch first messages and Telegram use 20.
- **Request budget:** a core generation policy, in `server/`, receives each `GenerationTask` request copy before the provider call. It reads the run's model from `AgentDoc` on the first request of the run and keeps that model in task memo for later requests of the same run. With the model's `inputLimits`, it replaces the oldest image blocks in the request copy with a text block `[Earlier image omitted]` until the request fits `maxPerRequest` and the serialized `messages` fit `maxRequestBytes`, keeping the newest images. The cut moves in batches of at least two images so one new image does not rewrite the cached prefix. Images in user messages and tool results count. Stored entries and the transcript keep every image. The provider remains the final check of the full request; if removing every image still leaves the request over a limit, the provider error shows as today. The policy covers `GenerationTask` requests only, not compaction or other model calls.
- **Fail fast:** a submit whose own images exceed the conversation model's `inputLimits` is refused before the message is stored: count against `maxPerMessage` and `maxPerRequest`, and serialized image bytes against `maxRequestBytes`. The error names the model's limit and no model call runs. The check uses the model selected at submit and runs in `conversation-host`, so web and channel submissions share it.
- **Docs:** `docs/extensions/channel-host.md` and `extensions/telegram/README.md` state the cap of 20 images. `docs/architecture/core-and-extensions.md` states the core image-budget policy and its reason.

## Scope

**Size:** one branch.

**Non-goals:**
- Do not move images from message entries to a file store, add a replay window, or serve stored images from disk. ULT-166 owns that long-term design.
- Do not change how drafts persist images across a reload; `maxStoredImageChars` and inline draft storage stay.
- Do not change the 2 MiB per-image limit, the 2000 px browser resize, the supported image types, or the 12 MiB action body limit.
- Do not add a per-message byte total; the app-side guard is 20 images.
- Do not merge Telegram albums into one message.
- Do not apply the image budget to compaction, summary or other model calls outside `GenerationTask`.

**Files:**
- `shared/protocol.ts`: `maxImages` and the web submit image reference type.
- `web/`: composer upload-before-submit, the SDK upload command, upload failure handling, submit references.
- `server/`: submit validation with the model limit and the core request-budget policy.
- `extensions/web/`: image upload route, submit resolution, route body limits, staged upload cleanup.
- `extensions/messages/`: forwarding image limit and its README if it names a number.
- `extensions/telegram/`: photo limit, photo selection helper and README.
- `docs/extensions/channel-host.md`: channel image contract.
- `docs/architecture/core-and-extensions.md`: the image-budget policy and its reason.

## Decisions

1. Direction: staged image upload plus a request-time `inputLimits` budget (Option D). ULT-166 is the epic for Option A, the long-term fix. [user]
2. App-side per-message guard: 20 images. [user]
3. History over the model's image budget: replace the oldest history images with text in that request only, moving the cut in batches; a new message whose own images exceed the budget stops with an error before the provider call. [user]
4. Upload transport: a core web-channel command beside `submit`, reached through the SDK, not an extension action. [user]

## Choices I made

- Upload each image when Send runs, not when it is attached. Drafts keep their current inline storage and reload behavior.
- Keep the same Pi image blocks in entries, so transcript previews, forwarding, question cards, branch first messages and Telegram stay as today.
- Replace each omitted image block with a text block reading `[Earlier image omitted]`.
- Keep the budget policy in the core so every conversation gets it; the implementation chooses how the hook is installed.
- Treat `maxRequestBytes` against the serialized `messages` the hook receives, and let the provider be the final check of the full request.
- A staged upload reference lives 10 minutes, is consumed by a successful submit, stays for retry after a failed submit, and is cleared on expiry or server open.
- Capture the run's model from `AgentDoc` on its first request in task memo, so a model change during an active run applies on the next run.
- Do the fail-fast check at submit in `conversation-host` against the model selected then; the request hook never throws to stop a request.
- State the core image-budget policy and its reason in `docs/architecture/core-and-extensions.md`.

## Acceptance criteria

1. The composer accepts up to 20 images and refuses the 21st with `Attach up to 20 images.`. Check: one fast test over the composer attach flow with 21 images: 20 attach and the error is `Attach up to 20 images.`.
2. On Send, the composer uploads each image in its own request and the submit carries references, not image bytes. Check: one fast composer test with three images: the test sees three upload requests, one submit request, and a submit body with three references and no image data.
3. The web route resolves upload references and stores the image blocks. Check: one fast test over the web routes uploads five 2 MiB images one at a time (about 13.4 MiB in base64, over the old 12 MiB submit body limit), submits their five references, and finds five Pi image blocks in order in the stored entry.
4. An unsupported image type or malformed base64 is refused with the existing validation error, and an image over 2 MiB decoded is refused with `Image exceeds 2 MiB`; no message is stored. Check: one fast test over the upload and submit path with each bad input.
5. A staged reference works for a retry after a failed submit, is removed after a successful submit, and is refused once expired. Check: one fast test over the upload and submit path: a failed submit keeps the reference for a retry, a successful submit consumes it, and an expired reference fails with an error and stores no message.
6. An image-only message and a text-plus-image message still store the same Pi blocks in order and keep them after the server reopens. Check: one fast test over the upload and submit path with both message shapes and a reopened harness.
7. `/skill:` expansion and images queued as steer or follow-up keep their Pi image blocks. Check: the existing fast tests for skill expansion with an image and for queued steer and follow-up, updated to the upload-then-submit path, pass.
8. A failed upload or a failed submit keeps the draft's text and images and shows the error. Check: one fast composer test for each failure: the text, images and error remain in the draft.
9. The channel host accepts 20 images and refuses 21 with `At most 20 images`. Check: one fast test over the channel host submit: 20 images are accepted with image blocks and 21 are rejected with `At most 20 images`.
10. Image forwarding, `ask_user` and branch first messages allow an entry with 20 images and refuse 21 with `images: entry <id> has 21 images; at most 20 go along`. Check: fast tests over message forwarding, `ask_user` images and branch start: 20 images succeed and 21 are refused with that text.
11. Telegram takes up to 20 photos from one message and skips later photos. Check: one fast test of Telegram's photo selection with 21 image attachments returns 20 images and skips the rest.
12. A request over the model's `maxPerRequest` replaces the oldest image blocks with `[Earlier image omitted]` in that request copy until the count fits, keeps the newest images, and leaves the stored entry with every image. Check: one fast test over the budget policy with a count limit: the request has the exact oldest images replaced and the newest kept, and the history entry keeps all images.
13. A request over the model's `maxRequestBytes` replaces the oldest image blocks until the serialized `messages` fit the limit, keeps the newest images, and leaves the stored entry with every image. When the text alone already exceeds the limit, every image is replaced and the provider call continues unchanged. Check: one fast test over the budget policy with a byte limit: the serialized messages fit the limit and the newest images remain; a text-only over-limit request has every image replaced.
14. The cut moves in batches: when a request first exceeds the model's image count by one image, more than one oldest image is replaced, and adding one newer image does not replace another older image. Check: one fast test over the policy with a count limit: the first over-limit request replaces more than one oldest image, and one new image leaves that replaced set unchanged.
15. Images in tool results count toward the budget. Check: one fast test over the policy with an old tool-result image and a newer user image: the old tool-result image becomes `[Earlier image omitted]` and the newer user image stays.
16. The core budget policy runs on a real generation request. Check: one fast harness test with the policy installed, a model that has `inputLimits` and a history with images: the captured provider request contains `[Earlier image omitted]` for the oldest images and fits the limit, and the stored entry keeps every image.
17. A submit whose own images exceed the model's `inputLimits` is refused before storage with an error naming the model's limit, and no model request runs. Check: fast tests over submit for each of `maxPerMessage`, `maxPerRequest` and `maxRequestBytes` separately: the submit fails with the limit error, no entry is written, and the faux model receives no request.
18. A model without `inputLimits` keeps every image unchanged in its request. Check: one fast test over the policy with a model that has no `inputLimits`: the messages come back unchanged.
19. The documents state the changed contract and policy. Check: read `docs/extensions/channel-host.md`, `extensions/telegram/README.md` and `docs/architecture/core-and-extensions.md`: the first says up to 20 images, the second says up to 20 images, and the third states that message entries keep the Pi image blocks and a core generation policy fits request copies to the selected model's `inputLimits`, with the reason.
20. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

## Refinement review

Independent review of Draft 1 by the `refinement-review` subagent (model `openai-codex/gpt-6.1-terra`), and how each finding moved into Draft 2.

### Evidence gaps
1. Criterion 2 could not prove the composer sends separate uploads or references. Fixed: Draft 2 splits it. Criterion 2 is a fast composer test that sees three upload requests, one submit request and a submit body with references and no image data; criterion 3 keeps the route test for resolving references and stored order.
2. Criterion 6 covered an upload failure only. Fixed: criterion 8 tests a failed upload and a failed submit, and asserts the draft's text, images and error remain.
3. Criterion 8 could not prove `ask_user` and branch first messages. Fixed: criterion 10 tests message forwarding, `ask_user` images and branch start separately for 20 accepted and 21 refused.
4. Criterion 9 did not separate count and byte limits or name which images change. Fixed: criteria 12 and 13 test count and bytes separately, name the oldest images replaced and the newest kept.
5. Criterion 12 did not prove each limit or that nothing is stored. Fixed: criterion 17 tests `maxPerMessage`, `maxPerRequest` and `maxRequestBytes` separately and asserts no entry is written and no faux model request runs.
6. Criteria 9 to 13 could pass without the installed hook. Fixed: criterion 16 adds a fast harness test over a real generation request with the core policy installed.
7. Telegram had no check. Fixed: criterion 11 adds a fast test of Telegram's photo selection with 21 attachments producing 20 images.
8. Criterion 1 needs an attach-flow fixture, not static rendering. Fixed: criterion 1 names the composer attach flow; the check drives the attach path rather than static markup.
Verified: every check in Draft 2 is a pre-submission fast test or an observation of documents; none is a post-landing check.

### Documentation
1. Patterns conflict: a browser-fetched upload route against the Action rule in `docs/architecture/patterns.md`. User decision (message 3016): use a core web-channel command beside `/api/conversations/:id/submit`, exposed through the SDK like `api.submit`. No change to `patterns.md`: `docs/extensions/sdk.md` and `extensions/web/README.md` describe these core `/api/*` commands; the Action rule stays for extension server code. Draft 2 Decision 4 and Approach state the choice; criteria 2 and 3 check it.
2. `docs/architecture/core-and-extensions.md` missing the policy and reason. Fixed: Draft 2 Files names the page and criterion 19 checks it states that entries keep Pi image blocks and a core generation policy fits request copies to the model's inputLimits, with the reason.
3. The channel contract and Telegram README: fixed in Draft 2 Files and criterion 19.

### Gaps
1. `maxRequestBytes` is a provider-request limit but the hook sees `messages`. Fixed: Draft 2 Approach and Choices measure the serialized `messages` the hook receives and name the provider as the final check of the full request; criterion 13 checks the message budget.
2. History or text alone exceeds a limit. Fixed: Draft 2 Approach and criterion 13 replace every removable image and leave remaining over-limit provider errors as today.
3. Upload ownership and lifetime. Fixed: Draft 2 Approach and Choices limit a reference to the admitted web channel for 10 minutes, consume it on successful submit, keep it for retry after a failed submit, and clear it on expiry or server open; criterion 5 tests it.
4. Model governing a queued or mid-run input. Fixed: Draft 2 Choices and Approach read the run's model from `AgentDoc` on the run's first request and keep it in task memo for that run; a model change applies on the next run. Criterion 16 covers the installed policy on a real generation request; the mid-run model change is an edge settled by this choice.
5. "Every model request" overstated coverage. Fixed: Draft 2 Outcome, Approach and Non-goals limit the policy to `GenerationTask` conversation requests, not compaction or other model calls.
6. A thrown hook error cannot stop the request because Pi catches hook errors. Fixed: Draft 2 Approach and Choices state that the hook never throws to stop a request and the submit check is the fail-fast boundary; criterion 17 checks the refusal with no model request.

### Excess detail
Remove the hook-installation analogy and internal placement. Fixed: Draft 2 Approach states the policy behavior and core ownership only; Choices leaves the hook installation to the implementer.

No user decision remains open before approval.

Refinement in progress, #306028

Draft 2 addition, same draft `Draft 2 (unapproved), #306028`: under Choices I made, add: "The work spans `shared/`, `web/`, `server/` and three extensions (more than three modules). It stays one task because the user chose Option D as one minimal-change task and put only the long-term Option A work in the ULT-166 epic."

Approved by the user on 18 December 2026 in #306028. Draft label: `Draft 2 (unapproved), #306028`.

Rejected:
- Rejected: Option A (file store and request-time load) for this task: the right long-term design, but an epic. It is ULT-166.
- Rejected: Option B (staged upload only): it removes the provider guard the four-image cap accidentally provided; Option D adds the request-budget policy.
- Rejected: Option C (raise limits only): it keeps a cap, adds no provider guard, and leaves `maxStoredImageChars`.
- Rejected: an extension action for the browser upload: the user chose a core web-channel command beside `submit` (message 3016).

Refinement review outcome (independent `refinement-review` subagent, model `openai-codex/gpt-6.1-terra`, on Draft 1; full report in the Draft 2 note):
- Composer separate uploads were only in a route check: fixed; criterion 2 is a fast composer test and criterion 3 keeps the route check.
- Upload failure check lacked submit failure and draft retention: fixed; criterion 8 covers both failures and asserts text, images and error remain.
- `ask_user` and branch paths lacked checks: fixed; criterion 10 covers forwarding, `ask_user` and branch start.
- Count and byte budgets were not separated: fixed; criteria 12 and 13 test each limit and name the images replaced and kept.
- Fail-fast check did not prove each limit or absence of storage: fixed; criterion 17 tests `maxPerMessage`, `maxPerRequest` and `maxRequestBytes` separately with no entry and no model request.
- Policy wiring was unproven: fixed; criterion 16 adds a real generation harness test with the policy installed.
- Telegram had no check: fixed; criterion 11 tests its photo selection with 21 attachments.
- Criterion 1 needed an attach-flow fixture: fixed; criterion 1 uses the composer attach flow, not static markup.
- Patterns conflict (browser route vs Action rule): user chose a core web-channel command beside `/api/conversations/:id/submit` through the SDK (message 3016); Decision 4, Approach and criteria 2 and 3 record it. No `patterns.md` change: `docs/extensions/sdk.md` and `extensions/web/README.md` describe the core `/api/*` commands; the Action rule stays for extension server code.
- `docs/architecture/core-and-extensions.md` missing the policy: fixed; Files includes it and criterion 19 checks it.
- `maxRequestBytes` measured on messages while the provider limit covers the full payload: fixed; Approach and Choices narrow the measurement to serialized `messages` and name the provider as the final check in criterion 13.
- History or text alone over a limit: fixed; Approach and criterion 13 replace every image and leave remaining provider errors as today.
- Upload reference lifetime and ownership: fixed; Approach, Choices and criterion 5 set 10 minutes, admitted web channel use, consume on success, retry after failure, and clear on expiry or open.
- Model governing a run: fixed; Approach and Choices capture the run's model from `AgentDoc` in task memo on the first request; criterion 16 covers the installed policy, and a mid-run model change is an edge settled by the choice.
- "Every model request" overstated: fixed; Outcome, Approach and Non-goals limit the policy to `GenerationTask` conversation requests.
- Hook errors cannot stop a request because Pi catches them: fixed; Approach and Choices make the submit check the fail-fast boundary and state the hook never throws to stop a request; criterion 17 tests no model call.
- Excess hook-installation detail: removed; Approach states the behavior and core ownership, and Choices leaves installation to the implementer.

## Implementation evidence

User decision (implementation, #309789/311695, #309789/311711): store staged web uploads on disk in `<home>/staged-uploads` instead of a 64 MiB / 100-entry in-memory cap. The memory cap and its refusal policy were added in 03fb7337c and removed in 030b66cd7. All changed files are inside the approved Files areas, with related docs and tests serving the task.

All checks below ran on submitted tip 1f387a41535cf55a5726ef4d1582b91b03d0e462.

- Criterion 1: `pnpm test --run test/web/composer.test.ts` passed 18 tests. `attaches up to 20 images and refuses the 21st with Attach up to 20 images.` checks 20 attached and the refusal text.
- Criterion 2: `pnpm test --run test/web/composer.test.ts` passed 18 tests. `uploads each image in its own request on Send and submits references without image bytes` checks three uploads, one submit, three references and no image data.
- Criterion 3: `pnpm test --run test/image-upload.test.ts` passed 16 tests. `uploads each image separately, resolves the references and stores the blocks in order` uploads five 2 MiB images separately, submits five references, and finds five Pi image blocks in order.
- Criterion 4: `pnpm test --run test/image-upload.test.ts` and `test/image-validation.test.ts` passed (16 and 5 tests). `refuses unsupported types, malformed base64 and images over 2 MiB without storing a message` checks each bad input with no stored message.
- Criterion 5: `pnpm test --run test/image-upload.test.ts extensions/web/test/uploads.test.ts` passed (16 and 18 tests). `keeps a staged reference for a retry, consumes it on success and refuses an expired one` covers keep on failed submit, consume on success, and expiry refusal with no stored message.
- Criterion 6: `pnpm test --run test/image-upload.test.ts` passed 16 tests. `stores image-only and text-plus-image messages and keeps the blocks after reopening` checks both message shapes and reopened harness blocks.
- Criterion 7: `pnpm test --run test/server.test.ts -t "image|skill command|queues images"` passed 3 tests: `expands a skill command in submitted image content and preserves unknown commands` and `queues images as steer and follow-up content while busy`.
- Criterion 8: `pnpm test --run test/web/composer.test.ts` passed 18 tests. The upload-failure and submit-failure tests assert draft text, images and error remain.
- Criterion 9: `pnpm test --run test/channel-host.test.ts` passed 8 tests. `accepts 20 images, refuses 21 with At most 20 images, and validates each image` checks 20 accepted with image blocks and 21 refused with `At most 20 images`.
- Criterion 10: `pnpm test --run extensions/messages/test/messages.test.ts` passed 86 tests. `forwards 20 images and refuses 21 with the shared limit`, `sends 20 images with ask_user and refuses 21 at the shared limit`, and `forwards 20 images to a branch prompt and refuses 21 at the shared limit` check 20 accepted and 21 refused with `images: entry <id> has 21 images; at most 20 go along`.
- Criterion 11: `pnpm test --run extensions/telegram/test/images.test.ts` passed (in the 9-file 94-test run). Photo selection with 21 image attachments returns 20 images and skips the rest.
- Criteria 12-15 and 18: `pnpm test --run test/image-budget.test.ts` passed 15 tests. They cover count limit replacement and stored entry retention, byte limit serialized messages fit and text-only over limit, batch cut preserving older replacement when one newer image arrives, old tool-result images counted, and a model without inputLimits unchanged.
- Criterion 16: `pnpm test --run test/image-upload.test.ts test/image-budget.test.ts` passed (16 and 15 tests); `test/image-budget.test.ts` includes the installed core policy on a real generation request with captured provider request showing `[Earlier image omitted]` and stored entry keeping every image.
- Criterion 17: `pnpm test --run test/image-upload.test.ts` passed 16 tests. Separate submit tests for `maxPerMessage`, `maxPerRequest` and `maxRequestBytes` assert the limit error naming the model limit, no stored entry, and no faux model request.
- Criterion 19: Read `docs/extensions/channel-host.md` line 61 (up to 20 images), `extensions/telegram/README.md` line 22 (up to 20 images), and `docs/architecture/core-and-extensions.md` line 93 (entries keep Pi image blocks; core generation policy fits request copies to selected model `inputLimits`, with reason). `pnpm exec vp check` passed all changed files.
- Criterion 20: Review sections below cover the full range from base 79245b1 to tip 1f387a41 and the final round is APPROVED.

Overall checks on tip 1f387a415:
- `pnpm test --run test/image-upload.test.ts test/image-validation.test.ts extensions/web/test/uploads.test.ts test/channel-host.test.ts test/channel-host-parity.test.ts test/image-budget.test.ts test/web/composer.test.ts test/web/api.test.ts extensions/telegram/test/images.test.ts`: 9 files, 94 passed.
- `pnpm test --run test/server.test.ts -t "image|skill command|queues images"`: 3 passed.
- `pnpm test --run extensions/messages/test/messages.test.ts`: 86 passed.
- `pnpm exec vp check` (changed files): pass, no lint/type/format errors.
- Mutation run recorded in commits: `extensions/web/uploads.ts` 111 killed, 0 survived; `extensions/web/routes.ts` 63 killed, 1 equivalent resource-key string hand-verified; `web/src/app/composer.tsx` 20 killed; `server/image-validation.ts` 60 killed; `server/image-budget.ts` 68 killed, 6 timeout, one equivalent hand-verified; `extensions/telegram/images.ts` 42 killed, one equivalent hand-verified; remaining changed server/harness/api mutants killed or unchanged cached lines noted in commit messages.

Review, #311117, range 79245b1ad48d45cadd657e3d0db3c57740ff0b77..7d721936cceb43e74eb989dac3869e37ef74fcc1: NEEDS CHANGES
- [P1] Staged uploads can exhaust server memory, extensions/web/uploads.ts:12-18: fixed in 030b66cd7.
- [P2] Submit body limit changed without approval, extensions/web/routes.ts:376: fixed in 762128b02.
- [P2] Changed behavior lacks recorded before-change evidence, test/web/composer.test.ts:554-563: fixed in 03fb7337c.
- [P2] Mutation verification is invalid, extensions/web/routes.ts:395: fixed in 03fb7337c.
- user decision: store staged uploads on disk instead of an in-memory cap (#309789/311695, #309789/311711); implemented in 030b66cd7.

Review follow-up, #311117, range 7d721936cceb43e74eb989dac3869e37ef74fcc1..762128b02e3428cc46134401d7733ffef9f41ac5: NEEDS CHANGES
- [P1] Staged upload memory timer leak and entry count bound, extensions/web/uploads.ts:25-49: fixed in 03fb7337c.
- [P2] Storage cap can discard a valid reference before expiry, extensions/web/uploads.ts:32-36: user decision: store staged uploads on disk instead (#309789/311695), removing the cap in 030b66cd7.
- [P2] File outside approved areas lib/images.ts: fixed in 03fb7337c (moved to server/image-validation.ts).
- [P2] Submit body limit: fixed in 762128b02.
- [P2] Before-change evidence not fully fixed: fixed in 03fb7337c.
- [P2] Mutation runtime error not fully fixed: fixed in 03fb7337c.

Review follow-up, #311117, range 762128b02e3428cc46134401d7733ffef9f41ac5..03fb7337c9b4af92c30ed5802bd6a16576848c5e: NEEDS CHANGES
- [P2] A failed send can prevent the user from retrying a large draft, extensions/web/uploads.ts:43-46: fixed in 030b66cd7 (composer reuses staged references on retry and after partial upload failure; 20-image retry tests; later before-change evidence fixed in b36897ff0).
- user decision: store staged uploads on disk instead of the 64 MiB / 100-entry refusal policy (#309789/311695); implemented in 030b66cd7.

Review follow-up, #311117, range 03fb7337c9b4af92c30ed5802bd6a16576848c5e..030b66cd7d6700a2be42b509ebbf1673464f38d1: NEEDS CHANGES
- [P1] A web extension reload can remove the active store files, extensions/web/routes.ts:169: fixed in b36897ff0.
- [P2] Cleanup failure can report a stored submit as failed, extensions/web/routes.ts:477-489: fixed in b36897ff0.
- [P2] Close can race an active upload, extensions/web/uploads.ts:30-35: fixed in b36897ff0.
- [P2] New retry tests lack recorded before-change evidence, test/web/composer.test.ts:663-735: fixed in b36897ff0.

Review follow-up, #311117, range 030b66cd7d6700a2be42b509ebbf1673464f38d1..b36897ff0a1a0e83c9e21366721c0c7fb7d92a78: NEEDS CHANGES
- [P2] Expiry can race a file read, extensions/web/uploads.ts:72-100: fixed in 45bb4c3be (missing-file translation; other read errors preserved in 1f387a415).
- [P2] A failed file deletion leaves the image without expiry cleanup, extensions/web/uploads.ts:40-80: fixed in 45bb4c3be (orphan retention and retry; idle retry timer added in 1f387a415).

Review follow-up, #311117, range b36897ff0a1a0e83c9e21366721c0c7fb7d92a78..45bb4c3be9439b39363ba7c9bce513fb76f94468: NEEDS CHANGES
- [P2] A failed deletion has no retry while the store is idle, extensions/web/uploads.ts:44-96: fixed in 1f387a415.
- [P2] A read error can discard a valid reference, extensions/web/uploads.ts:117-121: fixed in 1f387a415.
- [P2] The new checks lack recorded before-change evidence, extensions/web/test/uploads.test.ts:61-88: fixed in 1f387a415.

Review follow-up, #311117, range 45bb4c3be9439b39363ba7c9bce513fb76f94468..1f387a41535cf55a5726ef4d1582b91b03d0e462: APPROVED
- No blocking or new findings.

Landing check follow-up (tip 637c3cab030e4f0ba38050f5170ee973513e72a9):
The lander full run failed `test/agent-core.test.ts` because the installed extension list now includes `image-budget` from `server/harness.ts`. Commit 637c3cab0 updates the expected list in `test/agent-core.test.ts:166`. No production source changed after 1f387a415; the evidence commands above remain valid for that unchanged source.
- `pnpm exec vp check test/agent-core.test.ts`: pass, no lint/type/format errors.
- `pnpm test --run test/agent-core.test.ts`: 5 passed, including `loads only the retained services and neutral definitions, without coding module fallbacks`.
- Criterion 20 review range now ends at submitted tip 637c3cab0 with the APPROVED follow-up below.

Review follow-up, #311117, range 1f387a41535cf55a5726ef4d1582b91b03d0e462..637c3cab030e4f0ba38050f5170ee973513e72a9: APPROVED
- No blocking or new findings. The updated test expects `image-budget`, which `server/harness.ts` installs; changed test serves the task.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-18T21:46:17Z

---

Landing audit #312402 checked 1f387a4: passed.
- Criterion 1: met. test/web/composer.test.ts `attaches up to 20 images and refuses the 21st with Attach up to 20 images.` asserts 20 previews and that error; the notes record the 18 composer tests passed on 1f387a415.
- Criterion 2: met. test/web/composer.test.ts `uploads each image in its own request on Send and submits references without image bytes` asserts three upload requests, one submit, three references and no image data.
- Criterion 3: met. test/image-upload.test.ts `uploads each image separately, resolves the references and stores the blocks in order` uploads five 2 MiB images (over 12 MiB total base64), submits their references and finds five blocks in order.
- Criterion 4: met. test/image-upload.test.ts `refuses unsupported types, malformed base64 and images over 2 MiB without storing a message` covers each bad input and asserts no stored message and no model call; test/image-validation.test.ts covers the same errors.
- Criterion 5: met. test/image-upload.test.ts `keeps a staged reference for a retry, consumes it on success and refuses an expired one` covers the failed-submit retry, the consumed reference with `Unknown image upload`, and expiry with `Image upload expired` and no stored message.
- Criterion 6: met. test/image-upload.test.ts `stores image-only and text-plus-image messages and keeps the blocks after reopening` checks both shapes and the blocks after a reopened harness.
- Criterion 7: met. test/server.test.ts was updated to upload-then-submit for the skill expansion and queued steer and follow-up image tests; the notes and commits record `pnpm test --run test/server.test.ts -t "image|skill command|queues images"` passing 3 tests.
- Criterion 8: met. test/web/composer.test.ts `keeps the draft text and images and shows the error when an image upload fails` and `...when the submit fails` assert the draft text, image preview and error remain.
- Criterion 9: met. test/channel-host.test.ts `accepts 20 images, refuses 21 with At most 20 images, and validates each image` asserts 20 stored image blocks and the refusal text.
- Criterion 10: met. extensions/messages/test/messages.test.ts adds tests for forwarding, ask_user and branch prompts that accept 20 images and refuse 21 with `images: entry <id> has 21 images; at most 20 go along`; the notes record 86 passing tests.
- Criterion 11: met. extensions/telegram/test/images.test.ts `takes 20 photos from one message and skips later photos` returns 20 images and never fetches the 21st.
- Criterion 12: met. test/image-budget.test.ts `replaces the oldest image blocks to fit maxPerRequest and keeps the stored history intact` names the exact replaced and kept images and that the source history holds every image.
- Criterion 13: met. test/image-budget.test.ts covers the byte limit with the serialized messages fitting and the newest images kept, and the text-only over-limit case replacing every image; the harness test `calls the provider unchanged when the text alone exceeds maxRequestBytes` runs it on a real request.
- Criterion 14: met. test/image-budget.test.ts `moves the image cut in batches so one newer image leaves older replacements unchanged` asserts the first cut omits more than one image and one added image keeps that set.
- Criterion 15: met. test/image-budget.test.ts `counts images in tool results and keeps the newest user image` asserts the old tool-result image becomes `[Earlier image omitted]` and the newer user image stays.
- Criterion 16: met. test/image-budget.test.ts `runs the core budget policy on a real generation request and keeps the stored entry` captures the provider request with the placeholder and asserts the installed `image-budget` extension and every stored image.
- Criterion 17: met. test/image-upload.test.ts adds one submit test for each of `maxPerMessage`, `maxPerRequest` and `maxRequestBytes`; each asserts the 413 error naming the limit, no stored entry and zero model calls.
- Criterion 18: met. test/image-budget.test.ts `keeps every image when the model has no inputLimits` and `keeps every image in a request for a model without inputLimits` assert the messages are unchanged.
- Criterion 19: met. The diff shows `up to 20 images` in docs/extensions/channel-host.md and extensions/telegram/README.md, and the new section in docs/architecture/core-and-extensions.md states that entries keep Pi image blocks and a core policy fits GenerationTask request copies to the model's inputLimits, with the reason.
- Criterion 20: met. The Review sections for #311117 run from base 79245b1 to tip 1f387a415 with no gap; the last follow-up for 45bb4c3be..1f387a415 is APPROVED, and each P0 to P2 finding names a fix commit in the range or a user decision.

---

author: landing-audit
created: 2026-12-18T21:59:17Z

---

Landing audit #312402 checked 637c3ca: passed.
- Criterion 1: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts (an installed-extension list), not the composer test or source that criterion 1 rests on.
- Criterion 2: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not the composer upload test or source that criterion 2 rests on.
- Criterion 3: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not the upload route or its test that criterion 3 rests on.
- Criterion 4: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not the validation code or tests that criterion 4 rests on.
- Criterion 5: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not the staged reference code or tests that criterion 5 rests on.
- Criterion 6: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not the message storage test or source that criterion 6 rests on.
- Criterion 7: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not test/server.test.ts or the skill and queue image tests that criterion 7 rests on.
- Criterion 8: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not the composer failure tests or source that criterion 8 rests on.
- Criterion 9: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not the channel host test or its limit code.
- Criterion 10: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not the messages tests or forwarding limit that criterion 10 rests on.
- Criterion 11: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not extensions/telegram/images.ts or its test.
- Criterion 12: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not server/image-budget.ts or the count-limit test that criterion 12 rests on.
- Criterion 13: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not server/image-budget.ts or the byte-limit tests that criterion 13 rests on.
- Criterion 14: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not server/image-budget.ts or the batch-cut test that criterion 14 rests on.
- Criterion 15: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not server/image-budget.ts or the tool-result test that criterion 15 rests on.
- Criterion 16: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not the image-budget harness test or the harness source that criterion 16 rests on.
- Criterion 17: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not the conversation-host fail-fast code or its submit tests.
- Criterion 18: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts, not server/image-budget.ts or its no-limit tests.
- Criterion 19: met. Audit #312402 checked commit 1f387a4. The commits since it change only test/agent-core.test.ts; the three documents that criterion 19 rests on did not change.
- Criterion 20: met. The review ranges for #311117 now end at the submitted tip 637c3cab with `Review follow-up, #311117, range 1f387a415..637c3cab: APPROVED`, and all earlier P0 to P2 findings keep a fix commit in the range or a user decision.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as f9b9e8e6af08ee398d45ecdd5572d8bac55923a4 on ulti-agent-main (#24069), 10 commits.

ULT-165 lets a message carry up to 20 images, uploaded one per request and submitted as staged references, and adds a core GenerationTask policy that fits request copies to the model's inputLimits. Since the last audit the branch only added `image-budget` to the expected installed list in test/agent-core.test.ts, fixing the lander failure; the commit records 5 passing tests for that file. All criteria remain met and the review follow-up is APPROVED for the submitted tip. This audit checked evidence and scope only; the lander runs the full checks after the submit.
<!-- SECTION:FINAL_SUMMARY:END -->
