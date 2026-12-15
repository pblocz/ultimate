---
id: ULT-134
title: >-
  Document the design principles of each kind of conversation and the gaps in
  the docs
status: Done
assignee:
  - '@ultimate'
created_date: '2026-12-15T13:45:37Z'
updated_date: '2026-12-15T14:57:11Z'
labels:
  - architecture
  - docs
milestone: m-8
dependencies: []
type: docs
ordinal: 166000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (#244900): "the reason I want to update all this is to In a follow-up iteration, actually clean up some of these inconsistencies in the implementation, but for now this is a documentation task to document the design principles and anywhere that we are not we are missing the documentation."

The user's view of a branch (#244900): "a branch is an interactive bounded piece of work meant to be concluded".

The docs define each kind of conversation (branch, thread, subagent, standing agent, ordinary chat, automation run, lander, landing audit) in the README of the extension that owns it. No design page says what each kind is for and when to use it. The report in #244900 found these gaps:

1. `docs/architecture/conversations-and-branches.md` marks ULT-95.2 and ULT-116.3 as "not done yet". Both are Done.
2. Its list of "every conversation" leaves out the subagent, the lander and the landing audit.
3. No page lists the kinds and their metadata labels (`chat`, `thread`, `automation`, `coordinator`, `agent`, `lander`, the definition name of a subagent).
4. The purpose of an ordinary chat and of an automation run is not stated.
5. `subagents.started` uses `kind: child` for a subagent and an automation run, but `messages` gives the two different rights.
6. "Coordinator" has three meanings: the `coordinator` definition that runs a branch, the standing coordinator @ultimate, and the "coding coordinator" of the watchdog.
7. How each kind ends (landing, `conclude`, close X, `subagent stop`) is in four places.
8. No doc says when to use an isolated subagent and when to use a branch. Only the `branch-work` skill describes it.
9. `docs/subagents.md` reads as agent instructions and repeats `extensions/subagents/README.md`.

The task changes only the source repository `/repo/src`. The user chose to skip the separate refinement conversation and the separate implementation branch (#244900): the work happens in conversation #244900, in the shared `/repo/src` checkout. A follow-up iteration will change the implementation. This task changes no code.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `docs/architecture/conversations-and-branches.md` has a section "Kinds of conversation" with one row for each kind: ordinary chat, standing agent, branch, thread, subagent, automation run, lander, landing audit. Each row gives its purpose and when to use it, who can talk to it, how it ends, its metadata label, and the doc that owns it.
- [x] #2 The same page states the design principles of the choice between the kinds: the branch as one stream of interactive work that is meant to be concluded, the subagent as a bounded brief with one answer to its parent, and when to use an isolated subagent or a branch.
- [x] #3 The page names and defines each meaning of "coordinator". The lineage, supercoordinator and watchdog READMEs use those names.
- [x] #4 The page has a section "Known gaps in the implementation" that lists each place where the code does not follow the principles (for example `kind: child` for subagents and automation runs) and names the open task when one exists.
- [x] #5 The two out-of-date "not done yet" notes (ULT-95.2, ULT-116.3) are correct, and the list of "every conversation" names every kind.
- [x] #6 The owner README of each kind links to the new section, and `extensions/automations/README.md` states what an automation run is for.
- [x] #7 `docs/subagents.md` is written in STE as documentation, not as agent instructions, with normal line lengths. Content that repeats `extensions/subagents/README.md` can stay.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
User decisions (#244900, cards 2420 and 2422):
- Workflow exception: skip the separate refinement conversation and the separate implementation branch. Keep the approval card. The work happens in #244900 in the shared `/repo/src` checkout, so no lander or landing audit runs; the task is closed manually after the commit.
- Milestone m-8. No parent (the user skipped the question).
- Do not file the follow-up implementation task now.
- Gap 9 (`docs/subagents.md`) is in scope. User note: "On the Subagents, duplication is fine, but not the style."
- The user approved the scope and criteria 1 to 7.

Files: `docs/architecture/conversations-and-branches.md`, `docs/subagents.md`, and the `README.md` of `automations`, `lineage`, `subagents`, `supercoordinator`, `threads`, `watchdog`, `workspaces`.
Checks: `vp check` on the changed files, and a check of the changed links.

Work done in #244900 (not committed yet; waits for the user's review of the text).

Facts checked against the code before writing:
- Labels: `chat` (server/conversation-host.ts), `thread` (extensions/threads/server.ts), `automation` (extensions/automations/types.ts RunLabel), `coordinator` (lineage branch start), `agent` (extensions/subagents/server.ts), `lander` (extensions/workspaces/workspaces.ts), `landing-audit` (extensions/backlog/audit.ts).
- `SubagentsApi.createChild` emits `subagents.started` with `kind: 'child'` (extensions/subagents/server.ts), and automation runs (extensions/automations/providers/conversation.ts) and landing audits (extensions/backlog/audit.ts) use it.
- `messages` decides "subagent" with `parentIn`, the owner's `Subagents` record (extensions/messages/addresses.ts).
- The lander is ownerless and marked with `setStanding` (extensions/workspaces/workspaces.ts).
- The watchdog retries temporary provider errors up to four times (`RETRY_DELAYS_MS` in extensions/watchdog/server.ts).

Evidence by criterion:
1. New section "Kinds of conversation" in `docs/architecture/conversations-and-branches.md`, one row for each of the eight kinds.
2. New section "Which kind to use" on the same page.
3. New section "Coordinators and starters". `extensions/lineage/README.md` now says "branch coordinator"; `extensions/watchdog/README.md` says "standing coordinator" instead of "optional coding coordinator" and "branch coordinator"; `extensions/supercoordinator/README.md` separates the two.
4. New section "Known gaps in the implementation" with six items; ULT-116.6 and ULT-58 named.
5. The "not done yet" notes for ULT-95.2 and ULT-116.3 removed; the ULT-95.2 line now says the user can start a thread from any conversation except a thread (extensions/threads/README.md). The "every conversation" list names all eight kinds.
6. Links to the new section from the READMEs of lineage, subagents, supercoordinator, threads, workspaces, automations, watchdog and backlog. `extensions/automations/README.md` has a paragraph on what an automation run is for.
7. `docs/subagents.md` rewritten in STE with sections and lines of at most 120 characters. All facts kept.

Changes outside the drafted Files list, to show the user: `extensions/backlog/README.md` (one link; the landing audit's owner doc). Factual fix: `docs/subagents.md` and `extensions/subagents/README.md` said one watchdog retry; the code does up to four.

Checks:
- `npx vp fmt` then `npx vp fmt --check` on the 10 changed files: "All matched files use the correct format."
- Relative link and anchor check (/tmp/linkcheck.mjs, a Node script over the 10 files): "58 links, 0 broken".
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Committed as 7c472541f on ulti-agent-main in /repo/src, directly in the shared checkout. The user approved this workflow exception, so no lander or landing audit ran. The user approved the scope, the text, and the two changes outside the drafted Files list (the backlog README link and the watchdog retry correction) in #244900.

`docs/architecture/conversations-and-branches.md` now has four new sections: Kinds of conversation (eight kinds with label, purpose, who each talks to, how each ends, and the owner doc), Which kind to use, Coordinators and starters, and Known gaps in the implementation (six gaps, as input for the follow-up iteration). The out-of-date ULT-95.2 and ULT-116.3 notes are fixed, and the "every conversation" list names all kinds. `docs/subagents.md` is rewritten in STE. Eight READMEs link to the new section. The lineage, watchdog and supercoordinator READMEs use "branch coordinator" and "standing coordinator".

Checks: `npx vp fmt --check` on the 10 files passed. A relative link and anchor check found 58 links and 0 broken. No code changed, so no test applies.
<!-- SECTION:FINAL_SUMMARY:END -->
