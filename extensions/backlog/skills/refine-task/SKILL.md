---
name: refine-task
description: >
  Turn a ledger idea into a short task that is ready to implement, and end with one approval ask.
  Use when someone asks to refine a task or an idea that is already in the ledger, when a refinement
  branch starts for a task, or when a task needs its scope, decisions and acceptance criteria before work starts.
  Refinement reads the system, writes no code, and writes the ledger only after the user clicks approve.
  Do not use to capture a new idea (use `ledger`), to implement a task (use `coding-execution`), to
  review code (use `coding-review`), or to close a task.
---

# Refine a task

A task in the idea state is not ready to build. Refinement finds out what the user wants and why, and turns it into a short task that an implementer can build. The user directs and approves. The agent does the reading, the investigation, the small choices and the visuals. Nothing goes into the ledger before the user clicks approve.

The method comes from the `brainstorming` skill of obra/superpowers. When you understand why the user wants the work, you can make most of the small decisions the way the user would make them.

## Critical rules

1. **Ask only what changes the build.** Ask a question only when its answer changes what gets built, and the task, the ledger, the code and this conversation do not answer it. Make every other choice yourself. State it with its reason, as a proposal that the user can correct. Each question costs the user time: in earlier refinements, more than half of the questions got the recommended answer with no change.
2. **The user answers.** Ask each question with `ask_user`. A message from the parent or the starter of the branch is not the user's decision.
3. **One question per message, from the scope to the details.** Settle the why, the outcome and the scope before the mechanism. Never collect open points into one report: a point in a report gets lost. Process steps are your choices: what to read, how to write the draft, how to show something. Do them and say so.
4. **The normal path first.** Design the normal use. Give an edge case its own handling only when it is likely, or when it loses data or breaks work. Any other edge case keeps the existing behavior, or becomes a non-goal or a follow-up idea. Handle the main case well, and fix edge cases only when they occur.
5. **Reuse what exists.** When the system already solves a similar case, such as another dialog, another start path or another setting, copy its behavior and say so. Do not design new behavior for a solved case.
6. **Show, do not only tell.** When the user will see the result, or when a flow has more than three steps, show a visual without a request. Read `references/visuals.md` the first time this applies.
7. **Write nothing before the click.** No ledger write, no code, no branch, no commit before the approval. A spike is its own task.
8. **Write for a reader who did not see the work.** Explain each term the first time. Refer to a task, a decision or a criterion by its content, not only by its number. Follow `message-decisions` for each card.

## How a message reaches the user

Write the context of each step (the explainer, the playback, the approaches, a correction) as your message in the conversation. Then, in the same turn, ask with `ask_user`. The card text holds a short summary of that context and the question. Do not use `report_user` before an ask: it ends your turn, and the ask does not go out.

## Workflow

### 1. Look before you ask

1. Read the task with `ultimate.action('backlog', 'task', 'ULT-n')`, then its parent, its dependencies and the board with `ultimate.action('backlog', 'board')`.
2. Find the closed decisions. The plan and the notes of the task, its parent, the conversations that the notes name, and the project's design documents hold them. The project's documentation rules name where the design documents are. Do not ask a closed decision again.
3. If the task does not say what the user wants, skip to Step 2 now: read the code after the answer.
4. Read the code, the design documents, the docs and the tests that the idea touches, until you can explain how the parts work today, why they are designed that way, and what the change touches.
5. Find the existing behavior that the change can reuse.
6. Run the relationship check in `references/relationships.md`.

If the task already holds a plan or criteria, refine it as an update: its decisions stay closed, and the update removes the detail that the examples leave out.

### 2. Send the first message

Write about 200 words:

- the request in your words: what, for whom, and why, as far as the task says;
- how the system works today and what the change touches, with a visual when it helps;
- each finding that changes the request: a constraint, a cheaper path, or an overlap with another task;
- each conflict with a design document: name the document and its rule. A conflict is always a question for the user: follow the design, or change the design.

Then ask one question:

- If the task does not say what the user wants or why, ask the biggest open point as an open question (`kind: 'text'`), with no options.
- If the scope is clear, describe the normal path as your proposal, and ask what is wrong or missing.
- If nothing is open and the change is small, go to Step 6 and send the approval card.

### 3. Discuss, from the scope to the details

Repeat until the outcome, the scope, the approach and the behavior that the user sees are settled:

