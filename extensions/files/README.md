File previews: a path in a message, or the path of a read, write or edit tool card, opens the file's text in a dialog over the conversation, so a reader sees the whole file without leaving it.

## How it works

- **A path in a message.** `web.tsx` registers an `inlineCode` renderer. A code span that names a file becomes that
  span, still in its code look, underlined with dots, and a click opens the dialog. A span that does not name a file
  keeps its code, so `application/json` and `pnpm test` stay plain, and a task ID still reaches the chip `backlog`
  draws, because the renderers compose and this one returns what the earlier one made.
- **A path on a tool card.** `coding-tools` is a core-tier extension, so it may not import this optional one. It
  declares the web point `coding-tools.file-preview` (`FilePreview` in `extensions/coding-tools/ui.tsx`), and this
  extension fills it with `PathControl`: the path as a control of its own on the card's header. Without a provider a
  card keeps the header it has.
- **The read.** The user-only action `read { path }` (`refs.ts`) answers `{ state: 'text' | 'cut', path, text, size }`,
  `{ state: 'missing', path }` or `{ state: 'binary', path, size }`. An absolute path and one that starts with `~/`
  are read as written. Any other path resolves against the first folder in order that holds a file: the shown
  conversation's working directory (the project root when the call names a conversation the harness does not list),
  the project root, then each folder of the project's `folders` setting in setting order. The preview needs that order
  because a message can name a path of a configured folder outside the workspace. A path that is not a regular file,
  such as a folder or a named pipe, passes the read to the next folder. It is user-only because a person clicks a path
  and the card shows what its own call read; no agent tool reaches it. It reads any path the agent can read, because
  the reader may click a path outside the conversation's folder. A path that no folder holds as a regular file, such as
  a file that went away before it opened, answers `missing`. The open does not wait, so a pipe with no writer answers
  at once. Any other failure rejects, and the dialog says it could not read the file, also when a later read of a file
  it already showed fails.
- **Text by content, not by name.** The bytes decide: a NUL byte, or bytes that are not UTF-8, mean a file that is not
  text, whatever its extension. A cut decodes in streaming mode, so a character the cap split is held back and every
  other byte that is not UTF-8 still keeps the file not text. So a text file with an unknown or absent extension opens,
  and a picture, an archive or a PDF answers `Not a text file` with its size. A file in another encoding, such as
  UTF-16, is not text here.
- **The dialog.** The path, its line count and size, a copy control, and the text with line numbers, colored by the
  file's extension. A file above 256 KB (`limits.ts`) shows its first 256 KB with a note that names its full size, and
  its copy control copies that first 256 KB, named `Copy the preview`; text within the cap copies whole. A click
  outside the dialog and Escape close it, and the control that opened it takes the focus again.
- **A code span names a file** (`path.ts`) when it holds no space, a `/`, and a last segment with a `.`, or when it
  starts with `/` or `~/`. A span that starts with a URL is not a file: it starts with a scheme before `://`, or its
  first part is a host name, as in `example.com/a.html`. A URL stays plain code because the preview reads the span as
  a path, so it cannot open a URL. This also keeps a relative path through a folder with a dot, such as `a.b/c.ts`,
  plain. Every file span looks clickable, so the reader learns on the click whether the file is there and is text.

Images, PDFs and other files that are not text get the one line and nothing more; rendering them is a later iteration.
