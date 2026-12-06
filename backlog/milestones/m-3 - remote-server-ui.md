---
id: m-3
title: "Remote server UI"
---

## Description

Improve the UI for a remote server: how a person connects to it, which server is active, and what each surface shows while the app talks to it.

Today the remote side lives in the server: `server/main.ts`, `server/request-security.ts` and `shared/events.ts` name the remote host and Tailscale. `web/src` has no remote surface yet, so the UI work starts from nothing rather than from an existing screen.

The user asked for this milestone while filing ULT-19 (file preview on click), and chose it over a file-preview milestone.
