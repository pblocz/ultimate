---
id: ULT-165
title: Find an alternative to the four-image limit on a message
status: To refine
assignee: []
created_date: '2026-12-18T14:35:54Z'
updated_date: '2026-12-18T16:58:57Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
