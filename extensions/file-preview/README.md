File previews and the Files panel: a path in a message, the path of a read, write or edit tool card, or a file in the
Files panel's tree opens the file's preview in a dialog over the conversation, so a reader sees the files on disk
without leaving it.

The extension folder is `file-preview`. The core `files` extension owns the `files` name, so a setting
`extensions.disable: ["files"]` names that core extension and not this preview.

## How it works

- **A path in a message.** `web.tsx` registers an `inlineCode` renderer. A code span that names a file becomes that
  span, still in its code look, underlined with dots, and a click opens the dialog. A span that does not name a file
  keeps its code, so `application/json` and `pnpm test` stay plain, and a task ID still reaches the chip `backlog`
  draws, because the renderers compose and this one returns what the earlier one made.
- **A path on a tool card.** `coding-tools` is a core-tier extension, so it may not import this optional one. It
  declares the web point `coding-tools.file-preview` (`FilePreview` in `extensions/coding-tools/ui.tsx`), and this
  extension fills it with `PathControl`: the path as a control of its own on the card's header. Without a provider a
  card keeps the header it has.
- **One reader through the registry.** The user-only action `read { path }` (`refs.ts`) registers the file through the
  core `Files` service (`Files.register`) as a `preview` handle of the shown conversation, then opens it with
  `Files.open`. Every byte the preview reads comes through `Files.open`: it is the one reader of file bytes, and every
  rule of the registry applies to a preview as it does to a file an agent sends. The answer is one of:
  - `{ state: 'text' | 'cut', path, text, size, handle }`. A text file, with the handle of its registered preview.
    A file above 256 KB (`limits.ts`) answers `cut` with its first 256 KB and its full size.
  - `{ state: 'binary', path, handle, name, size, mimeType }`. Any other file: an image, a video, a PDF, an archive
    or any other non-text file. It answers the handle, name, size and MIME type and no file data.
  - `{ state: 'missing', path }`. No folder holds a regular file at the path, or the file went away before it opened.
  - `{ state: 'protected', path }`. The file is on the deny list (a secret, an env file or a `.env` file). It answers
    no text and no handle.

  A repeated read of the same file in the same conversation reuses its preview handle. An absolute path and one that
  starts with `~/` are read as written. Any other path resolves against the first folder in order that holds a file:
  the shown conversation's working directory (the project root when the call names a conversation the harness does
  not list), the project root, then each folder of the project's `folders` setting in setting order. The preview
  needs that order because a message can name a path of a configured folder outside the workspace. A path that is not
  a regular file, such as a folder or a named pipe, passes the read to the next folder. The first folder that holds a
  regular file wins: a protected file there answers `protected` and stops. A path that no folder holds as a regular
  file, such as a file that went away before it opened, answers `missing`. The open does not wait, so a pipe with no
  writer answers at once. Any other failure rejects, and the dialog says it could not read the file, also when a later
  read of a file it already showed fails. The action is user-only because a person clicks a path and the card shows
  what its own call read; no agent tool reaches it. It can read any path the agent can read, because the reader may
  click a path outside the conversation's folder.

- **Text by content, not by name.** The bytes decide: a NUL byte, or bytes that are not UTF-8, mean a file that is not
  text, whatever its extension. A cut decodes in streaming mode, so a character the cap split is held back and every
  other byte that is not UTF-8 still keeps the file not text. So a text file with an unknown or absent extension
  opens. Any other bytes answer `binary` with the file's facts, whatever its type or size. A file in another
  encoding, such as UTF-16, is not text here.
- **The dialog.** The header names the path and gives a `Download the file` control to the attachment URL of the
  handle, with `?download=1`. For a text file it also shows the line count, the size and a copy control, and the body
  is the code block with line numbers, colored by the file's extension. A file above 256 KB shows its first 256 KB
  with a note that names its full size, and its copy control copies that first 256 KB, named `Copy the preview`; text
  within the cap copies whole. A click outside the dialog and Escape close it, and the control that opened it takes
  the focus again.
- **The shared file view.** A file that is not text shows the shared file view in `web/src/components/ai/file-view.tsx`
  from the handle URLs (`fileUrl` in `extensions/files/ui.tsx`). The view imports no extension; the caller passes the
  inline URL and the download URL.
