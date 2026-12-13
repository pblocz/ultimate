---
id: ULT-119
title: Add a settings flag to enable the landing queue
status: To refine
assignee: []
created_date: '2026-12-13T20:57:43Z'
updated_date: '2026-12-13T21:10:14Z'
labels:
  - lander
  - workspaces
dependencies: []
type: feature
ordinal: 151000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's request, in their words: "add a flag in settings to Enable landing queue. Landing queue should be enabled by default, but without it is the behavior that we have described. So the reference is the GitHub default and the GitHub queue."

The problem this follows from: a lander loops when another writer commits on the target branch while its checks run. The lander merges the submission into the target tip, runs the checks, tries to fast-forward, finds the target no longer at the tip it started from, and starts the whole attempt again, checks included (extensions/workspaces/lander.ts, lines 182, 831, 1112, 1185). On /repo/src this hit 6 of the last 14 landings, because the backlog extension commits ledger writes onto ulti-agent-main about every 8 minutes. The two reference behaviors are the GitHub default pull request merge, which does not block when the base moves and builds the merge commit at merge time, and the GitHub merge queue, which rebuilds the queued group and reruns its checks when the base moves.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Open question for refinement, and the user's answer when it comes: the request names two reference behaviors and one flag, but does not say which state of the flag gives which behavior. Either the flag on (the default) keeps the strict behavior that the lander has today, the GitHub merge queue model, and the flag off gives the GitHub default merge; or the flag on introduces the merge queue and the flag off is the GitHub default merge. The answer changes what gets built, so refinement must ask it before writing acceptance criteria.

Refinement in progress, #197797. Decision (user). The flag is `lander.queue` in the project's `.ultimate/settings.json`, next to `lander.checks` and `lander.push`, and it is on by default. On keeps today's behavior unchanged: when the target moves during the checks, the lander throws the attempt away, starts again on the new target tip and runs the checks again. Off gives the GitHub default merge: the lander lands the submission on the target tip as it stands at merge time, with no new check run. The user rejected the other reading of "enable the landing queue", where the queue merges several queued submissions into one integration and one check run, because it changes how every landing works and must blame one submission for a group failure. Source: the answer to the card "What does the flag turn on in its default state?" in #197797.
<!-- SECTION:NOTES:END -->
