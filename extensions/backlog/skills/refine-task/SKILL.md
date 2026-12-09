---
name: refine-task
description: >
  Turn a ledger idea into a task that meets the Definition of Ready, and end with one approval ask.
  Use when someone asks to refine a task or an idea that is already in the ledger, when a refinement
  branch starts for a task, or when a task needs its scope, decisions and acceptance criteria before work starts.
  Refinement reads the system, writes no code, and writes the ledger only after the user clicks approve.
  Do not use to capture a new idea (use `ledger`), to implement a task (use `coding-execution`), to
  review code (use `coding-review`), or to close a task.
---

# Refine a task

A task in the idea state is not ready to build. Someone has to turn the idea into a scope that an implementer can follow without a conversation: what fails today, what will be true, how the selected solution gets there, what is out of scope, which questions are closed, which files may change, and how each requirement is proved. This skill does that work, then asks for one approval. The click is the gate: nothing moves to implementation before it.

The method comes from the `brainstorming` skill of `obra/superpowers`, mapped onto the ledger:

| The method | Here |
|---|---|
| Dig into the project before the first question | Step 1: read the task, its relationships, the ledger and the code |
| Get the why, one question at a time | Step 2 |
| Lay out the approaches | Step 3: how the idea is cut into tasks |
| Size the work | Step 4 |
| Write the design doc | Step 5: the ledger task is the design doc |
| A second agent reviews the draft | Step 6: the `refinement-review` subagent, an independent review of the draft |
| Approve the design | Step 7: the ask card |
| Nothing is built before the approval | Step 8: the ledger writes, after the click |

## The rule for every ask

Ask or show small pieces that the user can decide on in context. Put one subject in each ask. Each ask holds what it is about, why it matters, the options with their trade-offs, and your pick. Never collect open points in a report: a point in a report gets lost.

You decide nothing yourself. These rules say how each decision gets to the user:

1. Raise every decision to the user; a fact is not a decision, and it appears only as the context of an ask.
2. If the meaning of a free-text answer is not clear, raise it, and raise each new decision that the answer creates as its own ask.
3. Sort each finding of the `refinement-review` subagent into one of two piles: `answered`, with its source as the context of an ask, or a decision for the user.
4. Ask the non-goals, the Files list and the acceptance criteria each as their own ask, in small batches, before the approval.
5. Raise a decision as soon as it comes up, before you build anything on it.
6. In an ask or a report, quote a decision, a non-goal or an acceptance criterion. Do not give only its number: the user does not remember what "Decision 3" or "Criterion 11" says.

The draft can hold a decision that is still open. Do not show it to the user before you ask that decision.

## Step 1: Read before you ask

Read the task first, with `ultimate.action('backlog', 'task', 'ULT-n')`. It holds the user's words, what was already decided, and the notes of earlier conversations. Read its parent and each dependency that it records too. Read the board with `ultimate.action('backlog', 'board')`: it lists the statuses, the tasks and the milestones.

Then check the relationships of the task and its milestone, before any scope question. The next section gives the procedure.

Then read the system: the files the idea names, the code around them, the docs that describe them, and the tests that prove them. Keep reading until you can explain how the parts work today and what the change would touch.

Never ask what the task, the ledger, the code or this conversation already answers. Before each question, check that they do not. When a question rests on a premise, such as "this part causes the problem", check the premise in the code first. Never reopen a decision that the user already closed, in the task, in its parent, in the notes or in this conversation.

The idea state is the ledger's first configured status: `To refine` once ULT-34.1 lands, `To Do` before. Read the statuses from `ultimate.action('backlog', 'board')`. If the task already holds a plan or criteria, say so, and refine it as an update: see the criteria rule in Step 8.

If the `backlog` actions are not available, read the task file with `backlog task view ULT-n --plain`. Say which one you used.

### Check the relationships and the milestone

Run each CLI read in the ledger folder: the `ledger` field of `ultimate.action('backlog', 'location')`. Do not run a CLI read in the refinement worktree. Its copy of the ledger can be old.

1. **Dependencies:** read each task that the current task lists in `dependencies`. Check that each one still sets an order for this work.
2. **Dependents:** run `backlog task list --json`. Find each task whose `dependencies` list holds the exact ID of the current task. A prefix is not a match: `ULT-34` does not match `ULT-34.7`. Read each match.
3. **Overlaps:** search the ledger more than once with `backlog task list --search "<term>" --plain`. Use related terms, descriptions of the work, and other details from the scope, such as file, extension and tool names. Read each relevant match with `ultimate.action('backlog', 'task', 'ULT-n')`.
4. **Earlier candidates:** if the task lists candidate related tasks, for example from the automatic discovery of ULT-56, read each one in the current ledger. A candidate can be done, gone or changed since then. The check does not need these candidates.
5. **Milestone:** compare the milestone of the task with the milestones on the board. Keep a milestone that fits. If the task has no milestone, or a different existing milestone fits better, propose the existing milestone that fits. Propose only an existing milestone.

