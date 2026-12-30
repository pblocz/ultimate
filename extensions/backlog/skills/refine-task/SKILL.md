---
name: refine-task
description: >
  Turn a ledger idea into a short task that is ready to implement, and end with one approval ask.
  Use when someone asks to refine a task or an idea that is already in the ledger, when a refinement
  branch starts for a task, or when a task needs its scope, decisions and acceptance criteria before work starts.
  Refinement writes no code. It records decisions and review results in task notes as they are settled.
  It can land the documentation of a lasting decision from its own branch.
  It records the final plan, criteria and status only after the user clicks approve.
  Also use it when a refinement finds work too big for one task: it splits the work into an epic with
  child tasks, and each child gets its own refinement later.
  Do not use to capture a new idea (use `ledger`), to implement a task (use `coding-execution`), to
  review code (use `coding-review`), or to close a task.
---

# Refine a task

A task in the idea state is not ready to build. Refinement finds out what the user wants and why, and turns it into a short task that an implementer can build. The user directs and approves. The agent does the reading, the investigation, the small choices and the visuals. The task notes record the work in progress. The user approves the finished task separately.

The method comes from the `brainstorming` skill of obra/superpowers. When you understand why the user wants the work, you can make most of the small decisions the way the user would make them.

## Critical rules

1. **Ask only what changes the build.** Ask a question only when its answer changes what gets built, and the task, the ledger, the code and this conversation do not answer it. Make every other choice yourself. State it with its reason, as a proposal that the user can correct. Each question costs the user time: in earlier refinements, more than half of the questions got the recommended answer with no change.
2. **The user answers.** Ask each question with `ask_user`. A message from the parent or the starter of the branch is not the user's decision.
3. **One question per message, from the scope to the details.** Settle the why, the outcome and the scope before the mechanism. Never collect open points into one report: a point in a report gets lost. Process steps are your choices: what to read, how to write the draft, how to show something. Do them and say so.
4. **The normal path first.** Design the normal use. Give an edge case its own handling only when it is likely, or when it loses data or breaks work. Any other edge case keeps the existing behavior, or becomes a non-goal or a follow-up idea. Handle the main case well, and fix edge cases only when they occur. A behavior that this task deliberately leaves out goes in **Non-goals**, so that a surviving mutant there is reported as out of scope instead of a defect to fix.
5. **Reuse what exists.** When the system already solves a similar case, such as another dialog, another start path or another setting, copy its behavior and say so. Do not design new behavior for a solved case. This rule covers behavior, not tests: the kind and the place of a test come from the project's testing policy, and an existing e2e file is not a reason for an e2e check.
6. **Show a visual when it helps the user check the change.** When the user will see the result, or when a picture answers a question about the change faster than text, show a visual without a request. Read `references/visuals.md` the first time this applies. Use its guide to pick the visual that answers the question.
7. **Record decisions as they are settled.** Append a task note after each settled decision or resolved review finding. Follow the pre-approval note rule in `references/ledger-write.md`. Before task approval, change only the task notes and the documentation that rule 9 allows. Do not write code or start implementation. A spike is its own task.
8. **Write for a reader who did not see the work.** Explain each term the first time. Refer to a task, a decision or a criterion by its content, not only by its number. Follow `message-decisions` for each card.
9. **Document each lasting decision.** A decision that outlives the task goes in the design documents, such as a principle, a boundary between modules, a dependency rule, or the reason for a design. If the document can be true before the implementation, land it from this branch. If only the implementation makes it true, put it in the task. Follow "Lasting decisions" in `references/ledger-write.md`.

## How a message reaches the user

Write the context of each step (the explainer, the playback, the approaches, a correction) as your message in the conversation. Then, in the same turn, ask with `ask_user`. The card text holds a short summary of that context and the question. Do not use `report_user` before an ask: it ends your turn, and the ask does not go out.

## Levels of work and the size check

A refinement is also a planning step. It decides whether the work is one task or an epic, because one agent builds and lands one task in one branch, and a change that grows past that gives more to review, more ways for the checks to fail, and a lower chance that the agent finishes it.

**Levels.** The ledger holds three levels:

- A **milestone** is a theme. It groups tasks and gives them no order.
- An **epic** is one outcome that needs more than one branch. It has no branch of its own. It groups its child tasks, and the dependencies between the children give their order. It has no acceptance criteria: its children carry them. It uses the type that the project instructions name for a parent that groups work, such as `epic`.
- A **task** is one outcome that one implementation branch builds and lands.

Each other type of the ledger, such as `bug` or `docs`, gives the kind of a task, not its level.

**Signals.** A **module** is a part of the code with its own owner and boundary, such as a package, a service or an extension folder. The project instructions can say what a module is, and can set another count. Two signals start the size check:

