---
id: ULT-193
title: Serve files directly and let an agent send files to the user
status: Done
assignee: []
created_date: '2026-12-23T13:51:39Z'
updated_date: '2026-12-25T20:20:24Z'
labels:
  - files
  - messages
milestone: m-6
dependencies: []
type: epic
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
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

An agent cannot send a file of any type to the user in a conversation. `report_user` and `ask_user` take `images` only from the sender's own conversation entries, and a normal final answer cannot carry an attachment. A previewed file reaches the browser as base64 JSON: the `files` read action returns image data in JSON, and the preview builds a `data:` URL. PDFs, archives and other binary files stop at `Not a text file`. Existing transcript and tool-result images also stay on base64 JSON; ULT-166 owns them.

**Why:** the user's words: images can already be sent; an agent cannot send a video or any other file to the user, and previewing images or other files streams base64 blocks. Success: an agent sends any file to the user in a message, like Telegram, and the browser previews or downloads it directly from the server. The user wants one way to serve files, with one place where access rules can be added later, and no copies when the need is only to make a file available.

### Outcome

An agent can send files of any type in a `report_user` or `ask_user` message, and the browser previews or downloads previewed and sent files through one route, `/api/files/:handle`, from a core registry of file handles.

### Design

A handle is an opaque random ID (at least 128 bits from `crypto`) that the registry gives to one file. The registry keeps a durable metadata record per handle (real path, device and inode, size, modification time, name, MIME type, conversation, kind `send` or `preview`, creation time, and for a preview the first and last `read` time), never the bytes. Files are served live from their path. A repeated preview of the same real path and inode in the same conversation reuses its handle. Every rule of the registry applies to every kind, and every reader of file bytes goes through `Files.open`.

```text
agent: report_user { files: [path] }  or  user: click a path (file-preview.read)
  -> files.register(path, { conversation, kind }): regular file, readable, not on the deny list
  -> durable record; the message (and the tool result details) or the dialog keeps { handle, name, size, mimeType }
browser: <img>/<video>/<a download> GET /api/files/<handle>
  -> web: admit, plus Sec-Fetch-Site same-origin or none
  -> files.open(handle): open the real path with O_NOFOLLOW, fstat a regular file,
     realpath unchanged and same device and inode, not on the deny list, else refuse
  -> web streams the open file: Range, ETag, HEAD, Content-Type, disposition, nosniff, sandbox CSP
```

```mermaid
flowchart LR
  web["web (optional)<br/>route and HTTP"] -- need --> files["files (new, core)<br/>registry, rules, open"]
  preview["file-preview (optional, renamed)<br/>preview UI and read"] -- need --> files
  messages["messages (core)<br/>files on report_user and ask_user"] -- need --> files
```

Approved mock: ![ULT-193 mock](../assets/ULT-193/ULT-193-mock.png)

### Children

In order. Each child can land and work alone.

1. ULT-193.1 Add the core file registry and the file route: today's `files` extension is renamed `file-preview` (its action becomes `file-preview.read`, behaviour unchanged; `tsconfig.web.json`, comments, fixtures and the `coding-tools` README link follow); a new core-tier `files` extension holds the handle registry (`register`, `open` with the race-free same-file check, the deny list, durable records, service token, URL helper); `web` serves `GET|HEAD /api/files/:handle` behind `admit` plus the browser check, outside the reload `settling` set, with Range, ETag, the inline allowlist and safe headers; `docs/architecture/patterns.md` gets the native-element exception and `docs/extensions/core-tier.md` lists `files`. No wait. Landed as fbd4021.
2. ULT-193.2 Make the file preview use handle URLs: the deny list and every rule apply to every kind, with error codes; `file-preview.read` reads every file through `Files.register` and `Files.open` and returns the handle instead of base64; a protected file shows `This file is protected`; a new shared file view in `web/src/components/ai/` shows images and video by URL and the download panel from the approved mock; the dialog uses it, and every file gets a download control. Waits on child 1.
3. ULT-193.3 Let an agent send files to the user: `report_user` and `ask_user` take a `files` list of paths; `messages` registers each with kind `send`, refuses a protected or unreadable path with an error to the agent, keeps `{ handle, name, size, mimeType }` in the message and in the tool result details, and draws the approved cards (media tiles, file rows, download, loading and `File no longer available`) with the shared file view from child 2. Waits on children 1 and 2.

**Why this cut:** stage 1 spans `file-preview`, the new `files`, `web`, the shared web components, `messages` and the design documents, with three concerns: the registry and route, the preview with the shared file view, and the agent-facing send. Each child lands alone.

### Non-goals

- Do not copy or snapshot sent files; a later stage adds an optional snapshot flag on the send, with its cleanup rule.
- Do not add a cleanup rule for handle records in stage 1; the records hold metadata only.
- Do not record access to file bytes in stage 1; a next phase adds it as a rule at the registry's `open`.
- Do not tell a reason through the route; it answers `404` with no reason, and the preview gets the reason from `read`.
- Do not attach files to a normal final answer; Pi assistant messages have no attachment blocks.
- Do not send files to another conversation with `agent_message`.
- Do not deliver sent files through Telegram or another channel adapter.
- Do not move existing transcript or tool-result images; ULT-166 owns them and uses the registry.
- Do not change `extensions/attachments` or the staged uploads of `web/uploads.ts`.
- Do not change Markdown links or Markdown image syntax in messages.
- Do not add link tickets or signed URLs; the route uses `admit` and the browser check.

### Decisions

