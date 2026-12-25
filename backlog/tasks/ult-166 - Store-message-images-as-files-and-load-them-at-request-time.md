---
id: ULT-166
title: Store message images as files and load them at request time
status: To refine
assignee: []
created_date: '2026-12-18T16:36:49Z'
updated_date: '2026-12-25T13:59:19Z'
labels: []
dependencies:
  - ULT-193.1
type: epic
ordinal: 200000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Long-term fix for the four-image limit on a message (Option A in the ULT-165 investigation).

The user's words from the ULT-165 discussion: "there seems to be a limit on four attachments or at least four images on a message. Is there a reason for that?" and "Okay, let's create a task to find an alternative way because this is really not good." On 18 December 2026 the user said: "do option d first as the minimal change, and create the epic for option A the long term fix."

This epic holds the peer-style design seen in Hermes Agent and Nanobot. Each image uploads to a content-addressed file store on the host, and the message entry keeps a reference instead of base64 bytes. A model request hook loads the referenced images into image blocks for models that accept images, and uses a text placeholder or description for models without it. Transcript previews, forwarding, question cards, branch first messages, Telegram, retention, replay and provider limits are built on the file store.

The interim minimal change (staged upload, request-time image budget) is ULT-165. Research and sources are in backlog doc-4: `backlog/docs/investigations/doc-4 - Images-on-a-message-the-four-image-limit-and-alternatives.md`. Children and their order come in this epic's own refinement.

Approved in ULT-193 (#367719): this epic writes message image bytes to files, registers them with the core `files` registry from ULT-193.1 and serves them through `/api/files/:handle`, with no second registry or route.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