Sort each relationship that you find:

- **An order requirement:** one task cannot be done or proved before the other. Propose a dependency in the direction that the work requires. If a recorded dependency no longer sets an order, propose to remove it.
- **An overlap without an order:** the tasks touch the same files, behavior or decision, and either one can go first. Do not propose a dependency. If the overlap changes what the implementer builds, may do, or must prove, record it as a **Related tasks** note in Scope (Step 5).
- **No effect on this work:** leave it out.

A completed task is context only. Cite it in the plan or in a **Related tasks** note when it matters. Do not propose to add or remove a dependency on a completed task. Never propose an edit to a completed task.

In each ask about a related task or a dependency, give the ID, the title and one line on what that task does. The user cannot decide on an ID alone.

Each proposal is a decision. Ask it as its own question as soon as it comes up: one ask for each dependency to add or remove, and one ask for a milestone change. An edit to another task, such as a dependency that another task must list, always gets its own ask before the final approval. Write nothing before the final approval (Step 8).

## Step 2: Understand what the user wants

Ask one question at a time. Use plain language and the user's own words.

If the task does not say why the work matters and what success looks like, that is the first question. Ask it open, with nothing to pick from. Their answer carries the intent that your options cannot. Ask about the problem, what fails today and who it affects, only when the record leaves it unclear.

Once the why is known, and a decision has named choices, sketch each choice with what it trades off and your pick.

Do not play back what the user already decided. Cite it in the draft instead. Ask about each of your own proposals as its own question: what it is, why, the options, and your pick. Go on until the scope is settled.

Where to put something and how to show it are decisions too. Ask them. A fact that the task, the ledger or the code answers is not a decision: show it as the context of the ask that it supports.

The asks come in this order, and each one waits for its answer:

1. The why, when the task does not hold it, and the problem, when the record leaves it unclear.
2. Your own proposals, one at a time.
3. The cuts (Step 3).
4. The open questions from the draft and the review, one subject in each ask (Step 6).
5. The non-goals, the Files list and the acceptance criteria, each as its own ask, in small batches (Step 5).
6. The approval (Step 7), always last and always alone.

A decision that comes up at a later step does not wait for its place in this order. Ask it at once.

If no user can answer (a test run, or a conversation without `ask_user`), stop before the approval. Report the draft and the open questions, each with your recommendation. Do not mark a recommendation `user`.

## Step 3: Lay out the cuts

Before you write anything up, say how the idea is cut into tasks, in a message of its own. Two or three real cuts, grounded in the code you read. The axes are the components, the risk and the time. For example: one task from end to end; a first task that proves the risky part; one task per component; or the change in stages, when a later task builds a mechanism that this one only names.

A cut that leaves the system broken between two tasks is not a cut. Drop it and say why.

The cuts you drop and their reasons go into the task's notes in Step 8, so no later conversation proposes them again.

For each cut, describe the work that it covers: which parts of the change go into which task. Say what each cut costs and gains, which ones you drop and why, and which one you recommend. When the idea has one sensible cut, say so and explain why the others do not fit. Then let the user choose. Say in the question that it is about how this task's work goes into the ledger.

A cut of two or more tasks needs the user's agreement, and each task still meets Step 5.

## Step 4: Size the work

Say the size in plain words, and let the user override it:

- **One branch:** one outcome, one component, one set of checks, one implementer in one sitting.

A component is a unit that has its own owner in the code: an extension folder, `web/`, `server/`, the ledger, a skill. Files in one component are one component, however many there are. A large but mechanical change in one component is still one branch; say the number of files, so the user can weigh the review.
- **A split:** more than one outcome or more than one component. Go back to Step 3.

If the work grows at any step, the review included, stop. Say so in a message of its own, and ask the size as its own question. Step up the size or propose the split. Never let a task grow quietly.

## Step 5: Draft the ready task

Copy the shape from `assets/ready-task.md`. It has six sections, in this order: Problem, Outcome, Approach, Scope, Decisions, Acceptance criteria. The task goes from the problem down to the files and the checks, and every part has a job.

The user must be able to check Problem, Approach and Scope in two minutes. The target does not apply to the whole ledger record. When the task needs longer supporting material, such as a log or a long list of sources, put it after the task definition.