1. Scope: every file type, for sending and for direct preview. [user]
2. Serving: one durable registry of opaque handles and one route `GET|HEAD /api/files/:handle` behind `admit` plus the browser check (`Sec-Fetch-Site: same-origin` or `none`). Rejected: per-extension file sources with a path-keyed `preview` source and a hash-keyed `blob` source, because they give two ways to serve files with two security models and put paths in URLs. Rejected: signed capability URLs, because they skip admission and never expire in durable history. [user]
3. Stages: stage 1 serves files live from their path; a deleted file shows `File no longer available`; an optional snapshot flag on the send comes in a later stage. Rejected: a content-addressed copy store, because the need is to make files available, not to keep snapshots. [user]
4. A changed file: serve the current file while the path resolves to the same real path and a regular file; refuse a path that now resolves elsewhere. Rejected: refusing any change, because most edits replace the inode. [user]
5. The deny list: any regular file the server can read, except `<userHome>/.ultimate/secrets.json`, `<userHome>/.ultimate/env`, `<project>/.ultimate/env`, and any file named `.env` or `.env.*`; compared by real path and by device and inode, at `register` and at `open`, for every kind (Decision 13). [user]
6. Handle lifetime: durable for sends and previews, for audit; metadata only. A repeated preview of the same file in the same conversation reuses its handle, with first and last `read` time. No access record in stage 1. Rejected: in-memory preview handles; one record per read; a last-access time or access log in stage 1. [user]
7. Owners and names: a new core-tier extension `files` owns the registry and can grow with file policies; today's `files` is renamed `file-preview` and keeps the preview UI. Rejected: `files` moved to the core tier, and the registry inside `messages`. [user]
8. Inline and headers: inline only PNG, JPEG, GIF, WebP, MP4 and WebM, decided from the bytes; every other type is `attachment`; `nosniff` and a sandbox CSP on every response; native elements may GET the route, browser code still uses actions. [user]
9. Message paths: `files` on `report_user` and `ask_user`; Telegram left out with no follow-up. [user]
10. Split: three children; child 2 builds the shared file view and child 3 waits on children 1 and 2. Rejected: four children with the rename alone; the view in child 1; a view in each child. [user]
11. ULT-166 depends on ULT-193.1, and its description says it writes message image bytes to files, registers them with the core `files` registry and serves them through `/api/files/:handle`, with no second registry or route. [user]
12. Mock: the approved mock above (media tiles, file rows, states, video dialog, download panel, phone). [user]
13. One policy and one reader (messages 3648 and 3650): one path for files, so it is secured and audited in one place and any hardening applies to both previews and sends. Every rule of the registry applies to every kind; every reader of file bytes, text included, goes through `Files.open`; `register` reports a refusal with a code. Rejected: the deny list for sends only and a separate text reader in the preview. [user]

### Documentation

