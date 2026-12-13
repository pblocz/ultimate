---
id: ULT-104
title: Show a landing in green, with a dot on the phone's Views button
status: Done
assignee: []
created_date: '2026-12-12T23:20:50Z'
updated_date: '2026-12-13T02:47:09Z'
labels:
  - ui
milestone: m-6
dependencies: []
priority: medium
type: enhancement
ordinal: 130000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Improve how a landing is shown in the app: add a green dot above the yellow notification dot on the top bar on desktop, and on the Views button at the bottom on a phone. Make the lander's "landing" message green rather than purple. The aim is to match how a landing looks on a branch, where a landing is coded green.

The requester's words: "improve landing visualizing to add a green dot above the yellow notification dot on the top bar on desktop and on the views at the bottom. Make also the lander 'landing' message green rather than purple. This is to be aligned with how landing looks on branches, where landing is color coded to green."

Where these show today:
- The yellow mark is the waiting-question mark of `extensions/messages/waiting.tsx`, and the same count feeds the Views badge on a phone through `extensions/supercoordinator/shortcut.tsx` into `ViewsTrigger` in `web/src/app/views.tsx`.
- The purple is the fixed `ultimate` accent in `extensions/messages/accent.tsx`, which `extensions/messages/cards.tsx` gives every @ultimate sender. The lander writes its landing note as @ultimate.

Acceptance criteria come in refinement.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 While the lander queue holds a submission in the `landing` state, the mark is `landing`; else, when the newest landing of the index's outcomes is later than the seen time, the mark is `landed`; else there is no mark. Check: one test that builds the three cases from a queue entry, the index's outcomes and the seen time, and asserts the three marks.
- [x] #2 While the phone's drawer is open, a landing counts as seen, and a landing that arrives after it closes brings the fixed mark back. Check: one test of the seen time and the mark with the drawer closed, open, and closed again after a second landing.
- [x] #3 The mark is a green dot at the top-right corner of the Views grid icon, in `bg-success`: it has `animate-pulse-dot` in the `landing` state, none in the `landed` state, and nothing renders with no mark. Check: a static render of the mark in the three states asserts those classes and the empty case.
- [x] #4 The phone's bottom bar shows that green dot above the amber dot, beside the question count, in the landed state. Check: a 390 px screenshot of the bottom bar, compared with `backlog/assets/ult-104/landing-look.png`.
- [x] #5 For a lander whose submission lands, the sidebar row says `landing` in `text-success` and its avatar dot pulses in the same green; an idle lander keeps today's colours. Check: one test: the presence and word the sidebar computes for that lander, rendered in its row, gives `text-success` and the pulsing green dot, and an idle lander renders as today.
- [x] #6 The submit card's chip shows the landing step, with its elapsed time, in the success green; `queued #N` and `Landed …` keep today's colours. Check: a static render of the chip in the three states.
- [x] #7 The Info panel shows `this checkout · landing…` and the lander queue's current step in the success green; a queued item keeps today's colour. Check: a static render of those two lines for a landing submission and a queued one.
- [x] #8 The coding workflow README states the lander row's green landing and the phone's Views mark, with when it clears; the workspaces README states the green landing chip and checkout lines. Check: read those two sections.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

A landing is the result a user waits for, and the phone says nothing about it outside the branch that submitted: the Views button at the bottom shows only the amber count of questions that wait on the user. A landing that starts or finishes while the user reads another conversation leaves no mark where the user is.

The words that name a landing are purple, the colour of an agent that works, while a branch row already says `landing` in green.

**Why:** the user's words: "improve landing visualizing to add a green dot ... on the views at the bottom. Make also the lander 'landing' message green rather than purple. This is to be aligned with how landing looks on branches, where landing is color coded to green." Success: on a phone, the user sees at a glance that a landing runs, and that one landed since they last looked; and every place that names a landing in progress is green.

### Outcome

On a phone, the Views button shows a green dot that blinks while a submission lands and stays fixed until the user opens the sidebar, and every place that names a landing in progress is green.

### Approach

