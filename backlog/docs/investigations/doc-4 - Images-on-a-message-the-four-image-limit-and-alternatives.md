---
id: doc-4
title: 'Images on a message: the four-image limit and alternatives'
type: other
created_date: '2026-12-18T16:24:16Z'
updated_date: '2026-12-18T16:24:20Z'
---
# Investigation: images on a message and the four-image limit

Input for the refinement of ULT-165, "Find an alternative to the four-image limit on a message". This document is research. It holds no decision and no scope. The decisions are in the notes of ULT-165.

Source conversation: #306028 (refinement), 18 December 2026. The refinement agent did the first research. A subagent on `anthropic/claude-opus-5-5` reviewed the options and did more research on 18 December 2026. Evidence comes from source code, provider documentation and the repositories of peer agents.

## The question

The user asked why a message can carry only four images, then asked for an alternative. The user later asked to check the latest upstream version, other agents and agent gateways (Hermes and Nanobot), and to have an Opus 5.5 subagent validate or extend the options.

## How Ultimate works today

Worktree `306028`, commit `9736c30cf`.

- `shared/protocol.ts` sets `maxImages = 4`, `maxImageBytes = 2 * 1024 * 1024`, and `imageMimeTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']`.
- The four-image count cap applies in four places: `server/conversation-host.ts` `validateImages` (line 513), `web/src/components/image-paste.tsx` (line 98), `extensions/messages/images.ts` `resolveImages` (line 28, forwarding images between conversations), and `extensions/telegram/server.ts` (line 162).
- Images travel as base64 in the web submit JSON body. `extensions/web/routes.ts` (lines 367-373) caps submit and extension-action bodies at 12 MiB and other bodies at 1 MiB. Four 2 MiB images are about 10.7 MiB in base64 and fit. A fifth does not.
- `web/src/components/image-resize.ts` resizes each image in the browser to at most 2 MiB and 2000 px on the long side before attaching.
- On submit, `server/conversation-host.ts` (lines 676-696) turns validated images into Pi `image` blocks (`{ type: 'image', data, mimeType }`) in the durable entry. Transcript previews, image forwarding, `ask_user`, branch first messages and Telegram read these blocks through `lib/entries.ts` `imagesOf`.
- `extensions/attachments` is the separate uploaded-file path. The browser calls its `upload` action with base64 (`{ name, data }`, max 8 MB). The composer appends an `Attached file: ... at <path>` line to the prompt. Files live under `<home>/attachments/<ms>-<id>/<name>` and are swept after 30 days.
- `docs/extensions/channel-host.md` states the contract as "up to 4 images ... 2 MiB decoded each".
- Forwarding copies image bytes into the target entry (`extensions/messages/delivery.ts`). History responses send base64 inline (`server/conversation-projection.ts` line 23).
- `web/src/app/draft-images.ts` keeps a draft's images in localStorage only while all of them take at most `maxStoredImageChars = 2_000_000` characters (about 1.5 MiB of image). Bigger pastes survive only in the open page.
- Commit `98c67b531` (12 October 2026, "feat(chat): support pasted screenshots end to end") introduced inline images and the four-image cap together with the submit body bound. The cap is not a setting.

## Upstream and Pi

- Upstream `HazAT/ultimate` `main` on 18 December 2026 still has `maxImages = 4` in `shared/protocol.ts` and `server/api.ts`, and the same 12 MB media body limit. No open pull request or issue changes it.
- Upstream attachments take uploads up to 8 MB and name the path in the prompt. A `GenerationTask.beforeRequest` hook in `extensions/attachments/server.ts` reads audio files from the attachments folder at model request time and adds native audio parts for models that accept audio. The saved message keeps only the path.
- Pi packages are pinned at `@earendil-works/*` 1.9.0. npm has 1.9.1 (10 December) and 1.10.0 (11 December). Their changelogs list no image-count change.
- Pi model data carries `inputLimits.images` with `maxPerMessage`, `maxPerRequest` and `maxRequestBytes` (`node_modules/@earendil-works/pi-ai/dist/providers/model-schema.js` line 64). Checked values:
  - Anthropic: `maxPerRequest` 100 or 600, `maxRequestBytes` 33554432.
  - Google: `maxPerRequest` 3600, `maxRequestBytes` 20971520.
  - OpenAI: `maxPerRequest` 1500, `maxRequestBytes` 536870912.
  - Amazon Bedrock: `maxPerMessage` 20.
- `node_modules/@earendil-works/pi-durable/dist/tools/image-processor.js` reads only `inputLimits.images.resize` (defaults 2000x2000 and 4.5 MiB). Ultimate reads no `inputLimits`.
- Pi replaces images with a placeholder per request for models without image input (per-request copy only).