Each document goes in its child's Files list with a criterion:
- ULT-193.1: `docs/architecture/patterns.md` (native-element exception, a row in "Which channel", the one-route rule with its reason), `docs/extensions/core-tier.md` (today's core list and layer 1), `docs/extensions/actions.md` (the browser-only endpoint text), `docs/extensions/channel-host.md` (the web section), `extensions/files/README.md` (new), `extensions/file-preview/README.md` (renamed), `extensions/web/README.md`, and the link in `extensions/coding-tools/README.md`.
- ULT-193.2: `extensions/files/README.md`, `extensions/file-preview/README.md`, `docs/architecture/patterns.md` (one policy and one reader), `docs/extensions/core-tier.md`, `docs/extensions/renderers.md`.
- ULT-193.3: `extensions/messages/README.md`.
<!-- SECTION:PLAN:END -->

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

Draft 2 (unapproved), #358196

### Problem

An agent cannot send a file of any type to the user in a conversation. `report_user` and `ask_user` take `images` only from the sender's own conversation entries, and a normal final answer cannot carry an attachment. File bytes also reach the browser as base64 JSON when a path is previewed: the `files` read action returns image data in JSON, and the preview builds a `data:` URL. PDFs, archives and other binary files stop at `Not a text file`. Existing transcript and tool-result message images also stay on base64 JSON for now; ULT-166 owns moving message images into the file store and loading them at request time.

**Why:** the user's words: images can already be sent; an agent cannot send a video or any other file to the user, and previewing images or other files streams base64 blocks. Success: an agent sends any file to the user in a message, like Telegram, and the browser previews or downloads any previewed workspace file or sent file directly from the server.

### Outcome

An agent can send files of any type to the user in a `report_user` or `ask_user` message, and the browser previews or downloads any previewed workspace file or sent file directly from the server instead of base64 JSON. Existing transcript and tool-result images keep their current path until ULT-166 uses the shared store.

### Children

In order. Each child can land and work alone.

1. Add the generic file-source route and contract: `server/` loads a file-source export from server facets like `actions`; `shared/` holds the file-source ref and URL helper; `extensions/web` serves `GET|HEAD /api/extensions/:name/files/:source/:key` under `admit` plus the GET browser check, streams from an opened file handle with Range, ETag and safe headers, and gives a disabled owner 404. `docs/architecture/patterns.md` gets the narrow exception naming native elements and the file-source pattern; text preview stays with `files.read`. No dependency.
2. Make the file preview use direct URLs: `extensions/files` registers its preview file source, resolves paths, has `read` return file metadata and a URL instead of base64 image bytes, and renders inline image and video from the URL, text with a download control, and a download panel for PDFs, archives and other binary files. Waits on child 1.
3. Add the shared core file store: a new core-tier `extensions/file-store/` owns a content-addressed store under the home folder, a `FileStore` service (`putFile`, `putBytes`, `stat`), durable refs metadata, retention by mark-and-sweep with a grace period, and a blob file source that serves stored files by id through child 1. Add it to `docs/extensions/core-tier.md`. ULT-166 and child 4 use it. Waits on child 1.
4. Let an agent send files to the user: `report_user` and `ask_user` take a `files` list of paths; `messages` checks the paths, copies each file into the store, writes durable attachment refs (`id`, `name`, `size`, `mimeType`) and renders the approved attachment cards and preview/download links. Telegram stays out of scope. Waits on children 1, 2 and 3.

**Why this cut:** the work spans `server/`, `shared/`, `web`, `files`, `file-store` and `messages` with distinct concerns: the file-source route contract, the preview consumer, the shared store, and the agent-facing message tools. Each child lands alone; the route is a service for the preview, store and sent files, and the store is shared with ULT-166 instead of a second image-only store.

### Non-goals

- Do not attach files to a normal final answer; Pi assistant messages have no attachment blocks, and adding them changes the assistant message shape and browser renderer.
- Do not send files to another conversation with `agent_message`; the epic covers messages to the user.
- Do not deliver agent-sent files through Telegram or another channel adapter; the user left Telegram out with no follow-up.
- Do not move existing transcript or tool-result message images to URLs or files; ULT-166 owns that and uses the store from child 3.
- Do not move composer uploads from `extensions/attachments` into the store; that extension stays optional and unchanged.
- Do not change Markdown links or Markdown image syntax in messages; only the clickable path preview and the attachment cards open files.
- Do not add link tickets or signed capability URLs while the browser sends the admitted identity on same-origin requests.

### Decisions

1. Scope: every file type. Images can already be sent with `images`; this work adds video, PDFs, archives and every other file for sending and direct preview. [user]
2. Split: an epic with children in order: file-source route, file preview URLs, shared file store, agent-sent files. Rejected: one task, and later child 1 combining the route with the preview, because the route spans `server/`, `shared/` and `web` and has its own contract. [user]
3. File serving: GET/HEAD file-source routes on the `web` listener under `admit` plus the GET browser check, with no tickets or signed URLs. `docs/architecture/patterns.md` gets a narrow exception for native elements; browser control calls stay actions; text preview stays with `files.read`. Inline only safe raster images and video (PNG, JPEG, GIF, WebP, MP4, WebM) decided by bytes; every other type including SVG, HTML and PDF is an attachment; `nosniff` and a sandbox CSP on every response. [user]
4. Store: a new core-tier `extensions/file-store/`, separate from optional `attachments`, shared by child 4 and ULT-166. Content-addressed ids (`sha256-<64 hex>`), blobs under `<home>/file-store/sha256/ab/<rest>` with `tmp/`, metadata in durable refs, and retention by mark-and-sweep with a grace period. [user]
5. Message paths: files go on `report_user` and `ask_user`, the two paths that send to the user; a normal final answer cannot carry files. Telegram is left out, with no follow-up task. [user]
6. Existing transcript and tool-result images keep base64 JSON for now; ULT-166 owns moving message images into the store and serving them. [user]
7. ULT-166 relation: after the epic is written, add ULT-166's dependency on the file-store child (child 3) and append to ULT-166's description that it uses the shared `extensions/file-store/` and builds no second image-only store. [user]
8. Mock: the approved UI shows media tiles for image and video, file rows for other files, loading and unavailable states, the preview dialog with a video player and Range, and a download panel for PDFs and other binary files. The mock file is `/home/node/refine/ULT-193/ULT-193-mock.png`; attach it to ULT-193 after approval. [user]

## Refinement review

Reviews: the independent `refinement-review` of Draft 1 (Sonnet 5.5) and the Opus 5.5 architecture review. All findings resolved:

1. (user) Telegram delivery was not an existing path. Resolution: the user left Telegram out of ULT-193 with no follow-up task (message 3563); child 4 is web-only and Telegram is removed from scope.
2. (user) Store owner and tier were open. Resolution: the user chose a new core-tier `extensions/file-store/`; `attachments` stays optional and unchanged (message 3575). Child 3 owns it and updates `docs/extensions/core-tier.md`.
3. (user) The Outcome claimed no base64 JSON while transcript images stayed base64. Resolution: the user chose to leave transcript and tool-result images to ULT-166 (message 3567); the Outcome now covers previewed workspace files and sent files only.
4. (user) ULT-166's link to the store was unrecorded. Resolution: the user approved a dependency from ULT-166 on the store child and a description update (message 3577); Decision 7 records it and it is written after approval.
5. (minor) Child for the store has no user-visible result alone. Resolution: recorded in child 3 as a service with a blob file source; its consumers are child 4 and ULT-166, with fast tests in its own refinement.
6. (minor) The `web` to `files` seam was unnamed. Resolution: replaced by a generic file-source export loaded like `actions` in `server/`, with `files` exporting `preview` and `file-store` exporting `blob`; `web` owns HTTP and a disabled owner answers 404; stored blobs stay available when `files` is off.
7. (minor) Inline versus download rules were undefined. Resolution: Decision 3 sets the byte-sniffed inline allowlist, attachment disposition for every other type, nosniff and sandbox CSP, and keeps text preview on `files.read`.
8. (answered) The mock was not in the ledger. Resolution: attach `/home/node/refine/ULT-193/ULT-193-mock.png` to ULT-193 after approval and link it from the plan.
9. (second review) Child 1 touched four modules. Resolution: the user chose to split it into child 1 (route and contract) and child 2 (preview URLs) (message 3579); the children list now has four entries.
10. (second review, open for child refinements) Retention policy, max file size/count/quota, allowed paths for agent sends, and model-facing attachment text are not settled at epic level. Each belongs to child 3 or 4's own refinement.

**Documentation check:** all lasting design documents become true only as their children ship, so each belongs to that child's Files list and criteria: child 1 changes `docs/architecture/patterns.md` and `extensions/web/README.md`; child 2 changes `extensions/files/README.md`; child 3 changes `extensions/file-store/README.md` and `docs/extensions/core-tier.md`; child 4 changes `extensions/messages/README.md`. Nothing lands from this refinement branch.

**Checks:** the epic has no acceptance criteria and no code; each child gets its fast tests and UI checks in its own refinement. The mock is approved. Milestone `m-6` stays. Dependencies: child 2 waits on child 1; child 3 waits on child 1; child 4 waits on children 1, 2 and 3. The epic keeps no external dependency.

Refinement in progress, #367719. The user moved the refinement of ULT-193 from #358196 to #367719 and concludes #358196. The user asked for an analysis of Draft 2 and raised three concerns: two ways to serve files, security of the path-keyed preview URL, and copies of files when the need is to make files available. The decisions below replace parts of Draft 2 (unapproved), #358196, as named in each line. Decisions of Draft 2 that are not named here stay as recorded.

1. Serving design (user, discussion in #367719): one registry of file handles and one route. A handle is an opaque random ID that the registry gives to one file; the registry keeps a record per handle, and `web` serves `GET|HEAD /api/files/:handle` behind `admit`. Replaces Draft 2 Decision 3's per-extension file-source export and the two sources `preview` (path key) and `blob` (hash key), and Draft 2 children 1 to 3 as written. The `server/` and `shared/` file-source contract is dropped. Kept from Decision 3: no tickets or signed URLs, the inline allowlist (PNG, JPEG, GIF, WebP, MP4, WebM), `attachment` for every other type, `nosniff`, sandbox CSP, native-element exception in `docs/architecture/patterns.md`, text preview in the read action.
2. Stages (user, message 3599 and 3601): stage 1 serves files live from their path, with no copies. A file that disappears shows `File no longer available`. A later stage adds an optional snapshot flag on the send, which copies the file and maps the same handle to the copy, with a cleanup rule for copies. Replaces Draft 2 Decision 4 (content-addressed `extensions/file-store/`); no copy store in this epic.
3. Changed file (user, message 3603): the route serves the current file when the path still resolves to the same real path and to a regular file; it refuses when the path now resolves elsewhere (symlink swap). ETag from the current size, modification time and inode.
4. Agent sends (user, message 3605): the registry accepts any regular file that the server can read, except a deny list: Ultimate's `secrets.json` and `.env` files. Further access rules go in the registry later.
5. Handle lifetime (user, message 3607): handles for sent files and for previews are both durable, for audit. The registry stores metadata only (handle, real path, inode, size, modification time, name, MIME type, conversation, kind, creation time), never file bytes.
6. Owner (user, message 3609 and 3611): a new core-tier extension owns the registry, its rules, the open-and-check and the byte sniffing; it can grow later with file policies. The preview UI stays out of it. Module map: the registry extension (records, `register`, `open`, deny list, service token, URL helper, `docs/extensions/core-tier.md` at layer 1); `web` (route and all HTTP behaviour: Range, ETag, HEAD, headers, disposition); the preview extension (`read` keeps path resolution, returns facts and a handle for non-text files, dialog uses the handle URL); `messages` (`files` on `report_user` and `ask_user`, `register` with kind send, refs `{ handle, name, size, mimeType }`, cards from the approved mock). `web`, the preview extension and `messages` need the registry; the registry depends only on `lib/`.
7. Names (user, message 3615): the new core extension is `files`; today's `files` extension is renamed `file-preview`, so its action becomes `file-preview.read`. The rename moves no stored data; no other open task names `extensions/files`.
8. URL by hand (answer to the user, no decision): a handle URL opened in the browser serves the file under the same `admit` rules as the UI; inline types display, others download; a link from another site gets 403.

Still open: the child split, and the change to ULT-166. Draft 2 Decision 7 (ULT-166 depends on the file-store child) is not written to the ledger and no longer fits, because the file-store child no longer exists.

Refinement in progress, #367719. Decision (user, message 3619): split ULT-193 into an epic with three children. (1) Rename `files` to `file-preview` and add the new core `files` registry with the `web` route `GET|HEAD /api/files/:handle` and the native-element exception in `docs/architecture/patterns.md`; no wait. (2) Make the preview use handle URLs; waits on child 1. (3) Let an agent send files on `report_user` and `ask_user` with the approved cards; waits on child 1 only. Rejected: four children with the rename as its own child, because the user chose one fewer branch. Replaces the four-child split of Draft 2 (message 3579). Choice of #367719 (not a user decision): stage 1 has no cleanup rule for the durable handle records, because they hold metadata only; a rule can come later in the registry.

Refinement in progress, #367719. Decision (user, message 3621): after the epic is written, ULT-166 "Store message images as files and load them at request time" gets a dependency on ULT-193 child 1 (core `files` registry and the `web` route), and one line is appended to its description: it writes message image bytes to files, registers them with the core `files` registry and serves them through `/api/files/:handle`, with no second store, registry or route. Replaces Draft 2 Decision 7 and the approval of message 3577 (dependency on the file-store child).

Draft 3 (unapproved), #367719

Replaces Draft 2 (unapproved), #358196. Epic plan; no acceptance criteria (each child gets its own in its refinement).

### Problem

An agent cannot send a file of any type to the user in a conversation. `report_user` and `ask_user` take `images` only from the sender's own conversation entries, and a normal final answer cannot carry an attachment. A previewed file reaches the browser as base64 JSON: the `files` read action returns image data in JSON, and the preview builds a `data:` URL. PDFs, archives and other binary files stop at `Not a text file`. Existing transcript and tool-result images also stay on base64 JSON; ULT-166 owns them.

**Why:** the user's words: images can already be sent; an agent cannot send a video or any other file to the user, and previewing images or other files streams base64 blocks. Success: an agent sends any file to the user in a message, like Telegram, and the browser previews or downloads it directly from the server. The user wants one way to serve files, with one place where access rules can be added later, and no copies when the need is only to make a file available.

### Outcome

An agent can send files of any type in a `report_user` or `ask_user` message, and the browser previews or downloads previewed and sent files through one route, `/api/files/:handle`, from a core registry of file handles.

### Design

A handle is an opaque random ID that the registry gives to one file. The registry keeps a durable metadata record per handle (real path, inode, size, modification time, name, MIME type, conversation, kind `send` or `preview`, creation time), never the bytes. Files are served live from their path.

```text
agent: report_user { files: [path] }  or  user: click a path (file-preview.read)
  -> files.register(path, { conversation, kind }): regular file, readable, not on the deny list
  -> durable record; the message or the dialog keeps { handle, name, size, mimeType }
browser: <img>/<video>/<a download> GET /api/files/<handle>
  -> web: admit, then files.open(handle): same real path and a regular file, else refuse
  -> web streams the open file: Range, ETag, HEAD, Content-Type, disposition, nosniff, sandbox CSP
```

```mermaid
flowchart LR
  web["web (optional)<br/>route and HTTP"] -- need --> files["files (new, core)<br/>registry, rules, open"]
  preview["file-preview (optional, renamed)<br/>preview UI and read"] -- need --> files
  messages["messages (core)<br/>files on report_user and ask_user"] -- need --> files
```

### Children

In order. Each child can land and work alone.

1. Add the core file registry and its route: today's `files` extension is renamed `file-preview` (its action becomes `file-preview.read`, behaviour unchanged); a new core-tier `files` extension holds the handle registry (`register`, `open` with the same-real-path check, the deny list, durable records, service token, URL helper); `web` serves `GET|HEAD /api/files/:handle` behind `admit` with Range, ETag, the inline allowlist and safe headers; `docs/architecture/patterns.md` gets the native-element exception and `docs/extensions/core-tier.md` lists `files` at layer 1. No wait.
2. Make the preview use handle URLs: `file-preview.read` registers a `preview` handle for files that are not text and returns the facts and the handle instead of base64; the dialog shows images and video from the URL, gives text a download control, and gives every other file the download panel from the approved mock. Waits on child 1.
3. Let an agent send files to the user: `report_user` and `ask_user` take a `files` list of paths; `messages` registers each with kind `send`, refuses a deny-listed or unreadable path with an error to the agent, keeps `{ handle, name, size, mimeType }` in the message, and draws the approved cards (media tiles, file rows, download, loading and `File no longer available`). `messages` is core and cannot use the optional `file-preview` dialog; the larger view of a media tile uses the shared web components. Waits on child 1.

**Why this cut:** stage 1 spans `file-preview`, the new `files`, `web`, `messages` and two design documents, with three concerns: the registry and route, the preview consumer, and the agent-facing send. Each child lands alone; children 2 and 3 use child 1 and do not need each other.

### Non-goals

- Do not copy or snapshot sent files; a later stage adds an optional snapshot flag on the send, with its cleanup rule.
- Do not add a cleanup rule for handle records in stage 1; the records hold metadata only.
- Do not attach files to a normal final answer; Pi assistant messages have no attachment blocks.
- Do not send files to another conversation with `agent_message`.
- Do not deliver sent files through Telegram or another channel adapter.
- Do not move existing transcript or tool-result images; ULT-166 owns them and uses the registry.
- Do not change `extensions/attachments` or the staged uploads of `web/uploads.ts`.
- Do not change Markdown links or Markdown image syntax in messages.
- Do not add link tickets or signed URLs; the route uses `admit`.

### Decisions

1. Scope: every file type, for sending and for direct preview. [user]
2. Serving: one durable registry of opaque handles and one route `GET|HEAD /api/files/:handle` behind `admit`. Rejected: per-extension file sources with a path-keyed `preview` source and a hash-keyed `blob` source (Draft 2), because they give two ways to serve files with two security models and put paths in URLs. Rejected: signed capability URLs, because they skip admission and never expire in durable history. [user]
3. Stages: stage 1 serves files live from their path; a deleted file shows `File no longer available`; an optional snapshot flag on the send comes in a later stage. Rejected: a content-addressed copy store (Draft 2 `extensions/file-store/`), because the need is to make files available, not to keep snapshots. [user]
4. A changed file: serve the current file while the path resolves to the same real path and a regular file; refuse a path that now resolves elsewhere. Rejected: refusing any change, because most edits replace the inode. [user]
5. What an agent may send: any regular file the server can read, except Ultimate's `secrets.json` and `.env` files. [user]
6. Handle lifetime: durable for sends and previews, for audit; metadata only. Rejected: in-memory preview handles. [user]
7. Owners and names: a new core-tier extension `files` owns the registry and can grow with file policies; today's `files` is renamed `file-preview` and keeps the preview UI. Rejected: `files` moved to the core tier, and the registry inside `messages`. [user]
8. Inline and headers: inline only PNG, JPEG, GIF, WebP, MP4 and WebM, decided from the bytes; every other type is `attachment`; `nosniff` and a sandbox CSP on every response; native elements may GET the route, browser code still uses actions. [user]
9. Message paths: `files` on `report_user` and `ask_user`; Telegram left out with no follow-up. [user]
10. Split: three children as listed. Rejected: four children with the rename alone. [user]
11. ULT-166: after the epic is written, ULT-166 depends on child 1 and its description gets the line: it writes message image bytes to files, registers them with the core `files` registry and serves them through `/api/files/:handle`, with no second store, registry or route. [user]
12. Mock: the approved mock `/home/node/refine/ULT-193/ULT-193-mock.png` (media tiles, file rows, states, video dialog, download panel, phone); attach it to ULT-193 after approval. [user]

### Documentation check

Every lasting decision becomes true only when its child ships, so each document goes in that child's Files list with a criterion: child 1 changes `docs/architecture/patterns.md` (native-element exception and the one-route rule with its reason), `docs/extensions/core-tier.md`, `extensions/files/README.md` (new), `extensions/file-preview/README.md` (renamed) and `extensions/web/README.md`; child 2 changes `extensions/file-preview/README.md`; child 3 changes `extensions/messages/README.md`. Nothing lands from this refinement. The epic skips the independent review (no criteria); each child gets its own review.

### Ledger settings

Type `epic`; milestone `m-6` stays; no external dependency. Child 2 and child 3 depend on child 1. ULT-166 depends on child 1, as Decision 11 says.

Refinement in progress, #367719. Independent architecture review of Draft 3 (Opus 5.5, read-only subagent, at the user's request, message 3625). Verdict: sound for an epic, no blocker; ten findings. Sorted results (claims checked in the code by #367719):
1 (minor, web reload waits on file streams): `/api/files/...` matches the `settling` pattern in `extensions/web/server.ts:121`, and `drain` waits on it (`:127`). Draft fix: child 1 keeps the file route out of `settling`, as pages and extension actions are, so a reload does not wait on an open video stream.
2 (answered, browser check): `admit` admits a loopback request with no Origin before it reads `Sec-Fetch-Site` (`server/request-security.ts:41-45`), so on loopback a link from another site would pass. Draft 2 Decision 3 had "admit plus the GET browser check", and the user's later decisions did not remove it; Draft 3 dropped it by mistake. Draft fix: the route also requires `Sec-Fetch-Site: same-origin` or `none`, as `runAction` checks (`extensions/web/routes.ts:130`). This corrects the earlier answer in #367719 that a loopback `curl` reads a handle URL: it gets 403; the address bar still works.
3 (minor, race between check and open): draft fix for child 1: `open` opens the recorded real path with `O_RDONLY|O_NOFOLLOW|O_NONBLOCK`, runs `fstat` and requires a regular file, then requires that `realpath` of the recorded path is unchanged and that its device and inode match the open file, and streams from that open file.
4 (answered, deny list names): Ultimate's env files are `~/.ultimate/env` and `<project>/.ultimate/env` (`docs/settings.md:210`); the secrets file is `<userHome>/.ultimate/secrets.json` (`lib/secrets.ts:21`). The user's choice (message 3605) named "Ultimate's `secrets.json` and `.env` files" after a card that named `~/.ultimate/secrets.json` and `/repo/.env`. Draft fix: the deny list is `<userHome>/.ultimate/secrets.json`, `<userHome>/.ultimate/env`, `<project>/.ultimate/env` and any file named `.env` or `.env.*`, compared by real path and by device and inode, checked at `register` and at `open` for sends. It prevents mistakes and does not stop an agent with a shell. It applies to sends only; the preview keeps the `read` rules, as said in message 3605.
5 (the user, preview records grow): `useAction` calls `read` again on each mount and after each restart (`docs/extensions/actions.md:60-66`), so each would add a durable preview record. Ask the user.
6 (minor, sent refs after the log trim): cards find their message in the root log, which keeps 300 items (`extensions/messages/log.ts:20`, `cards.tsx:458-460`). Draft fix for child 3: also write `{ handle, name, size, mimeType }` into the tool result details, which the transcript keeps and a fork copies.
7 (the user, shared viewer by URL): `ToolImage` takes only base64 (`web/src/components/ai/tool.tsx:222`), and no shared video viewer exists. Children 2 and 3 both need an image and video view by URL and a download panel. Ask the user whether one child builds it and the other waits.
8 (answered, documentation gaps): add to the documentation check `docs/extensions/channel-host.md` (the web section), `docs/extensions/actions.md:121-122` (the browser-only HTTP endpoint), the "Which channel" table in `docs/architecture/patterns.md`, the list of today's core tier in `docs/extensions/core-tier.md`, and the link to `../files/README.md` in `extensions/coding-tools/README.md`.
9 (minor, rename details): child 1 also changes `tsconfig.web.json`, a comment in `extensions/coding-tools/ui.tsx`, and two test fixtures; a setting `extensions.disable: ["files"]` would then target the core extension (neither settings file here has it).
10 (minor, other gaps): handles use at least 128 random bits from `crypto`, as `web/uploads.ts` does; a reused worktree path serves the current file there, consistent with Decision 4; `register` writes in its own commit or the caller's transaction, settled in child 1; the record kind allows another kind for ULT-166. The ULT-166 line said "no second store", but ULT-166 still writes image bytes to files; draft fix of #367719's wording: "with no second registry or route".

Refinement in progress, #367719. Review finding 7, user decision (message 3627): child 2 builds the shared file view in `web/src/components/ai/` (image and video by URL, download panel) and uses it in the preview dialog; child 3 reuses it in the cards and waits on children 1 and 2. Replaces the order of message 3619 where child 3 waited on child 1 only. Rejected: child 1 builds the view (UI with no consumer); each child builds its own view (two viewers to keep alike).

Refinement in progress, #367719. Review finding 5, user decision (message 3629): a preview of the same real path and inode in the same conversation reuses its handle; the record keeps the time of the first and the last `read`. Rejected: one record per read, because re-mounts and restarts would add records with no limit. Draft fix of #367719 (not a user decision): the record's conversation is the one the `read` resolved the path against (the shown conversation, `#1` when none is shown).

Refinement in progress, #367719. Decision (user, message 3631): stage 1 does not record access to file bytes; the registry records only when a file is made available (send or preview). An access record is left to a next phase, as a rule at the registry's `open`. Rejected for stage 1: a throttled last-access time, and an access log.

Draft 4 (unapproved), #367719

Replaces Draft 3 (unapproved), #367719, after the architecture review. Changed lines are marked [changed]. Epic plan; no acceptance criteria (each child gets its own in its refinement).

### Problem

An agent cannot send a file of any type to the user in a conversation. `report_user` and `ask_user` take `images` only from the sender's own conversation entries, and a normal final answer cannot carry an attachment. A previewed file reaches the browser as base64 JSON: the `files` read action returns image data in JSON, and the preview builds a `data:` URL. PDFs, archives and other binary files stop at `Not a text file`. Existing transcript and tool-result images also stay on base64 JSON; ULT-166 owns them.

**Why:** the user's words: images can already be sent; an agent cannot send a video or any other file to the user, and previewing images or other files streams base64 blocks. Success: an agent sends any file to the user in a message, like Telegram, and the browser previews or downloads it directly from the server. The user wants one way to serve files, with one place where access rules can be added later, and no copies when the need is only to make a file available.

### Outcome

An agent can send files of any type in a `report_user` or `ask_user` message, and the browser previews or downloads previewed and sent files through one route, `/api/files/:handle`, from a core registry of file handles.

### Design

A handle is an opaque random ID (at least 128 bits from `crypto`) that the registry gives to one file. [changed] The registry keeps a durable metadata record per handle (real path, device and inode, size, modification time, name, MIME type, conversation, kind `send` or `preview`, creation time, and for a preview the first and last `read` time), never the bytes. [changed] Files are served live from their path. A repeated preview of the same real path and inode in the same conversation reuses its handle. [changed]

```text
agent: report_user { files: [path] }  or  user: click a path (file-preview.read)
  -> files.register(path, { conversation, kind }): regular file, readable; for a send, not on the deny list
  -> durable record; the message (and the tool result details) or the dialog keeps { handle, name, size, mimeType }
browser: <img>/<video>/<a download> GET /api/files/<handle>
  -> web: admit, plus Sec-Fetch-Site same-origin or none
  -> files.open(handle): open the real path with O_NOFOLLOW, fstat a regular file,
     realpath unchanged and same device and inode, else refuse
  -> web streams the open file: Range, ETag, HEAD, Content-Type, disposition, nosniff, sandbox CSP
```

[changed: browser check, open order, tool result details]

```mermaid
flowchart LR
  web["web (optional)<br/>route and HTTP"] -- need --> files["files (new, core)<br/>registry, rules, open"]
  preview["file-preview (optional, renamed)<br/>preview UI and read"] -- need --> files
  messages["messages (core)<br/>files on report_user and ask_user"] -- need --> files
```

### Children

In order. Each child can land and work alone.

1. Add the core file registry and its route: today's `files` extension is renamed `file-preview` (its action becomes `file-preview.read`, behaviour unchanged; `tsconfig.web.json`, comments, fixtures and the `coding-tools` README link follow); a new core-tier `files` extension holds the handle registry (`register`, `open` with the race-free same-file check, the deny list, durable records, service token, URL helper); `web` serves `GET|HEAD /api/files/:handle` behind `admit` plus the browser check, outside the reload `settling` set, with Range, ETag, the inline allowlist and safe headers; `docs/architecture/patterns.md` gets the native-element exception and `docs/extensions/core-tier.md` lists `files`. No wait. [changed]
2. Make the preview use handle URLs: `file-preview.read` registers (or reuses) a `preview` handle for files that are not text and returns the facts and the handle instead of base64; a new shared file view in `web/src/components/ai/` shows images and video by URL and the download panel from the approved mock; the dialog uses it, and gives text a download control. Waits on child 1. [changed]
3. Let an agent send files to the user: `report_user` and `ask_user` take a `files` list of paths; `messages` registers each with kind `send`, refuses a deny-listed or unreadable path with an error to the agent, keeps `{ handle, name, size, mimeType }` in the message and in the tool result details, and draws the approved cards (media tiles, file rows, download, loading and `File no longer available`) with the shared file view from child 2. Waits on children 1 and 2. [changed]

**Why this cut:** stage 1 spans `file-preview`, the new `files`, `web`, the shared web components, `messages` and the design documents, with three concerns: the registry and route, the preview with the shared file view, and the agent-facing send. Each child lands alone. [changed]

### Non-goals

- Do not copy or snapshot sent files; a later stage adds an optional snapshot flag on the send, with its cleanup rule.
- Do not add a cleanup rule for handle records in stage 1; the records hold metadata only.
- Do not record access to file bytes in stage 1; a next phase adds it as a rule at the registry's `open`. [changed]
- Do not apply the deny list to the preview; the preview keeps the `read` rules. [changed]
- Do not attach files to a normal final answer; Pi assistant messages have no attachment blocks.
- Do not send files to another conversation with `agent_message`.
- Do not deliver sent files through Telegram or another channel adapter.
- Do not move existing transcript or tool-result images; ULT-166 owns them and uses the registry.
- Do not change `extensions/attachments` or the staged uploads of `web/uploads.ts`.
- Do not change Markdown links or Markdown image syntax in messages.
- Do not add link tickets or signed URLs; the route uses `admit` and the browser check.

### Decisions

1. Scope: every file type, for sending and for direct preview. [user]
2. Serving: one durable registry of opaque handles and one route `GET|HEAD /api/files/:handle` behind `admit` plus the browser check (`Sec-Fetch-Site: same-origin` or `none`). Rejected: per-extension file sources with a path-keyed `preview` source and a hash-keyed `blob` source (Draft 2), because they give two ways to serve files with two security models and put paths in URLs. Rejected: signed capability URLs, because they skip admission and never expire in durable history. [user] [changed: browser check kept from Draft 2 Decision 3]
3. Stages: stage 1 serves files live from their path; a deleted file shows `File no longer available`; an optional snapshot flag on the send comes in a later stage. Rejected: a content-addressed copy store (Draft 2 `extensions/file-store/`), because the need is to make files available, not to keep snapshots. [user]
4. A changed file: serve the current file while the path resolves to the same real path and a regular file; refuse a path that now resolves elsewhere. Rejected: refusing any change, because most edits replace the inode. [user]
5. What an agent may send: any regular file the server can read, except `<userHome>/.ultimate/secrets.json`, `<userHome>/.ultimate/env`, `<project>/.ultimate/env`, and any file named `.env` or `.env.*`; compared by real path and by device and inode, at `register` and at `open`. [user] [changed: exact names]
6. Handle lifetime: durable for sends and previews, for audit; metadata only. A repeated preview of the same file in the same conversation reuses its handle, with first and last `read` time. No access record in stage 1. Rejected: in-memory preview handles; one record per read; a last-access time or access log in stage 1. [user] [changed]
7. Owners and names: a new core-tier extension `files` owns the registry and can grow with file policies; today's `files` is renamed `file-preview` and keeps the preview UI. Rejected: `files` moved to the core tier, and the registry inside `messages`. [user]
8. Inline and headers: inline only PNG, JPEG, GIF, WebP, MP4 and WebM, decided from the bytes; every other type is `attachment`; `nosniff` and a sandbox CSP on every response; native elements may GET the route, browser code still uses actions. [user]
9. Message paths: `files` on `report_user` and `ask_user`; Telegram left out with no follow-up. [user]
10. Split: three children; child 2 builds the shared file view and child 3 waits on children 1 and 2. Rejected: four children with the rename alone; the view in child 1; a view in each child. [user] [changed]
11. ULT-166: after the epic is written, ULT-166 depends on child 1 and its description gets the line: it writes message image bytes to files, registers them with the core `files` registry and serves them through `/api/files/:handle`, with no second registry or route. [user] [changed: wording "no second store" removed, because ULT-166 still writes image bytes to files]
12. Mock: the approved mock `/home/node/refine/ULT-193/ULT-193-mock.png` (media tiles, file rows, states, video dialog, download panel, phone); attach it to ULT-193 after approval. [user]

### Refinement review

Architecture review of Draft 3 by Opus 5.5 (read-only, at the user's request, message 3625); the skill does not require a review for an epic. Verdict: sound for an epic, no blocker. Each finding and its result:

1. Web reload waits on file streams. Fixed: child 1 keeps the route out of `settling` (Children 1).
2. Loopback request from another site passes `admit`. Fixed: the browser check from Draft 2 Decision 3, dropped by mistake in Draft 3, is back (Design, Decision 2, Children 1).
3. Race between the check and the open. Fixed: the open order in Design.
4. Deny list names files that do not exist. Fixed: exact names and comparison in Decision 5; the preview keeps the `read` rules (Non-goals).
5. Preview records grow with each mount. User decision (message 3629): reuse one handle per file and conversation, with first and last `read` time (Design, Decision 6).
6. Sent refs lost after the message log trim. Fixed: refs also in the tool result details (Children 3).
7. No shared view by URL. User decision (message 3627): child 2 builds it, child 3 waits on child 2 (Children 2 and 3, Decision 10).
8. Documentation gaps. Fixed: five places added to the documentation check.
9. Rename details. Fixed: listed in Children 1.
10. Other gaps. Fixed: 128-bit handles (Design); the ULT-166 wording (Decision 11). No change: a reused worktree path serves the current file there, as Decision 4 says; whether `register` writes in its own commit is for child 1's refinement.

The user also asked about access records (message 3631): left to a next phase (Non-goals, Decision 6).

### Documentation check

Every lasting decision becomes true only when its child ships, so each document goes in that child's Files list with a criterion:
- Child 1: `docs/architecture/patterns.md` (native-element exception, a row in "Which channel", the one-route rule with its reason), `docs/extensions/core-tier.md` (today's core list and layer 1), `docs/extensions/actions.md` (the browser-only endpoint text), `docs/extensions/channel-host.md` (the web section), `extensions/files/README.md` (new), `extensions/file-preview/README.md` (renamed), `extensions/web/README.md`, and the link in `extensions/coding-tools/README.md`. [changed]
- Child 2: `extensions/file-preview/README.md`.
- Child 3: `extensions/messages/README.md`.

Nothing lands from this refinement.

### Ledger settings

Type `epic`; milestone `m-6` stays; no external dependency. Child 2 depends on child 1; child 3 depends on children 1 and 2. ULT-166 depends on child 1, as Decision 11 says. [changed]

Approved by the user on 2026-12-25 in #367719, as Draft 4 (unapproved), #367719 ("Approve and refine the first child here", message 3633). Children: ULT-193.1 Add the core file registry and the file route; ULT-193.2 Make the file preview use handle URLs (depends on ULT-193.1); ULT-193.3 Let an agent send files to the user (depends on ULT-193.1 and ULT-193.2). Mock attached: ../assets/ULT-193/ULT-193-mock.png.
Rejected: one task, because the work spans several modules with distinct concerns.
Rejected: four children with the rename as its own child, because the user chose one fewer branch (message 3619).
Rejected: the Draft 2 four-child cut with a generic file-source route and a content-addressed file store, because the user chose one handle registry and live files.
Refinement review outcome (Opus 5.5 architecture review of Draft 3): no blocker; findings 1, 2, 3, 4, 6, 8, 9 and 10 fixed in Draft 4; findings 5 and 7 settled by the user (messages 3629 and 3627); access records left to a next phase (message 3631). Full report in the Draft 4 note.

Decision (user, messages 3648 and 3650, in the refinement of ULT-193.2 in #367719): one policy and one reader. "The design is a single path for files so it can be secured and audited in a single place and any hardening applies to both." The deny list and every later rule apply to every kind of registration (send and preview) at `register` and at `open`; the preview reads every byte, text included, through `Files.open`; `register` reports a policy refusal with a code that callers can read, and the preview shows `This file is protected`. Replaces approved epic Decision 5's "for a send only" and the non-goal "Do not apply the deny list to the preview; the preview keeps the `read` rules", and Draft 2's "text preview stays with `files.read`" as a separate reader (text still reaches the dialog in the `read` answer, read through the registry). The route still answers 404 with no reason. Affects ULT-193.1 (in implementation, #368668) and ULT-193.2 (in refinement). How the ULT-193.1 change is delivered is asked next.

Plan updated in #367719 with the user's approval of ULT-193.2 (message 3658): Decision 5 now applies to every kind, Decision 13 records one policy and one reader (messages 3648 and 3650), the non-goal "Do not apply the deny list to the preview" is replaced, child 2 and the Documentation list follow, and child 1 is marked landed as fbd4021.

Follow-up tasks created with the user's approval (#367719, message 3689), each in To refine, milestone m-6, no parent and no dependencies: ULT-198 "Snapshot a sent file on request" (the later-stage snapshot flag), ULT-199 "Record access to file bytes in the files registry" (the next-phase access record), ULT-197 "Clean up old records in the files registry" (a cleanup rule for `files.handles`).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
All three children landed on ulti-agent-main in /repo/src and are Done:
- ULT-193.1 Add the core file registry and the file route: landed as fbd4021 (18/18 criteria). New core-tier `files` extension (durable handle registry in `files.handles` on conversation 1, `register`, `registerIn`, `open`, deny list), today's `files` renamed `file-preview`, `web` serves `GET|HEAD /api/files/:handle` behind `admit` plus the browser check. Divergence recorded at landing: URL helper in `extensions/files/url.ts`, re-exported from `ui.tsx` (the approved plan correction).
- ULT-193.2 Make the file preview use handle URLs: landed as 744f0a2 (20/20). One policy and one reader (epic Decision 13): the deny list applies to every kind with error codes; the preview reads every byte through `Files.open`; images and videos load by handle URL, other files get the download panel, protected files show `This file is protected`; the shared file view in `web/src/components/ai/file-view.tsx`. Divergence: none.
- ULT-193.3 Let an agent send files to the user: landed as ec34edb (15/15). `files: [paths]` on `report_user` and `ask_user` (at most 20, registered with kind `send` in the message's commit, all or nothing), refs in the message and the tool result details, media tiles and file rows in the bubble and the Inbox question pane, user-only `files.check` on a row's click. Divergence: none in scope (internal drift in its notes).
Scope changes, each approved by the user and recorded: the registry change moved into ULT-193.2 (message 3652); the Inbox pane and the icon export in ULT-193.3 (messages 3675 and 3678). Follow-up tasks for the deferred stages: ULT-198 (snapshot flag), ULT-199 (access record), ULT-197 (record cleanup). ULT-166 depends on ULT-193.1 and can be refined. Not pushed; the `src` pointer in /repo is not committed.
<!-- SECTION:FINAL_SUMMARY:END -->
