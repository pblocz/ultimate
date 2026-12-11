---
id: decision-3
title: >-
  Agentic landing gates report a dirty pass on the landing card and in the
  branch
date: '2026-12-08T22:37:08Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
A landing gate returns `{ result: 'passed' }` or `{ result: 'blocked'; message }` (ULT-34.6). A pass carries no text. An agentic gate, such as `backlog.audit` (ULT-34.7), can pass with findings that the user must verify. Example: a listed file that did not change, or a finding that the agent accepted because of an override reason.

In the ULT-34.7 refinement the user said: "Gates like this that are agentic gates can send notes and add these additions to the landing card." Also: "a clean pass already had a tick on the lander gate that is built by default. A dirty pass should leave a custom note on the lander itself, that's the UI element of this, and should leave the same note on the conversation." (#62703, messages 1087 and 1093; ULT-34.7 decisions 11, 22 and 25.)
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
A landing gate that runs an agent reports a pass with findings (a dirty pass) in two places:
- the landing card, through `LandingCardAdditions`;
- the submitting branch, through `LineageApi.leaveNote`, with the same text and the ID of the agent's conversation.

A clean pass and a block add nothing more. The lander rows and the submit result already show them.

The extension that owns the gate does this with the existing points. The Workspaces gate contract does not change.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
- The user can verify each dirty pass from the landing card or from the branch.
- Each gate keeps its own record of its findings, keyed by the submitter ID and the source entry, so every card of that submission shows them, landed or failed.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
- The finding only in the agent's conversation: the user must find and open that conversation.
- The finding in the task notes: one ledger write for each dirty pass.
- A generic report field in the gate verdict, which Workspaces shows: reusable, but it changes the ULT-34.6 contract. Not chosen for ULT-34.7.
<!-- SECTION:ALTERNATIVES:END -->