## Model provider limits (primary documentation)

- Anthropic vision guide (`https://platform.claude.com/docs/en/build-with-claude/vision`): images can be base64, a URL, or a Files API `file_id`. The guide recommends `file_id` for multi-turn because base64 resends all image bytes every turn. Limits: 20 images per message on claude.ai; 100 images per request for 200k-token models, 600 otherwise; 10 MB base64 per image; 8000x8000 px; 128 MB per first-party request. More than 20 images in a request applies a stricter per-image dimension cap; images at or under 3000 px stay under it. Claude Code documentation describes drag and drop, paste, or a file path, with multiple images per conversation.
- OpenAI images and vision (`https://developers.openai.com/api/docs/guides/images-vision`): URL, base64 data URL, or Files API `file_id`. Limits: 1500 images per request; 512 MB total payload per request; 30,000 patches per image.
- Gemini image understanding (`https://ai.google.dev/gemini-api/docs/image-understanding`): URL, inline base64, or File API. Limits: 3600 image files per request; inline data counts toward a 20 MB total request cap.
- OpenCode attachments (`https://opencode.ai/docs/attachments/`): a V2 attachment has a `uri`, either an absolute `file://` path on the server or a `data:` URL. OpenCode reads it before admitting the prompt and detects the media type from bytes. Image defaults: `auto_resize: true`, 2000x2000 px, `max_base64_bytes: 5242880`. Direct attachment: 20 MiB per item. OpenCode sets no count cap; provider and model limits apply after its processing.

## Peer agents and gateways

### Hermes Agent (NousResearch/hermes-agent, main 18 December 2026)

- Gateway API `image.attach_bytes` stages uploads in `cache/images` and allows `_ATTACHMENT_LIMIT = 10` attachments per submission (`gateway/session_ingress_media.py` line 163). Telegram albums merge into one turn; a photo that follows a short text joins that text.
- Session rows keep text with `[screenshot]` markers and `[Image attached at: <path>]` hints. Bytes are committed by SHA-256 under `native-inputs/<sha256>/<name>` so a rebuilt row can attach the same image (`agent/image_replay.py`).
- Request time: `agent/image_routing.py` `build_native_content_parts` turns paths into `image_url` data URLs. `agent/image_replay.py` replays only the newest `vision.replay_recent_images` images (default 3; 0 disables it) and replaces older ones with `[screenshot]` text. The frontier steps in whole batches so the prompt cache prefix stays stable. `image_input_mode` chooses `native` or `text`; `text` runs `vision_analyze` once and caches the description.
- Provider limits: `agent/image_eviction_policy.py` retires old tool-result screenshots only, never user uploads. Ceiling: 20 images if any image in the request is over 2000 px, else 100 (`OUTBOUND_IMAGE_HARD_LIMIT = 100`). It uses a 24,000,000-byte image budget, retires in batches of 8, keeps a floor of 3, and latches retired tool-call ids. Dimensions come from image headers only.
- Provider 413 handling: `agent/conversation_compression_image_shrink.py` re-encodes oversized image parts to a 4 MB target, parses a payload cap from the error text, and shrinks the total image budget (default 4 MB, aggressive 1.5 MB). `agent/turn_overflow.py` allows 2 attempts.
- Native audio and video follow the same seam (`agent/media_input.py`): audio as `input_audio` up to 36 MiB raw under a 50 MiB data-URL cap; video as sampled timestamped JPEG frames plus soundtrack; models without native input get a path note.

### Nanobot (HKUDS/nanobot, main 18 December 2026)

- WebUI `POST /api/attachments` streams each file to a staging store (`nanobot/channels/websocket/attachment_http.py`, `attachment_store.py`). The token belongs to one live WebSocket. Staged files expire after 600 s, the store bounds pending entries to 128 and 128 MiB, and files commit on message acceptance.
- Default upload policy (`nanobot/channels/websocket/attachment_policy.py`): 4 attachments per message, 6 MiB per file, 24 MiB total, one video of 20 MiB. The browser receives these limits at bootstrap (`nanobot/webui/ingress_policy.py`).
- Telegram album buffers merge all items into one message (`_media_group_buffers` in `nanobot/channels/telegram/runtime.py`). Reply media attaches too. No count cap was seen there.
- Session record: `persist_user_image_blocks` writes each data URL to `data/session-images/<sha256>` and stores `{"type": "image_attachment", "id": <hash>}` in the message (`nanobot/session/image_attachments.py`). `session.policy.persist = False` skips the disk copy.
- Model request: `replay_user_image_blocks` loads the stored data URL into an `image_url` block and adds `[image: <path>]` beside it. A missing file becomes `[Previous image unavailable]`. The model view trims old messages to a token budget before replay. No provider-aware eviction pass was seen.
- Non-vision models: historical images become `[Previous image omitted: model does not support images]`; a fresh image on a model preset without image input returns an `unsupported_image` error (`nanobot/providers/image_input.py`, `nanobot/providers/base.py`).