- The work spans three or more modules. More modules give more to review and more ways for the checks to fail.
- The work holds parts with clearly different concerns.

Judge the cut as well as the count. A mechanical change across many modules, such as a rename, stays one task.

**A valid cut.** A signal starts your own check, not a question. Look for a valid cut: each child can land and work alone, or the parts have clearly different concerns. A cut that leaves the system broken between two children is not valid. When an open question blocks the cut, the first child is a spike: a task whose outcome is the answer.

- If you find no valid cut, refine one task. State under **Choices I made** which signal showed and why the work stays one task.
- If you find a valid cut, ask the split as its own question, with the proposed children: each one with a title and a one-line outcome, in their order. When the user agrees, follow `references/epics.md`.

**When to check.** Run the check after the first reading (Step 1), each time the discussion grows the scope (Step 3), and after the review (Step 6). Ask the split at the point where the valid cut shows. Do not ask about size or a split without a valid cut: a routine size question is not specific, and the user answers it with no change. In the refinement of a child, a new valid cut makes sibling children under the same epic, not an epic inside an epic.

## Workflow

### 1. Look before you ask

1. Read the task with `ultimate.action('backlog', 'task', 'ULT-n')`, then its parent, its dependencies and the board with `ultimate.action('backlog', 'board')`.
2. Find the closed decisions. Start with the task's **Refinement in progress** notes, especially if you resume a refinement. Use the latest note when it replaces an earlier decision. Also read the plan, the parent's notes, the conversations named in the notes, and the design documents. Do not ask a closed decision again.
3. If the task does not say what the user wants, skip to Step 2 now: read the code after the answer.
4. Read the code, the design documents, the docs, the testing document and the tests that the idea touches, until you can explain how the parts work today, why they are designed that way, and what the change touches. The project instructions name the design documents, and the page among them that names the project's patterns and decision guides. Pick each mechanism of the design from that page, and name the pattern in the draft.
5. Find the existing behavior that the change can reuse.
6. Run the relationship check in `references/relationships.md`.
7. Run the size check in "Levels of work and the size check".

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
- If nothing is open and the change is small, go to Step 6. Complete the final criteria check and report before you send the approval card.

### 3. Discuss, from the scope to the details

Repeat until the outcome, the scope, the approach and the behavior that the user sees are settled:

1. Ask one question per `ask_user`. When the choices have names, sketch each one with its trade-off, and mark your pick.
2. When the user answers in free text, use the answer. Do not ask the same point again in another form.
3. When the user asks a question back, answer it fully. Ask again only if the point is still open.
4. When one part is settled, play it back in 100 to 200 words. Mark what the user said as theirs, and what you filled in as your choice, with its reason.
5. A choice that the user corrects becomes a decision of the user. Append the note before you move to the next question. This also applies to the first answer in Step 2.

When an answer grows the scope, run the size check again. When the discussion finds work that does not fit the scope of this task, such as a change in another module or a problem next to this one, propose it as a follow-up task in its own question. Give its title and one line on what it does. Do not grow this task quietly.

### 4. Lay out the approaches

When more than one way to build the work makes sense, give two or three ways in a message of their own, grounded in the code, with the trade-offs and your recommendation. When only one way makes sense, say why in the playback, and do not ask.

### 5. Write the draft

Read `references/examples.md`, then copy `assets/ready-task.md`. The user must read Problem, Approach and Scope in two minutes. For an epic, `references/epics.md` replaces Steps 5 to 8.

For each line, ask: would the user notice if the implementer chose otherwise? If yes, the line belongs in the task. If no, leave it to the implementer, who reads the code.

- Keep the scope boundary exact: the Files list and the non-goals contain the work. The Files list names areas, each a folder or a file. Name the narrowest folder that holds the work. A folder entry covers every file under it, new files included. Do not list a test, a test fixture, a screenshot or a file in the task ledger: the landing audit does not need them. These need no entry: tests and fixtures that serve the task, any change in the task ledger, and documentation that relates to the task. Any other file outside the areas is a scope change: stop and ask the user, as the project instructions require, rather than adding it.
- If the task changes the design, or a lasting decision needs a document that only the implementation makes true, the Files list includes that document. One criterion checks that the document explains the decision and its reason.
- For UI work, the look is part of the task: the approved mock, and the values that the user sees, such as size, color, spacing and states.
- Enumerate the behaviors that the change makes true, in the user's terms, from the source and the docs, before you design any test. Include the boundaries and the failure paths that the change touches. This list becomes the acceptance criteria.
- Write criteria about behavior, one requirement each, with the check that proves it.
- Name the check that proves each criterion, by kind:
  - a behavior that changes: one test, which the branch writes before the code, with its failing run and its passing run recorded;
  - behavior that must not change: a regression test that passes after the change, and also before it when the same test runs unchanged on the base revision;
  - a criterion the user sees, such as a look or a document: the observation, with the value or the state that shows it.