- The live state comes from the lander queue: one submission whose state is `landing` is enough.
- The newest landing is the one in the workspaces index's recent outcomes, which the server keeps in its document, so a page reload keeps the news. The tally's list of landings does not serve here: lineage writes no note when a root submits, and its entries carry the note's time, not the landing's.
- The mark reaches the core's Views button through a point beside `WaitingQuestions`, which the coding workflow provides.
- The seen time is one stored time for every lander, written while the phone's sidebar drawer is open.
- The colours are the theme's `text-success` and `bg-success`, the green of a landed branch row, and the blink is the app's `animate-pulse-dot`.

Approved look (a mock, not the built feature):

![The three states of the Views mark, the lander row before and after, and the submit card and Info panel before and after](../assets/ult-104/landing-look.png)

### Scope

**Size:** one branch: `web/` (one point and the mark), `extensions/coding-workflow/`, `extensions/workspaces/`, and the avatar mark in `extensions/conversations/` if it needs one.

**Non-goals:**
- Do not add a landing dot to the desktop title bar. The user deferred it: that bar has no notification dot today.
- Do not change the amber question dot, its count, or the rules that raise them.
- Do not store a record for each lander, nor a history of seen landings.
- Do not change the landing card, the lander's report card or the `Landed` list; they are green already.
- Do not turn green the live step rows (`running checks` and the rows under it): they name a step, not a landing.
- Do not change the collapsed Workspaces header (`N landing`): it counts queued submissions too, so green there would mark a wait as a landing. Fixing its wording is another task.
- Do not change the Tasks panel's `Landing` row: it names the lander's task, not a colour.
- Do not add a banner, a sound or a push notification.

**Files:**
- `web/src/sdk/types.ts` and `web/src/sdk/index.ts`: the point that carries the landing mark.
- `web/src/app/views.tsx`: the green mark on the Views button.
- `extensions/coding-workflow/`: the mark's state and its seen time, the lander row's green word and dot, the README, the tests.
- `extensions/conversations/marks.tsx`: the avatar dot's landing pulse, if the shared mark needs another kind.
- `extensions/workspaces/`: the submit card's chip, the Info panel's two landing lines, the README, the tests.
- `test/web/`: the mark's render test.

### Decisions

1. The green dot is for the phone only; the desktop dot is dropped for now. [user]
2. It blinks while a landing runs, and stays fixed when a landing has happened since the user last looked. [user]
3. Opening the phone's sidebar clears the fixed dot. [user]
4. Every place that names a landing in progress turns green: the lander row's word and avatar dot, the submit card's chip, the Info panel's `this checkout · landing…` and its lander queue step. [user]

### Choices I made

- The dot sits at the top-right corner of the Views grid icon, in `bg-success`, with the amber dot and the count unchanged: the same corner shape as the amber dot, so both show at once.
- The mark's states: `landing` wins over `landed`, and the newest landing of any lander counts, a submodule's lander included.
- The drawer is a state, not an event: while it is open, a landing counts as seen. A landing that arrives after it closes brings the fixed dot back.
- One seen time covers every lander, so no record per lander is needed.
- The blink is `animate-pulse-dot`, the app's existing pulse, so the dot keeps the rhythm of a working mark.
- The coding workflow provides the point: it owns the lander rows.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #159777.

Scope decision by the user: the green landing dot goes on the phone only, on the Views button at the bottom. The desktop dot is dropped for now. Reason: the desktop title bar has no notification dot today, so there is no yellow dot in that place to pair with (checked in the running app, `[data-ui=titlebar]` holds no dot). The user's words: "there is no dots, so let's ignore this for now for the desktop side. Let's consider this only for the mobile side, the green dots".

Second decision by the user: correct the lander's colours on desktop and on phone, not only on the phone. The lander's sidebar row says `landing` in `text-brand` (purple) while a submission lands (`extensions/coding-workflow/lander.tsx:88`), where a branch row says `landing` in `text-success` (green, `extensions/coding-workflow/root.tsx`).

Open: what the green dot means on the phone, a landing in progress or a landing since the user last looked. This changes whether the task adds a seen record.

Refinement in progress, #159777.

Decision by the user on the phone dot: it has two states. It blinks while a submission is landing, and it stays fixed when a landing has happened since the user last looked. The user's words: "let's do blinking while something is landing and fixed when something has landed since the last time you looked. So a combination of both cases". Blinking reuses the app's `animate-pulse-dot` (a 1.2 s opacity pulse), the same animation a working mark uses. The colour is `bg-success`, the green of a landed branch row. The dot sits at the top-right corner of the Views grid icon, above the amber question dot at its bottom-right corner.

