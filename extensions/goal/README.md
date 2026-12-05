A hands-off goal belongs to the conversation where you start it. That conversation records decisions, receives the reminder, and leaves the report. If no conversation is selected, Start uses the existing default conversation. Old goals without a saved conversation keep their coding coordinator.

## Flow

1. The user opens ⌘K **Go hands-off…** and writes the goal in their own words (what to reach, and when to stop if
   they want). User-only `start` records goal N in the `goal` document on conversation 1 and submits a `goal.started`
   input to the goal's conversation (request ID `goal.started:N`, a follow-up when busy). Only one goal is open at a time.
2. Each new run in the goal's conversation gets a `goal.note` while the goal is open. The note gives the goal, the
   criteria and their status, and the decision rules. It is not a system-prompt section or part of the persona.
3. The goal's conversation uses the deferred `goal` tool. Other callers are refused:
   - `criteria {criteria}` writes what done means, each checkable;
   - `decide {question, picked, reason, conversation?, images?}` records a decision it took for the user, such as a
     branch's go or a UI preview it approved; `images` (`"latest"` or an entry id of its conversation) keeps the
     screenshots it judged;
   - `met {n}` and `failed {n}`: a criterion is blocked after 3 failed tries; work goes on with the others;
   - `finish {outcome: 'met' | 'blocked', summary}` ends the goal;
   - `pause {reason}` when it is truly blocked on the user: the reminder pauses and the card shows "Waiting on you:
     <reason>"; `resume` turns it back on once it can go on. An answer from the user does not resume it by itself:
     an answer may not unblock the goal, so the goal owner resumes when it does, and the goal note reminds it while paused.
4. **Goal reminder.** While a goal is open, a "Goal reminder · goal N" automation wakes the goal's conversation: `every 30m`, no
   prompt, and that conversation as its subscriber; its id is the goal's `reminder`. Every goal change (start, pause, resume,
   end) creates a `goal.reminder` task in its own commit, which brings the automation in line with the goal through
   the automations service (`AutomationsApi`, a `want`: with automations disabled a goal runs without a reminder): create and link, pause, resume or delete. A crash leaves the
   task to rerun; a rerun adopts the automation an earlier try made by its name, and one the user deleted in the
   Automations panel stays deleted. On a fire, the goal note adds what to check: the goal's branches moving, the lander queue, reactor lag
   and watchdog cards; nudge or fix what is stuck, record a `decide` only when it changed something, else stay quiet. This replaces the manual night watch while a goal is open.
5. The goal ends when its owner finishes it or the user presses **End hands-off** (user-only `end`). The goal's
   conversation receives a `goal.report` card (`goal.report:N`). The agent then asks the user as usual.

There is no budget or rule list: what stays the user's (secrets, logins, force pushes) is already theirs elsewhere,
and the rest is the goal owner's judgement. Pause in the status line stops everything at once, as always.

### Decide and report

When a `goal.note` grants authority, decide only within the stated goal. Use the user's instructions and checkable evidence, and record why you chose each result. If a coordinator asked, answer its open message with the recorded decision. Keep secrets, sign-in, and force pushes with the user. When a try fails, check why and adjust before you try again. Work on other criteria if one is blocked.

When you finish, use the goal report card instead of repeating it in a separate update. When the note ends, return to normal user decisions.

`test/goal.test.ts` checks note placement and who receives it. It also checks the tool permission and report.

## UI

- `goal.started`: the goal in the user's words, its criteria (open, met, blocked with failed tries), the latest three
  decisions, the reminder's state (waking every 30 minutes, or "Waiting on you: <reason>" while paused) and **End
  hands-off**; once ended, it points to the report.
- `goal.report`: the outcome (met, stuck, ended by you), the summary, the criteria and every decision with its time,
  its conversation, what it would have asked, what it picked and why, and any screenshots it judged.
- A quiet **Hands-off** mark in the status line while a goal is open; it opens @ultimate.

## Actions

- `start { text }` → the new goal. User-only.
- `end` → the ended goal. User-only.
- `images { goal, entry }` → the images of a decision's screenshot entry, for the report card.
