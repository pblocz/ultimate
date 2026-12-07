---
id: ULT-60
title: Decide how agents drive the browser for testing
status: To refine
assignee: []
created_date: '2026-12-07T02:53:12Z'
labels:
  - agents
  - tools
dependencies: []
ordinal: 71000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I want to explore the best option to let agents drive the browser for testing. There is already a browser extension, and agents have used Playwright CLI."

What exists: the `browser` extension at `/opt/ultimate/extensions/browser` provides the `screenshot` and `browser` tools, and it is disabled in `/home/node/.ultimate/settings.json`. `playwright-core` is installed in `/opt/ultimate/node_modules`, and Chromium is in `~/.cache/ms-playwright`. In #43965 a scout found that agents drive a UI preview by starting a stand-alone server from the branch worktree with a Playwright script.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