Add an optional detail only if it changes what the implementer builds, may do, or must prove. Omit an optional detail that does not apply.

- **Problem**: what fails today, and who it affects. Optional detail: a concrete case, or the source that shows it.
  - **Why**, in the user's words: the reason and what success looks like.
- **Outcome**, in one sentence: what will be true when the work lands.
- **Approach**: a short account of how the selected solution achieves the Outcome, before Scope gives the file details. Name the existing code or pattern to reuse when the choice affects the work. The Approach does not need to cite Decision numbers. It follows from the decisions, so it gets no ask of its own.
- **Scope**: the limits of the work. Optional detail: a specific limit, such as a size, a count or a version.
  - **Size**: one branch, or the split that the user agreed.
  - **Non-goals**, as "Do not" commands. Include the result that would make this a failure even if it works. When a sibling task owns the change, name it. In the non-goals ask, give each non-goal its reason. When another task owns that work, give its ID, its title and what it does there.
  - **Unchanged**, only when it matters: the existing behavior that must stay the same. If the behavior needs a regression check, add an acceptance criterion for it.
  - **Files**, one line per file or folder that the work may change, and what changes there. This is the scope; the implementer asks before touching anything else. Name the repository when it is not the one that holds the ledger. A dependency change names the manifest and the lock file.
  - **Related tasks**, only when a task matters to this work without an order requirement (Step 1): one line per task, with its ID and the reason it matters. Omit the note when no such task matters. The note gets no ask of its own. Show it as the context of the ask that it affects. Include it in the approval summary.
  - **Boundary**, a small mermaid diagram, only when the work touches more than one component (Step 4). Name each box, and the arrow that carries the change between them.
- **Decisions**, numbered, each closing one question. Mark each `user`, with the task or the conversation where the user closed it. A mechanism under a user decision is a decision too: ask it as its own question. A fact that the code answers is not a decision: put it in the context of the decision that it supports. A recommendation that waits for the user is an open question, not a decision. When a rejected approach explains the user's choice, give the key trade-off in that decision. The cuts that you drop still go into the notes (Step 8).
- **Acceptance criteria**, in plain language, one requirement each, and with each one a repeatable check that proves it: a command, a test, or an observation on the running app. A criterion without a check is not a criterion. The criteria go in the acceptance criteria field, separate from the plan. Optional detail: the proof needed, such as the evidence that the run must return.

One name for each thing, from the task to the criteria. One requirement in each criterion. A criterion that holds two requirements cannot be proved.

A check gives the same answer each time it runs: no count that the work itself changes, and no state that it leaves behind. Prefer "prints nothing" to "prints 33". If a check needs a tool that this machine does not have, say so in the criterion.

Copy a configured value exactly as the system holds it: a status, a label, a setting key. A wrong case is a silent failure, so the criterion compares the text with its source.

Write in the project's style: no em-dash, one instruction in each sentence.

## Step 6: Run the refinement review

Start the `refinement-review` subagent with `isolate: 'none'`, and give it the draft and the paths it needs. Its value is that it did not write the draft, so do not replace it with your own read when the tool is there:

```
subagent { agent: 'refinement-review', isolate: 'none',
  task: 'Review this drafted task: <the draft>. The project is <path>. Its ledger is <path>.' }
```

It reads the draft as the implementer, cannot ask anyone, and returns the questions where a wrong guess would change what gets built. Sort each one:

- **Answered** by the code, the docs or the ledger: write the answer into the draft, and name the source. Show it as the context of the ask that it supports.
- **A decision for the user:** every other finding. Ask each one as its own question, most important first, and wait for each answer.

Resolve each finding with the smallest change that meets the agreed scope. If a finding needs more scope, such as an extra feature, do not add it to the draft. Ask it as a separate decision first. If the user agrees, the work grows: go back to Step 4 before you ask anything else.

Run the review once per draft. When it answers `Nothing important is left`, go on.

If the `subagent` tool is not available, read the draft yourself with the agent's instructions in `extensions/backlog/agents/refinement-review.md`, and say in the report that the review was not independent.

## Step 7: Ask for the approval

Ask for the approval only when no decision is open, and the user answered the asks of the non-goals, the Files list and the criteria.

The approval is one `ask_user` call. Its text holds a short summary: the outcome, the selected approach, the size and one line for each approved decision. Include the approved dependency and milestone changes, and the **Related tasks** note when the draft has one. Its one question is "Approve ULT-n as ready to implement?", with two options: approve, and change. Say in the question what the click does: it records the approval and moves the task on.