- **An image in the dialog.** An image shows through the shared image view from its inline URL, in a dialog that hugs
  it, up to 94% of the window width and the window's height; a larger image scales down with its aspect ratio kept,
  and a small image shows at its own size. A click on the image opens the full view. Its header has an
  `Open the image in a new tab` link to the inline URL with `target="_blank"` and `rel="noopener"`, beside the
  download control.
- **A video in the dialog.** A video plays from its inline URL in a dialog that hugs it as the image dialog does,
  with the browser's controls. The video loads only its metadata until the user plays it, so opening a large video
  does not stream it all, and it seeks through the Range support of the file route.
- **Any other file in the dialog.** A PDF, an archive or any other file that is not text, image or video shows the
  download panel: the file icon, the name, the type label and the size (`PNG image`, `JPEG image`, `GIF image`,
  `WebP image`, `MP4 video`, `WebM video`, `PDF document`, `ZIP archive`, or `File` for any other type), and a
  `Download <name>` link to the download URL with the `download` attribute.
- **A protected file in the dialog.** The dialog shows the line `This file is protected`, with no content and no
  download control.
- **A media load error.** An image or a video whose element reports a load error shows `File no longer available`
  and no media element.
- **A code span names a file** (`path.ts`) when it holds no space, a `/`, and a last segment with a `.`, or when it
  starts with `/` or `~/`. A span that starts with a URL is not a file: it starts with a scheme before `://`, or its
  first part is a host name, as in `example.com/a.html`. A URL stays plain code because the preview reads the span as
  a path, so it cannot open a URL. This also keeps a relative path through a folder with a dot, such as `a.b/c.ts`,
  plain. Every file span looks clickable, so the reader learns on the click whether the file is there and what it
  holds.

Only a clickable path opens a file preview: an inline code span shaped like a file path in a message, the path on
a read, write or edit card, or a file row of the Files panel. Markdown links `[text](path)` and Markdown image syntax
`![alt](path)` to a local file stay Markdown and do not open the preview.

## The Files panel

The right panel's **Files** tab (after Git; ⌘K **Show files**) shows a tree of one root folder. A click on a folder
opens or closes it, and a click on a file opens the preview dialog above for the file's absolute path, with the path
relative to the root in its header.

The panel lives here, not in an extension of its own, because it is the same concern: show the user the files on disk.
It reuses the dialog and the folder rules of the preview. An extension of its own would need a new contract for the
dialog of this optional extension.

- **Roots.** The user-only action `roots` (`refs.ts`) answers the roots for the shown conversation, in this order:
  `This conversation` (the conversation's working directory), `Project` (the project root), each folder of the
  project's `folders` setting that exists, in setting order and named by its last path segment, `Home` and
  `File system` (`/`). A folder that two roots share shows once, with the first label, so `Project` is not offered
  while the conversation works in the project root. A `folders` setting that does not parse offers no folder, and
  the other roots still show.
- **The picked root.** The panel keeps the root's `key` in its durable UI state, not its path: `conversation`,
  `project`, `folder:<path>`, `home` or `system`. So `This conversation` follows the shown conversation, and a kept
  root that the answer lacks shows the first root. The open folders are kept there too, by absolute path.
- **One folder.** The user-only action `list { path }` answers the entries of the folder at an absolute path, and
  refuses a path that is not absolute. It answers each entry's name and kind, folders first, then files, each in name
  order without case; a link counts as the kind of its target, and a broken link as a file. Every entry shows, with
  dotfiles, `.git` and `node_modules`, because the preview can read any path that the agent can read. A folder shows
  at most its first 1000 entries in that order (`MAX_ENTRIES` in `limits.ts`), with the line
  `Showing 1000 of <total> entries`, so a folder such as `/proc` stays fast. A folder that cannot be read, or that is
  gone, answers `unreadable`, and the panel shows `Cannot read this folder` under its row.
- **Names, not bytes.** `list` reads the names in a folder only. It registers nothing, so the tree shows the name of
  a protected file such as `.env`; every byte of a file still goes through `Files.open` in `read`, so its preview says
  `This file is protected`. The [deny list](../files/README.md#deny-list) states the same rule.
- **Fresh reads.** `list` is a poll action (`pollActions`). Each open folder reads again every 10 seconds while the
  panel is open, and at once on the refresh control, so the files an agent writes appear. A closed panel reads
  nothing, also on a phone, where the overlay keeps it mounted.