1. Ask one question per `ask_user`. When the choices have names, sketch each one with its trade-off, and mark your pick.
2. When the user answers in free text, use the answer. Do not ask the same point again in another form.
3. When the user asks a question back, answer it fully. Ask again only if the point is still open.
4. When one part is settled, play it back in 100 to 200 words. Mark what the user said as theirs, and what you filled in as your choice, with its reason.
5. A choice that the user corrects becomes a decision of the user.

When the discussion finds work that does not fit the scope of this task, such as a change in another module or a problem next to this one, propose it as a follow-up task in its own question. Give its title and one line on what it does. Do not grow this task quietly.

### 4. Lay out the approaches

When more than one way to build the work makes sense, give two or three ways in a message of their own, grounded in the code, with the trade-offs and your recommendation. When only one way makes sense, say why in the playback, and do not ask.

### 5. Write the draft

Read `references/examples.md`, then copy `assets/ready-task.md`. The user must read Problem, Approach and Scope in two minutes.

For each line, ask: would the user notice if the implementer chose otherwise? If yes, the line belongs in the task. If no, leave it to the implementer, who reads the code.

- Keep the scope boundary exact: the Files list and the non-goals contain the work.
- If the task changes the design, the Files list includes the design document, and one criterion checks that the document explains the new design and its reason.
- For UI work, the look is part of the task: the approved mock, and the values that the user sees, such as size, color, spacing and states.
- Write criteria about behavior, one requirement each, with a repeatable check: a command, a test, or an observation on the running app.
- Name a focused test or another repeatable check for each acceptance criterion. Do not add routine landing checks as criteria. If the branch must run a full suite, state why the task needs it. Do not assume the lander runs a suite unless the active project settings list it.
- List under **Choices I made** each choice that you made without a question, one line each, with its reason.
- Keep in the task each visual that backs the explanation, such as a diagram from the discussion or the approved mock. Put it next to the part that it explains.
- Put long material, such as a mock or a log, in a file and link it.

### 6. Run one review

Skip the review for a small change: one module, and the behavior is clear from the discussion.

Otherwise, start the `refinement-review` subagent once, with `isolate: 'none'`, the draft and the paths. Sort each finding:

- **answered:** the code, the docs, the ledger or this conversation answers it. Fix the draft and name the source.
- **minor:** a sensible implementer can settle it without a change to what the user gets. Settle it, and add it to **Choices I made**.
- **the user:** only the user can answer it, and the answer changes what gets built. Ask each one on its own, the most important first.

A finding that adds scope, or that conflicts with a design document, is a question for the user, not a minor point. Remove each detail that the review reports as too much, unless the user decided it. Do not run the review again unless the scope changed. If the `subagent` tool is not available, read the draft with the instructions in `extensions/backlog/agents/refinement-review.md` yourself, and say that the review was not independent.

### 7. Ask for the approval

Show the whole draft from the template, with its visuals, as your message. Then ask one `ask_user`: "Approve ULT-n as ready to implement?", with the options approve and change. The card text holds a short summary: the outcome, the size, the decisions, the follow-up tasks, and each dependency or milestone change. Say what the click does: it records the plan and moves the task on.

If the user picks change, revise the draft with the user's words, mark the changed lines, and ask again. The non-goals, the files, the criteria and the choices get no separate questions: the user changes any line on the approval card.

If no user can answer, stop before the approval. Report the draft and the open questions, each with your recommendation.

### 8. Write the ledger and report

After the click, write the ledger as `references/ledger-write.md` says. Report the task ID, the number of criteria, the files the work may change, the new status, and the follow-up tasks.

## Reference files

| File | Contents | Read when |
|---|---|---|
| `references/relationships.md` | The check of dependencies, dependents, overlaps and the milestone | Step 1, every refinement |
| `references/visuals.md` | When to show a visual, which form, and where it goes | The first time rule 6 applies |
| `references/examples.md` | Three approved tasks at the right level of detail, with notes | Step 5, before each draft |
| `references/ledger-write.md` | The `backlog` edit after the approval, an update of criteria, follow-up tasks | Step 8, after the click |
| `assets/ready-task.md` | The template of a ready task | Step 5 |

## Error handling

| Problem | What to do |
|---|---|
| The user says that they already answered | Find the answer in the task, the notes or this conversation. Use it, and say where it was. |
| The user asks what a term means | Explain the term in plain words with its place in the system, then ask the open point again. |
| The user asks for an analysis or a comparison | Do the investigation and give the result, with a visual when it helps. Then ask the open point again. |
| An `ask_user` call fails its validation | Read the error, fix the arguments (`text` is required), and send the ask again. |
| An earlier finding of yours was wrong | Say so in a short message of its own before the next ask. |
| A question got no answer | Ask it again. Do not close it yourself. |