### Other tools found by the subagent

- Codex (openai/codex, main 18 December 2026): `codex-rs/rollout/src/images.rs` and `state/src/sqlite/rollout_images.rs` store images content-addressed in SQLite; the log replaces an image with a `@codex-rollout-image:` token and restores it on load; a missing image becomes `[image unavailable]`. `state/src/lib.rs` line 145 sets `MAX_THREAD_ATTACHMENTS_PER_THREAD = 100`.
- Open WebUI: messages hold `/api/v1/files/<id>/content` links, and `convert_url_images_to_base64` in `backend/open_webui/utils/middleware.py` loads them at request time. `FILE_MAX_COUNT` has no default.
- Cline: 20 images and files per message (`MAX_IMAGES_AND_FILES_PER_MESSAGE` in `apps/vscode/webview-ui/src/components/chat/chat-view/constants.ts` line 5).
- Roo Code: 20 images per message (`MAX_IMAGES_PER_MESSAGE` in `webview-ui/src/components/chat/ChatView.tsx` line 56).
- Goose: 10 images per message, inline base64 (`ui/desktop/src/components/ChatInput.tsx` line 92).
- LibreChat: per-upload `fileLimit`, 128 MB `fileContextSizeLimit` per turn, and an error before the model call when over.
- Aider: reads image files from their paths and encodes them at each request (`aider/coders/base_coder.py` lines 817-840).
- Not verified: Claude Code storage (closed source), OpenHands, Letta, OpenClaw, Continue, Amp, Crush, Droid, Zed, SillyTavern (research time ran out).

## Options considered

- **A. File store and request-time load (Hermes/Nanobot pattern).** Upload each image in its own request to a hash-named file store. The message keeps a reference. A `beforeRequest` hook loads image blocks for models that accept images and text or a placeholder for others. No base64 in history. Needs new routes for transcript images and new handling for forwarding, question cards, Telegram, retention and replay. Likely an epic.
- **B. Staged upload, keep Pi image blocks.** Upload each image in its own request; the submit names the uploads; the server stores the same Pi image blocks as today. Removes the four-image cap and the 12 MiB submit body limit. Previews, forwarding, question cards and Telegram stay unchanged. Drafts can store references. Entries still hold base64 and there is no provider guard.
- **C. Raise the limits only.** Increase the submit body limit and image count cap. A new cap remains. It does not fix the draft storage limit and adds no provider guard.
- **D. Staged upload plus request-time budget.** B plus a `GenerationTask.beforeRequest` hook that fits each model request to `inputLimits` (keep the newest images, replace older ones with text in batches, fail fast when the new message alone exceeds the budget). The fixed `maxImages` becomes a sanity cap or byte total. Stored entries do not change.

## Subagent review result

The Opus 5.5 subagent validated B's mechanics for previews and forwarding, but found that B removes the only guard against provider limits, which Pi exposes as `inputLimits`. It judged A right for the long term but an epic, rejected C, and proposed D with the additional points below:

- The draft storage limit (`maxStoredImageChars`) goes away when a draft holds upload references.
- The 30-day attachment sweep would not break history if the entry keeps its own image bytes.
- Telegram does not merge albums today; each photo is a separate message, so the count cap has little effect there.
- Open questions for the user: the new per-message guard (no count cap, a sanity cap such as 20, or a byte total); the history-over-budget rule (replace the oldest images with text or stop the turn with an error); whether D is one task or an epic in parts (staged upload first, request budget second); whether Telegram album merging joins the work.

## Sources

- Code paths and line numbers above, in worktree `306028` at commit `9736c30cf`.
- Anthropic vision guide: https://platform.claude.com/docs/en/build-with-claude/vision
- OpenAI images and vision: https://developers.openai.com/api/docs/guides/images-vision
- Gemini image understanding: https://ai.google.dev/gemini-api/docs/image-understanding
- OpenCode attachments: https://opencode.ai/docs/attachments/
- Hermes Agent: https://github.com/NousResearch/hermes-agent (main, 18 December 2026)
- Nanobot: https://github.com/HKUDS/nanobot (main, 18 December 2026)
- Codex: https://github.com/openai/codex (main, 18 December 2026)
