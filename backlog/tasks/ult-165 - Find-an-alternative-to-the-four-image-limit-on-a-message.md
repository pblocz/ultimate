---
id: ULT-165
title: Find an alternative to the four-image limit on a message
status: To refine
assignee: []
created_date: '2026-12-18T14:35:54Z'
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
