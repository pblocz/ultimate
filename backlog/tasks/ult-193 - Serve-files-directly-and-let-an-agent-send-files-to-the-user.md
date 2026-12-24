---
id: ULT-193
title: Serve files directly and let an agent send files to the user
status: To refine
assignee: []
created_date: '2026-12-23T13:51:39Z'
updated_date: '2026-12-24T15:38:36Z'
labels:
  - files
  - messages
milestone: m-6
dependencies: []
type: feature
ordinal: 233000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I think we have a task to serve files directly. Basically the issue is that right now with images, for example, if I try to preview the image, I think it's just stream as a block in base 64 or something like that. And the same with with like some of the other files and basically I would like an agent to be able to send me files in the server, which currently it's not able to do, like similar to how a chat like Telegram would work that sends the file."

Current behavior:
- The `files` extension returns image bytes as base64 in its user-only `read` action, and the preview builds a `data:` URL. Text comes inline; other binary files show "Not a text file".
- Transcript history sends image blocks with base64 data (`server/conversation-projection.ts`), and image thumbnails use `data:` URLs.
- `report_user`, `agent_message` and `ask_user` take text and images from conversation entries, with no file parameter. The `attachments` extension only uploads files from the composer to the agent and deletes them after 30 days. No server route serves file bytes directly.

Related: ULT-166 "Store message images as files and load them at request time" is an epic in To refine about a content-addressed file store for message images and loading them at model request time. This task keeps the separate idea of direct file serving and agent-sent files.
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
Refinement in progress, #358196. User clarified the scope is files in general, not images only: images already reach the user through the messages `images` parameter, but an agent cannot send a video or any other file (PDF, archive, document) to the user in a turn. Direct serving applies to preview of any file type (text, image, binary download); the shared store is a general file store that ULT-166 can use for message images; an attachment card shows an inline preview only for safe media types and offers a download for all other files.

Refinement in progress, #358196. The user approved a split of ULT-193 into an epic with three children in order: direct file GET routes, one shared general content-addressed file store, and agent-sent files of any type on report_user and ask_user. The user approved the mock of attachment cards and preview dialogs (message 3557) and asked for the three-child split (message 3559). Background from earlier in this refinement: the scope is every file type; images already send through the messages `images` parameter; report_user and ask_user are the two message paths to the user; a normal final answer has no attachment blocks; the Opus 5.5 review recommended direct GET routes under normal admission without tickets and a narrow exception in docs/architecture/patterns.md; the file store is shared with ULT-166.

Draft 1 (unapproved), #358196

### Problem

An agent cannot send a file of any type to the user in a conversation. `report_user` and `ask_user` take `images` only from the sender's own conversation entries, and a normal final answer cannot carry an attachment. File bytes also reach the browser as base64 JSON: the `files` read action returns image data in JSON, the history projection in `server/conversation-projection.ts` sends message images the same way, and previews build `data:` URLs. PDFs, archives and other binary files stop at `Not a text file`. The change touches `web`, `files`, the file storage, `messages`, `telegram`, `docs/architecture/patterns.md` and the browser.

**Why:** the user's words: images can already be sent; an agent cannot send a video or any other file to the user, and previewing images or other files streams base64 blocks. Success: an agent sends any file to the user in a message, like Telegram, and the browser previews or downloads any file directly from the server.

### Outcome

An agent can send files of any type to the user in a `report_user` or `ask_user` message, and the browser previews or downloads any file directly from the server instead of base64 JSON.

### Children

1. Serve files directly through the `web` listener: a generic GET/HEAD file route on the web listener, under the normal admission check, streams any previewed file with Range and safe headers; `files` resolves paths and the preview loads inline media from the URL and gives other files a download; `docs/architecture/patterns.md` gets the exception for file bytes.
2. Add one content-addressed file store: a core owner copies files by content hash under the home folder, keeps metadata and retention, and serves any stored file by id through the route from child 1; ULT-166 message images and agent-sent files share it. Waits on child 1.
3. Let an agent send files to the user: `report_user` and `ask_user` take file paths, copy checked files into the store, write durable attachment references, and show the approved attachment cards and preview links; Telegram uploads stored bytes natively. Waits on children 1 and 2.

**Why this cut:** the work spans several modules with different concerns: direct byte serving and the pattern exception, the general file store shared with ULT-166, and the agent-facing message tools and UI. Each child can land and work alone; children 2 and 3 use the route and store from earlier children.

### Non-goals