- Prove each test criterion with a fast test at the smallest boundary that can prove it. Read the project's testing policy and its instructions about tests first: they name the boundaries, the suites, and the suites that the landing checks run, if the project has any. An e2e test is an extra integration check next to a fast test of the same logic, not the check for a criterion, unless the project's instructions say otherwise.
- Require evidence the branch can obtain before submission for each acceptance criterion. If a focused test or preview can prove the behavior, name that check. If a check requires a real landing or the updated live app, record it in the plan as a **Post-landing check**, not as an acceptance criterion. State what to inspect and the expected result. Do not combine a pre-submit check and a post-landing check in one criterion.
- Name what the test asserts, not its file or its name. A folder's suite is a regression check, and it is never the check for one criterion. Do not add routine landing checks as criteria. One exception: if the task changes source, its last criterion is the standard review criterion, word for word: "The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision." The landing audit checks the review through this criterion. If the branch must run a full suite, state why the task needs it. Do not assume the lander runs a suite unless the active project settings list it.
- List under **Choices I made** each choice that you made without a question, one line each, with its reason.
- Keep in the task each visual that backs the explanation, such as a diagram from the discussion or the approved mock. Put it next to the part that it explains.
- Put long material, such as a mock or a log, in a file and link it.

In the template's criteria line, replace the placeholder with the check that this rule names.

### 6. Run one review

Skip the independent review only when the task changes no code and no test, for example a change to documentation, a skill text or a setting value only. Every task that changes code or a test runs the independent review. State why in the review report. Do the final criteria check and the documentation check even if you skip the independent review.

Otherwise, start the `refinement-review` subagent with `isolate: 'none'`, the draft, the task ID and the paths. In the brief, ask three questions: would each check tell the approved behavior apart from its absence, can the branch obtain the evidence before submission, and is each test a fast test at the smallest boundary that can prove it? Ask the reviewer to flag any criterion that requires or includes a post-landing check, and each documentation gap. Sort each finding:

- **answered:** the code, the docs, the ledger or this conversation answers it. Fix the draft and name the source.
- **minor:** a sensible implementer can settle it without a change to what the user gets. Settle it, and add it to **Choices I made**.
- **the user:** only the user can answer it, and the answer changes what gets built. Ask each one on its own, the most important first.

A finding that adds scope, or that conflicts with a design document, is a question for the user, not a minor point. When the user agrees to added scope, run the size check again. Remove each detail that the review reports as too much, unless the user decided it. Do not run the review again unless the scope changed. If the `subagent` tool is not available, read the draft with the instructions in the `refinement-review` agent file of the installed application yourself. Ask the same three questions about each check. Say that the review was not independent.

Before approval, prepare a **Refinement review** report. Work through every finding, including findings about excess detail. For each one, name the concern and record one result:

- **Fixed:** point to the final criterion or plan line. State what changed and why it resolves the concern.
- **No change:** cite the source or approved decision that explains why the draft is correct as written.
- **User decision:** record what the user chose and where the draft reflects it. If the user leaves the work out, put it in **Non-goals**.

Append a note when you resolve each finding. Do not wait for the full report. If the review returns no findings, say so. Do not ask for approval while a finding has no result or a required user decision is open.

Check that the final criteria cover each approved requirement, including the approved look. Check every criterion against the three kinds of evidence in Step 5, even if the reviewer did not flag it. Change each e2e check to a fast test, unless the criterion says why no fast test can prove it. For changed behavior, name the assertion that fails before the change and passes after it. For preserved behavior, name the regression check that passes after the change, and before it when the same test runs unchanged on the base revision. For a visual or document requirement, name what to inspect and the expected result. Give the approved look its own observation. Split criteria that mix evidence types. Before approval, confirm that each criterion can be proved before submission. Show any post-landing checks separately in the plan. Fix any gap before approval. Append a note for each fix and include it in the report.

Then do the documentation check. List each lasting decision of rule 9 in the draft and in the task notes, and each document that the change makes false. For each one, confirm that a landed document holds it, or that the Files list holds the document with a criterion. Propose each missing document to the user, as rule 9 says. Include the result in the report.

### 7. Ask for the approval