Do not send the draft or the summary in a separate message before the ask. `report_user` ends your turn, and the ask then does not go out.

The click is the approval. "Change something" sends you back to Step 5 with the user's words; the ledger still holds nothing.

## Step 8: Write the ledger after the click

Write with the `backlog` tool, not with the CLI, so the extension commits the ledger. Write nothing while the approval card is open, and nothing after "change". One `edit` carries the whole result for the current task:

- `plan`: the spec block from the template, without the criteria.
- `acceptanceCriteria`: the criteria, one entry each.
- `status: 'To implement'` when the ledger lists that status. Read the statuses from `ultimate.action('backlog', 'board')` first; the CLI refuses a status the ledger does not configure.
- `notes`, always, in one text:
  - `Approved by the user on <date> in #<conversation>.`, so the task shows who approved and where, with or without the status;
  - the cuts you dropped, each as `Rejected: <cut>: <reason>.`
- `milestone`: only when the user approved a milestone change.
- `deps`: only when the user approved a change to the dependencies of this task. `deps` replaces the whole list, so give the full revised list: the recorded dependencies, plus each approved addition, minus each approved removal. Keep each unrelated dependency. Read the task again just before its edit, and build the list from its current `dependencies`.

After that edit, write each approved edit to another task with its own `backlog` `edit`. Set only `id` and `deps`, with the full revised list of that task, built by the same rule. Write nothing for a declined change. Do not add a dependency to record an overlap.

The `backlog` tool adds acceptance criteria and cannot remove them; the CLI can, but only the tool commits the ledger. When a criterion must change, add the corrected one and add a decision line that names the criterion it replaces. Never leave two criteria that say different things.

If the user approves a split, set `type: 'epic'` on the grouping task. Include it in the same `edit` for an existing task or in `create` for a new task. Use `backlog` `create` for each child, with `parent` set to the grouping task's ID. The parent's plan block names the order of the children. Apply each approved dependency or milestone change to the task that it names. Do not copy the dependencies or the milestone of the original task to a child. Give a child a dependency or a milestone only when the user approved it for that child.

A lasting decision, one that outlives this task, does not belong in the task. Say it, and let the user put it in `docs/` and `AGENTS.md` (ULT-34 decision 12).

## Step 9: Report

Report the task ID, the number of criteria, the files the work may change, and whether the task moved to `To implement` or holds the approval note. If the review found something that the user did not answer, name it and what it blocks.

## Rules

- Read the system, and write no code. No branch, no commit, no push. That includes a spike: a spike is its own task.
- Never write the ledger before the click.
- Never edit a completed task.
- Never decide anything yourself, and never add a requirement the user did not agree to.
- If an earlier finding of yours was wrong, say so in a short message of its own before the draft.
- If you asked a question and got no answer, ask it again. Never close it yourself.
- Never edit a file under `backlog/` by hand.
- Never create an idea here. Capture belongs to the `ledger` skill.

## Signals

| Thought | Do instead |
|---|---|
| "The idea is vague, so I will write the criteria that fit" | Ask the open question about the why first. |
| "I know what they meant" | Play it back and let them correct it. |
| "I will add this sensible requirement" | Propose it as its own ask, and let them reject it. |
| "This detail is too small to ask" | It is a decision. Ask it now. |
| "The implementer will work out this detail" | That is a gap. Ask it now. |
| "I will write the task and refine it later" | Nothing goes into the task before the click. |
| "I laid out one way, and it is obvious" | Say why the other cuts do not fit, then let them choose. |
| "It grew, but a note will do" | Stop, say so, and split or step up the size. |
| "The review is slow, so I will skip it" | It is one subagent. Run it once. |
| "I will put the open points in one report" | Ask each one as its own question. |
| "The review settled it, so I will decide it" | If it is not answered by the code, the docs or the ledger, ask it. |
| "The reviewer proposed a good extra, so I will add it" | Keep the fix within the agreed scope. Ask the extra as a separate decision. |
| "I will show the draft, then ask" | Ask the approval in one `ask_user` call with the short summary in its text. |
| "I will ask these decisions together" | Ask each one as soon as it comes up, one at a time. |
| "These tasks overlap, so I will add a dependency" | Propose a dependency only for an order requirement. Record the overlap as a **Related tasks** note. |
| "The other task needs this link, so I will add it now" | Ask it as its own question, and write it after the approval. |

## Reference files

| File | Contents | Read when |
|---|---|---|
| `assets/ready-task.md` | The template of a ready task, in section order | Step 5, every refinement |