- Do not attach files to a normal final answer; assistant messages have no attachment blocks, and adding them changes the Pi assistant message shape and the browser renderer.
- Do not send files to another conversation with `agent_message`; the epic covers messages to the user.
- Do not build a second image-only store for ULT-166; ULT-166 uses the store from child 2 for its own image work.
- Do not change Markdown links or Markdown image syntax in messages; only the clickable path preview and the attachment cards open files.
- Do not add link tickets or signed capability URLs while the browser sends the admitted identity on same-origin requests.

### Decisions

1. Scope: every file type. Images can already be sent with `images`; this work adds video, PDFs, archives and every other file for sending and direct preview. [user]
2. Split: an epic with three children in order: direct file routes, one shared general file store, agent-sent files. Rejected: one task, because the work spans several modules with distinct concerns; rejected: two children, because the shared store with ULT-166 is its own concern. [user]
3. File serving: GET/HEAD file routes on the `web` listener under the existing admission check, with no link tickets or signed URLs; the browser already sends Host, Origin and Sec-Fetch headers on same-origin image, video and download requests. `docs/architecture/patterns.md` gets a narrow exception for native elements; browser control calls stay actions. Rejected: signed capability URLs (Nanobot style), because the route skips admission and durable history would keep URLs that never expire; rejected: stored files by id only, because it leaves path previews and transcript images as base64. [user]
4. Message paths: files go on `report_user` and `ask_user`, the two paths that send to the user; a normal final answer cannot carry files. [user]
5. Mock: the approved UI shows media tiles for image and video, file rows for other files, loading and unavailable states, the preview dialog with a video player and Range, and a download panel for PDFs and other binary files. [user]

Refinement in progress, #358196. Independent refinement review of Draft 1 by the refinement-review subagent (sonnet 5.5), after the earlier Opus 5.5 architecture review. Findings and resolutions:
1 (user, Telegram delivery): extensions/telegram sends only final assistant answers from history for its own inputs; it does not deliver report_user or ask_user messages. Native Telegram upload of agent-sent files would add a channel delivery path and may need shared/channel-host changes. Ask the user whether to drop Telegram from child 3 and make a follow-up, include it in child 3, or leave it out.
2 (user, store owner and tier): attachments is optional, messages is core, so the store must be core tier. Ask the user: new core-tier store extension (reviewer recommends) or widen attachments into core tier.
3 (user, transcript base64): Draft 1's Outcome claimed the browser no longer gets base64 JSON, but transcript message images stay base64 until ULT-166 uses the store. Ask whether to narrow the epic Outcome to previewed and sent files (recommended) or bring transcript image serving into this epic.
4 (user, ULT-166 link): changing ULT-166 needs user approval. Ask whether to add a dependency/note linking ULT-166 to child 2.
5 (minor, child 2 has no user-visible result alone): state in the plan that child 2 lands alone as the store service with a by-id handler; its consumers are child 3 and ULT-166.
6 (minor, web-to-files seam): child 1 gets a server service contract owned by files that web calls (or a route handler point); when files is disabled the path handler is unavailable; no import of files by web.
7 (minor, inline/download rules): child 1 serves inline only an allowlist of safe raster image and video types; every other type gets Content-Disposition attachment; never HTML or SVG inline; nosniff and sandbox CSP on every file response; text preview stays with the files read action.
8 (answered, mock not in ledger): approved mock is /home/node/refine/ULT-193/ULT-193-mock.png; attach to ULT-193 with backlog attach after epic approval and link it in the plan/notes.
Documentation gap: child 1 changes docs/architecture/patterns.md, extensions/web/README.md and extensions/files/README.md; child 2 changes the store README and docs/extensions/core-tier.md; child 3 changes extensions/messages/README.md (and extensions/telegram/README.md if Telegram stays). Those docs become true only when each child ships, so they belong in each child's Files list and criteria, not this refinement branch.

Refinement in progress, #358196. Decision (user, message 3563): leave Telegram out of ULT-193, with no follow-up task. Child 3 covers the web UI only: attachment cards and downloads through the file route. Remove Telegram from child 3, the Problem touchlist, decisions and non-goals; extensions/telegram is not touched.

Refinement in progress, #358196. Decision (user, message 3567): leave existing transcript and tool-result images on base64 JSON. ULT-166 owns moving message images into the shared file store and serving them. Narrow the ULT-193 outcome to previewed workspace files and agent-sent files; the child 1 route serves path previews and stored files, not existing transcript images.