1. Save the full, unapproved draft in the task's Notes as `references/ledger-write.md` says. Make it available before the user sees the summary or card. If the draft note is absent after a failed write, withhold both.
2. Post a summary in the conversation so the user can check the proposal without first opening the draft. Give the full problem, who it affects, why it matters, and the intended result. Explain how the approach reaches that result. State the important decisions, the file areas, and the limits of the work. Keep the full criteria and review findings in Notes.
   - **Ownership and dependencies:** Say which layer owns the behavior and which work stays there. If behavior moves, name the old and new owners. If nothing moves, say so. Name the direction and reason for each new dependency between modules, or say there is none.
   - **Tests:** Name what the fast tests prove. For each end-to-end test, state what it proves that a fast test cannot and what fast tests cover the same logic. If no end-to-end test is planned, say so. Distinguish tests from other checks.
   - **Visuals:** Follow `references/visuals.md`. Put a useful diagram or mock next to the part of the summary it explains. If an image cannot appear inline, name it there and use the existing image delivery or link. Link to longer material when it helps the user check the problem or approach.
3. Immediately after the summary, send one short `ask_user` card: "Approve ULT-n as ready to implement?" Name the task ID and title, the intended result, and the exact draft label in Notes. Give the context needed to answer the card on its own. Explain the four options:

- **Approve:** records the plan, criteria and review report, and moves the task to `To implement`. Start a separate implementation branch later.
- **Approve and implement here:** records the plan, criteria and review report, moves the task straight to `In progress`, and makes this branch the implementation branch of the task. Continue with the coding workflow in this branch.
- **Approve and request implementation:** records the plan, criteria and review report, and moves the task to `To implement`. Starts an implementation branch for the task when this branch can, and asks this branch's starter to start it when this branch cannot.
- **Change:** the user gives the lines to change.

Put the size, any follow-up tasks, and each change to dependencies or the milestone in the summary. Keep the card focused on the decision and the draft it covers.

If the user picks **Change**, revise the draft with the user's words and mark the changed lines. Check the final criteria again and update the review report. Repeat this step with a new draft label before you ask again. Ask for approval of the whole draft, not each line.

If no user can answer, stop before the approval. Report the draft and the open questions, each with your recommendation.

### 8. Write the ledger and report

After the click, write the ledger as `references/ledger-write.md` says.

If the user picked **Approve and implement here**, write the plan, criteria and notes with no `status`. Then call the `backlog` tool with `action: 'implement'` and the task ID. The action moves the task to `In progress` and sets the branch kind of this conversation to `implementation`. Report the result, then continue with `coding-execution` in this branch. Do not start a second branch.

If the user picked **Approve and request implementation**, write the plan, criteria and notes with the status `To implement`, as **Approve** does. Then choose the implementation branch's folder from the task's Files list and the project's instructions: the folder whose repository holds the files the task changes, or the folder that contains them when the work spans repositories. When the `branch` tool is offered, start the implementation branch with it: pass the chosen folder as `path`, the prompt `Start work on ledger task ULT-n.` and `settings: {task: 'ULT-n'}`. Report the new branch and conclude. When the `branch` tool is not offered or the call fails, conclude with a message to your starter that asks it to start the implementation branch with the `branch` tool, `settings: {task: 'ULT-n'}` and the chosen folder, and names the task ID. Do not retry the call.

Report the task ID, the number of criteria, the files the work may change, the new status, the follow-up tasks, and each document that this branch landed.

## Reference files

| File | Contents | Read when |
|---|---|---|
| `references/relationships.md` | The check of dependencies, dependents, overlaps and the milestone | Step 1, every refinement |
| `references/visuals.md` | When to show a visual, which form, and where it goes | The first time rule 6 applies |
| `references/examples.md` | Three approved tasks at the right level of detail, with notes | Step 5, before each draft |
| `references/ledger-write.md` | Progress notes, approval drafts, the final edit, follow-up tasks, and lasting decisions | Before the first note, when rule 9 applies, and in Steps 7 and 8 |
| `references/epics.md` | The epic plan, its approval, the ledger write of an epic and its children, and how the work continues | When the user agrees to a split |
| `assets/ready-task.md` | The template of a ready task | Step 5 |
| `assets/epic-plan.md` | The template of an epic plan | When the user agrees to a split |

## Error handling

| Problem | What to do |
|---|---|
| The user says that they already answered | Find the answer in the task, the notes or this conversation. Use it, and say where it was. |
| The user asks what a term means | Explain the term in plain words with its place in the system, then ask the open point again. |
| The user asks for an analysis or a comparison | Do the investigation and give the result, with a visual when it helps. Then ask the open point again. |
| An `ask_user` call fails its validation | Read the error, fix the arguments (`text` is required), and send the ask again. |
| An earlier finding of yours was wrong | Say so in a short message of its own before the next ask. |
| A question got no answer | Ask it again. Do not close it yourself. |