The fixed state needs a stored "last looked" time, so the next question is which look clears it.

Refinement in progress, #159777.

Analysis requested by the user: how each clear rule works and how much each one complicates the task, plus a new candidate, "opening the sidebar on a phone clears the dot". The agent's finding: the shared machinery costs the same for every rule (one point in `web/src/sdk/types.ts` and its export, the dot in `web/src/app/views.tsx`, one provider hook in `extensions/coding-workflow/`, one registration line, plus tests). The rules differ by 5 to 20 lines and by behaviour:
- branch or @ultimate: compares the shown conversation with each landing's `from` and `root`;
- lander log: one set membership on the lander ids of `useWorkspaceIndex().landerConversations`;
- the three: the two above;
- phone sidebar: one effect on the drawer's open state (`useStore(state => state.ui.open?.phone?.sidebar)` with `useViewport()`), and a stray swipe clears the dot.
Source: code read in `extensions/coding-workflow/landed.tsx` (`useLandings`), `extensions/lineage/types.ts` (a landing carries `at`, `from`, `lander`), `web/src/app/views.tsx` (`ViewsTrigger`), `web/src/sdk/types.ts` (`WaitingQuestions`), `extensions/sidebar/state.tsx` (`useUiState`).

Refinement in progress, #159777.

Decision by the user on the clear rule for the fixed green dot: opening the phone's sidebar clears it. Chosen over the branch, @ultimate and the lander's log. The stored time is one number in the user's durable UI state, set to the newest landing time when the sidebar drawer opens on a phone. The user accepted the stated risk: a right swipe opens the drawer, so a stray swipe clears a landing the user did not read.

Mechanics for the implementation: `useViewport()` returns `phone` and `useStore((state) => state.ui.open?.phone?.sidebar)` gives the drawer's open state; both are exported by `web/src/sdk`. No core change is needed for the rule itself.

Open: which places that say `landing` turn green.

Refinement in progress, #159777.