Refinement in progress, #358196. Second architecture review by Opus 5.5 (new subagent, read-only). Recommendation:
- Store owner: Option A, new core-tier extension extensions/file-store/; keep extensions/attachments optional and unchanged (composer uploads differ: path-based, 30-day sweep, one concern per extension). Add file-store to docs/extensions/core-tier.md at layer 1, below messages.
- FileStore service contract in extensions/file-store/api.ts (file-store token): putFile(path), putBytes(bytes) for ULT-166, stat(id). Stored id is sha256-<64 hex>. Store layout <home>/file-store/sha256/ab/<rest> and tmp/, dirs 0700, files 0600; write to tmp, hash while copying, fsync, rename; dedup by content. Name/size/MIME live in durable refs {id,name,size,mimeType}; name cleanup moved to lib/.
- Route seam: generic file source export from extension server facets (export const files = { <source>: (key, ctx) => Promise<FileSource | undefined> }), loaded in server/extensions.ts like actions. web serves GET|HEAD /api/extensions/:name/files/:source/:key; files exports preview (path query), file-store exports blob (id). FileSource returns an opened handle plus size, etag, mimeType, inline, immutable so web streams without a TOCTOU race. web owns admission, Range, ETag, 304/206/416, headers, inline allowlist. Disabled owner answers 404; when files is off, blob URLs still work, only path previews go away.
- Admission: admit first, plus a browser check relaxed for GET (sec-fetch-site same-origin or none); CORP same-origin. Inline allowlist PNG/JPEG/GIF/WebP/MP4/WebM decided by bytes; every other type including SVG, HTML, PDF is attachment. Always nosniff and CSP sandbox. Blob ETag strong hash with private immutable cache; path ETag weak from size/mtime/inode with private no-cache.
- ULT-166 proposals (need user approval): ULT-166 depends on child 2; update ULT-166 description to use file-store, no second store; optionally ULT-166 replaces web staged uploads with putBytes (ULT-166 scope).
- Corrections: earlier minor tied child 1 to files availability; wrong for store blobs. patterns.md exception must name native elements and the file source pattern, and keep text preview on files.read. Child 1 now touches server/, shared/, web and files (4 modules), so the review suggests either approving it as one child or splitting route+file source from preview-uses-URLs.
- Missing user decisions to settle before child 2/3: retention policy (referenced vs age limit), max file size/count/total, which paths an agent may send (including ~/.ultimate), and model-facing text for attachments.

Refinement in progress, #358196. Decision (user, message 3575): the shared content-addressed file store is a new core-tier extension `extensions/file-store/`, separate from optional `extensions/attachments`. Child 2 creates it and adds it to `docs/extensions/core-tier.md`; `attachments` stays optional and unchanged (composer uploads and 30-day sweep). The design follows the Opus 5.5 architecture review: a `FileStore` core service token (`putFile`, `putBytes`, `stat`), stored ids `sha256-<64 hex>`, blobs under `<home>/file-store/sha256/ab/<rest>` with `tmp/`, durable attachment refs hold name, size and MIME type, retention is mark-and-sweep from durable refs with a grace period, and a generic file-source export in server facets lets `web` serve `GET|HEAD /api/extensions/:name/files/:source/:key` with `files` serving `preview` and `file-store` serving `blob`. `web` owns admission, Range/ETag, safe headers, inline content allowlist (PNG, JPEG, GIF, WebP, MP4, WebM) and attachment disposition for every other type. Child 1 now touches `server/`, `shared/`, `web` and `files`; the possible split is a later question. Still open from review: ULT-166 dependency/description, retention/size/path/model-text decisions (can go to child refinements).

Refinement in progress, #358196. Decision (user, message 3577): after the epic is written, add a dependency from ULT-166 on the file-store child of ULT-193, and append to ULT-166 description that it uses the shared extensions/file-store from ULT-193 and builds no second image-only store. (The file-store child is child 2 in the three-child split; renumber if child 1 is split.) Open review points left to child refinements unless the user decides now: retention rule (referenced vs age), max file size/count/quota, allowed paths for agent sends, and model-facing attachment text.

Refinement in progress, #358196. Decision (user, message 3579): split old child 1 into two children, giving four children in order: (1) generic file-source route and contract in server/shared/web with the pattern exception; (2) files preview uses direct URLs, waits on 1; (3) shared core extensions/file-store, waits on 1; (4) agent-sent files on report_user and ask_user, waits on 1, 2 and 3. ULT-166 now depends on child 3 (the file-store child, renumbered from child 2).
<!-- SECTION:NOTES:END -->
