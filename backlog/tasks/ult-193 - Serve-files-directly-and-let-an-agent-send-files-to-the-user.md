---
id: ULT-193
title: Serve files directly and let an agent send files to the user
status: To refine
assignee: []
created_date: '2026-12-23T13:51:39Z'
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