Independent review by `refinement-review` (#163230), and the result of each finding.

- **The landing list was wrong (answered by the code).** Fixed: the draft read the newest landing from lineage's tally list. Lineage writes no landing note when the submitter is a root, and its `recent` action carries the note time, not the landing time (`extensions/lineage/server.ts`, `extensions/lineage/types.ts`). The workspaces index keeps the recent outcomes with `landedAt` in its durable document, so the Approach and criterion 1 read it (`extensions/workspaces/types.ts`, `extensions/workspaces/workspaces.ts`).
- **The mark-state test supplied states (minor).** Fixed: criterion 1 builds its three cases from a queue entry, the index's outcomes and the seen time.
- **The clear test supplied the drawer (minor).** Fixed: criterion 2 closes, opens and closes the drawer again.
- **A dot-only render could pass while the real button ignores it (minor).** Fixed: criterion 3 renders the mark's markup; criterion 4 looks at the real bottom bar in a screenshot.
- **The mock path did not exist (minor).** No change: the mock stays in `/home/node/refine/ULT-104/` until approval, then it is copied to `backlog/assets/ult-104/landing-look.png` (`references/ledger-write.md`).
- **The lander row test supplied a presence (minor).** Fixed: criterion 5 renders the presence and word the sidebar computes.
- **The chip tone test could pass while the chip keeps its class (minor).** Fixed: criterion 6 renders the chip, its elapsed time included.
- **The Info lines could keep their class (minor).** Fixed: criterion 7 renders the two lines.
- **Which labels "everywhere" includes (user).** No change: the user approved the four places named in the question. The live step rows, the collapsed Workspaces header (it counts queued submissions) and the Tasks panel's `Landing` row are non-goals, each with its reason.
- **A landing that finishes while the drawer is open (user).** Fixed by a stated choice: the drawer is a state, so a landing that arrives while it is open counts as seen, and one after it closes brings the fixed dot back. The choice is in "Choices I made".
- **Too much: a single numeric stored value and internal names.** Fixed: the draft asks for one seen time, with no storage key.
- **Too much: a required avatar presence variant.** Fixed: the draft asks only for the green pulsing dot; `extensions/conversations/marks.tsx` stays in the Files list as the allowed place for it.
- **Too much: the phone rule in both READMEs.** Fixed: each README states the rule for its own area.

Approved by the user on 2026-12-13 in #159777.

Rejected: a landing dot on the desktop title bar. The bar has no notification dot, so there is no yellow dot to pair with; the user deferred it.
Rejected: clearing the fixed dot by opening the branch that landed or @ultimate, by opening the lander's log only, and by opening any of those three. The user chose the phone's sidebar.
Rejected: a dot that shows only while a landing runs, and one that shows while a submission waits or lands. The user chose blinking while a landing runs, fixed until the sidebar opens.
Rejected: turning green the live step rows, the collapsed Workspaces header and the Tasks panel's `Landing` row. They name a step, a queued count and a task, not a landing.
Rejected: reading the newest landing from lineage's tally list. It misses a landing submitted by a root and carries the note's time; the workspaces index keeps the outcome's `landedAt` in its durable document.

Title changed to "Show a landing in green, with a dot on the phone's Views button" for the deferred desktop dot.

Refinement review (independent, `refinement-review` #163230), with the result of each finding:
- The landing list was wrong (answered by the code): fixed, the plan and criterion 1 read the workspaces index's outcomes.
- The mark-state test supplied states: fixed, criterion 1 builds its cases from a queue entry and the index's outcomes.
- The clear test supplied the drawer: fixed, criterion 2 closes, opens and closes it again.
- A dot-only render could pass while the real button ignores the dot: fixed, criterion 3 renders the mark and criterion 4 looks at the real bottom bar.
- The mock path did not exist yet: no change, the mock is copied to `backlog/assets/ult-104/landing-look.png`.
- The lander row test supplied a presence: fixed, criterion 5 renders the presence and word the sidebar computes.
- The chip tone could pass while the chip keeps its class: fixed, criterion 6 renders the chip and its elapsed time.
- The Info lines could keep their class: fixed, criterion 7 renders the two lines.
- Which labels "everywhere" includes: user decision, the four approved places; the rest are non-goals.
- A landing that finishes while the drawer is open: settled as a choice, the drawer is a state, so that landing counts as seen.
- Too much: a single numeric stored value and internal names: fixed, one seen time and no storage key.
- Too much: a required avatar presence variant: fixed, only the green pulsing dot is required.
- Too much: the phone rule in both READMEs: fixed, each README states its own area.

Branch evidence for criterion 4, #166565: the built result, not the mock. A throwaway faux-server e2e on the branch landed a real branch and asked a real question. The browser then took a 390 px screenshot of the phone bottom bar. The green dot sits at the top-right corner of the Views grid icon, the amber question dot below it, and the count 1 beside them. The dot had `data-landing-mark="landed"`, `bg-success` (oklch(0.76 0.14 155)), no animation, and a 6 px size. The same run shows the lander row, the submit card chip and the Info panel while a submission lands. The user approved the round from this image in #166565 on 2026-12-13.

![The built phone bottom bar, the enlarged Views button, the lander row, the submit card chip and the Info panel](../assets/ult-104/built-landing.png)

The throwaway test was deleted after the run; the run took 32 s.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 315f03d059c2cacb2fb6315affefc4615432c5d8 on ulti-agent-main (#24069), 4 commits.

Landings now read green in the app. The phone's Views button carries a green dot from the new `ultimate.landingMark` point: it pulses while a submission lands and stays fixed for a landing since the user last opened the phone's sidebar, which counts every landing as seen. The lander's sidebar row says `landing` in `text-success` with a pulsing green presence dot, and the submit card's chip, the Info panel's `this checkout · landing…` line and the lander queue step use the success green. Both READMEs state the new colours and the clear rule. The tests for the mark's three states, the drawn dot's classes, the seen time with the drawer closed and open, the lander row, the chip and the Info lines are in the branch, and the commits report `pnpm check` and the targeted test runs passing. Criterion 4's evidence is the branch note with the 390 px built screenshot, taken by a throwaway faux-server e2e that was deleted after the run, so that check cannot be repeated from the branch.
<!-- SECTION:FINAL_SUMMARY:END -->
