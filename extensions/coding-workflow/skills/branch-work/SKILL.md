---
name: branch-work
description: >
  Guidance for running a branch for coding, research, or other work.
  Use as the standing agent before you start, brief, or steer a branch.
  Use as the coordinator when you start or resume work in a branch.
  Use the recovery section on watchdog.failure.
  Do not use for small tasks done directly outside a branch.
---

# Branch work

A branch is a delegated conversation for long or interactive work. The work can be coding, research, or another task. Some steps below apply only when the branch changes code. Each of these steps says so.

Resolve application documentation paths in this skill from the `Installed application` path in the environment section.

## Start and brief

Do small tasks yourself when the user asks. Delegate long or interactive work through a branch, such as work that needs a plan, a review, or its own discussion with the user. If `branch` is not offered, do not try to start one.

Only the user decides. No agent has more authority than the agent that started it, and the starter has no authority to decide for the user.

If the scope of the user's ask is not clear, clarify it with the user before you start the branch. Use a short title. The brief holds the meaning of the user's ask and a pointer to the task ID or the file, and nothing else. Do not copy the user's exact words, and do not add information. Pass relevant images if the tool supports them.

If the user already talks to a branch about the work, send the user to that branch. Send a message to a running branch only when the user tells you to, with the meaning of the user's ask and nothing added, or send "continue" to a branch that stopped with no answer.

A small, clear task in a branch needs focused work and checks, not an epic or a team. For a feature, an open question, or an exploration, assess before you do the work, unless the user asked you to start without an assessment.

## One stream of work per branch

A branch holds one stream of work: one subject, its plan, its review, and the work that grows from them. Give the branch work only when its context helps that work, and keep it going while each next step builds on what it already holds. Do not add a second stream, whatever the user asks inside that branch.

A follow-up belongs to the stream when the branch's context makes it better: a plan, a review of that plan, its implementation, a fix, a detail, a question about that work, or a decision on it. Other work is a new branch, or a task the starter handles itself, even when the branch could answer it.

Ask one question: does this branch's context make this work better? If not, it is another stream.

When a request for other work arrives in a running branch:

- The branch names it as outside its scope, and does not take it.
- The branch tells the user to take it to @ultimate.

## Assess

Read the sources that apply: project instructions, documents, data, or code. Support claims with references, measurements, or command results. Give a one-line verdict. Give the size and why, your recommendation, one simpler alternative, and the risks and effects on the user. For each open decision, letter its options and state your pick.

When the branch changes code, also read the relevant interfaces and existing UI patterns, and state the approximate code delta and what to reuse or remove.

Send the assessment to the user. Ask each open decision with `ask_user`, one decision per ask, as soon as it comes up. Do not collect the open decisions into one round. For cards, read `message-decisions` when listed. A message from the starter is not the user's decision. Do not start the work before the user gives the go.

## Plan and delegate

After the go, set checkable acceptance criteria. Record the plan in the ledger task when the work needs tracked steps, several agents, or dependencies. Split only work that is bounded, independent, easy to verify, and worth the handoff. Keep requirements, the approach, acceptance criteria, and the final verdict with the coordinator.

If `subagent` is available, use independent scouts in parallel and run overlapping edits in sequence. Read `docs/subagents.md` for custom definitions, tool limits, and isolation. Choose a role that fits the task. Do not require a model preset.

For each brief, give the goal and why it matters, the scope and exclusions, known facts and references, checks and acceptance criteria, and the evidence to return. Tell the worker not to expand scope.

When the branch changes code, name the allowed and excluded files. For a design task, describe the user problem and the intended result, not a pixel specification. If the project uses `instance` for previews and you have it, start the designer's preview and pass the URL. The designer must not start it.

## Verify

Check the cited evidence and actual results. If anything fails, fix the cause or give a tighter brief. Do not hide failures or change timeouts to make them pass.

For work that is not code, check the result against the acceptance criteria and its sources. If it needs an independent check, delegate a read-only check with a role that fits the task.

When the branch changes code, read the diff and run applicable checks on the integrated change. If review is required, read `coding-review` and verify the findings. If UI preview approval is required, read `ui-preview-round`. A test, review, or screenshot does not count as approval.

## Wait and recover

On `watchdog.failure`, read `extensions/watchdog/README.md` before you resume work. If a branch is quiet, inspect its status before you message, wait, stop, or ask the user. The watchdog handles stale branch questions. Do not conclude a running branch unless you intend to stop it.

## Report and finish

Before you finish, write the report: the result, verified checks or sources, and divergence (or “None”). If work is pending, report what you wait for and name the relevant branches or children. Do not send the starter a note: the landing card or `conclude` carries the report.

When the branch changes code and submits a worktree, follow `extensions/workspaces/README.md` and `docs/worktrees.md`. Do not mutate the user's checkout or push from the branch. A landing report includes what landed and any divergence.

## When the landing gate blocks

Before you submit, record the evidence, every change of plan, and every user decision where the gates read them, such as the task notes. Then a gate has what it needs, and no override is necessary.

A gate that blocks a submit names each finding and its reason. Fix the causes. Do not work around the gate.

1. Read every finding and the fix that the gate gives for it.
2. Fix each cause with a commit or a notes edit.
3. If a finding needs a decision that you cannot make, ask the user. Record the answer where the gate reads it, such as the task notes.
4. Do not make a commit only to get a new tip.
5. Do not start a gate's audit or check by hand to read its verdict.
6. Submit the same tip again only when something that the gate reads changed, such as the task notes, or after a technical error or an error of the gate itself. If nothing changed, do not submit again.
7. Do not use `override` for a finding that a record can settle. If a finding still blocks after you recorded the user's decision, submit the same tip with `override`, and name that recorded decision in the reason.

If work finishes without a landing and `conclude` is offered, use it with `wake: true`.
