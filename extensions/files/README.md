# Files

The core file-handle registry: one durable map from opaque handles to file records on conversation 1, the `Files`
service, and the access rules for every file. The web channel serves `GET|HEAD /api/files/<handle>` from these
records. It copies no file and records no access to the bytes in stage 1, and it keeps metadata only.

The deny list and every later rule apply to every kind of registration, to a preview and to a file an agent sends
alike, at `register` and at `open`. Every reader of file bytes goes through `Files.open`.

## Service

`Files` (`api.ts`) is a core-tier service: other extensions `need` it.

- `register(path, { conversation, kind })` reads the absolute `path` before any transaction, then writes the record in
  its own commit. It answers `{ handle, name, size, mimeType }`. Its errors carry a `code` that callers read:
  `not-found` with `File not found: <path>`, `unreadable` with `Cannot read file: <path>`, `not-file` with
  `Not a regular file: <path>`, and `protected` with `This file is protected: <path>` when the file is on the deny
  list.
- `registerIn(tx, path, { conversation, kind })` does the same inside the caller's transaction `tx`, so the record
  commits with the change that names it.
- `open(handle)` opens the current file at the recorded real path, or answers `undefined` when the handle cannot be
  served. It checks that the path still resolves to the recorded real path and to a regular file, that the opened
  descriptor is the file at the path now, and that the file is still off the deny list.

A handle is 32 lowercase hex digits from 16 random bytes (128 bits). Its URL is `/api/files/<handle>`, and
`fileUrl(handle, { download })` in `ui.tsx` (from `url.ts`) builds the view or `?download=1` form for browser code.

`kind` is `preview` for a path the preview shows, or `send` for a file an agent sends to the user. A second `preview`
registration of the same real path and inode in the same conversation reuses its handle and updates only its last
`read` time. Every other registration gets a fresh handle.

## Actions

- `files.check { handle } → { available }` is user-only (`userActions` in `server.ts`, ref in `refs.ts`). It runs
  `Files.open(handle)` and closes the opened file at once. It answers `available: false` when nothing opens: an
  unknown handle, a deleted or moved file, or a file on the deny list. A message file row calls it before it
  downloads.

## Records

Records live in the exported document `files.handles` on conversation 1: a map from handle to record. A record holds
the real path, device, inode, size, modification time, name, MIME type, conversation, kind and creation time; a
preview record also holds its first and last `read` time. Stage 1 never deletes a record.

## Type and disposition

`open` decides the inline type from the current bytes for PNG, JPEG, GIF, WebP, MP4 and WebM; only those six can be
`inline`. Every other file is an `attachment`. Its `Content-Type` comes from its name, or is
`application/octet-stream` when the name maps to one of the six inline types but its bytes do not match. The web route
applies the disposition, `?download=1`, the ranges and the safe headers; see [web](../web/README.md#file-route).

## Deny list

A registration refuses, and `open` refuses later for a handle of any kind, these files:
`<userHome>/.ultimate/secrets.json`, `<userHome>/.ultimate/env`, `<project>/.ultimate/env`, and any file whose real
name is `.env` or starts with `.env.`. The three fixed files match by real path and by device and inode; the names
match by the real path's base name. A refusal is a `protected` error whose message is `This file is protected: <path>`.
The deny list protects the bytes of a file, not its name: a list of the entries in a folder registers nothing, so it
can show the name of a protected file, and a registration or an open of that file still refuses.
