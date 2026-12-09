---
id: ULT-62
title: Track the dependencies the project builds on
status: To refine
assignee: []
created_date: '2026-12-07T02:59:46Z'
updated_date: '2026-12-09T20:00:03Z'
labels:
  - extension
  - tools
dependencies: []
ordinal: 73000
complexity: 3
effort: 4
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create some kind of extension or subsystem to track dependencies. Like Pi Durable and others. The idea is that we can track multiple dependencies and then maybe create a backlog task or something else."

What exists: `patches/` holds `@earendil-works__chord@1.6.0`, `@earendil-works__pi-claude-code@0.1.0` and `@earendil-works__pi-durable@1.6.0`. `scripts/pi-upstream.ts`, part of `pnpm check`, checks the `Pi upstream:` markers in `docs/pi-upstream.md` against the installed packages `chord`, `pi-ai`, `pi-codemode`, `pi-coding-agent`, `pi-durable`, `pi-mcp` and `pi-schema`. `pnpm-lock.yaml` pins the rest.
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
## Triage 2026-12-09, checked at 9ff17c9d

Origin: #43823, "Add another task now to create some kind of extension or subsystem to track dependencies. Like PyDurable and others. The idea here is that we can track multiple dependencies and then maybe create a backlog task or something else." Created in fa9c99bb8. Siblings: ULT-60.

Record: type none; no criteria and no plan (Definition of Done 0/4 checked); no open points in the task.

Estimate: complexity 3, effort 4, uncertainty 4; likely split.
- The change adds an extension folder and `docs/`, and the check may live in `scripts/`, so two or three owner folders, several files with tests and docs. Two points need the user: the mechanism ("extension or subsystem ... or something else") and the set of dependencies it covers.

Claims tested:
- "`patches/` holds `@earendil-works__chord@1.6.0`, `@earendil-works__pi-claude-code@0.1.0` and `@earendil-works__pi-durable@1.6.0`": false. Evidence: `ls patches/` returns `@earendil-works__chord@1.7.0.patch`, `@earendil-works__pi-claude-code@0.1.0.patch` and `@earendil-works__pi-durable@1.7.0.patch`; ULT-69 (Done) moved them to 1.7.0.
- "`scripts/pi-upstream.ts`, part of `pnpm check`, checks the `Pi upstream:` markers in `docs/pi-upstream.md` against the installed packages ...": holds. Evidence: `package.json:11` runs `node scripts/deps.ts && node scripts/pi-upstream.ts` in `check`; `node scripts/pi-upstream.ts` prints "✓ 40 Pi couplings listed in docs/pi-upstream.md, each present and marked." The seven packages are the `@earendil-works` dependencies at `package.json:25-31`.
- "`pnpm-lock.yaml` pins the rest": holds. Evidence: `git ls-files pnpm-lock.yaml` lists it, and `pnpm-lock.yaml:37` resolves `@earendil-works/pi-durable`.
- The ask, an extension or subsystem that tracks the dependencies: holds, it is absent. Evidence: `ls extensions/` holds no such folder; the markers name only pi-durable (22), pi-claude-code (13), pi-coding-agent (5), pi-ai (2) and chord, and `grep -rln "pnpm outdated\|latest version" scripts/ extensions/*/README.md` returns nothing.
- Title: claims less, so the task is wider than its name; the origin allows "a backlog task or something else".

Paths checked: `patches/`, `scripts/pi-upstream.ts`, `docs/pi-upstream.md`, `pnpm-lock.yaml`.

Context:
- Today: two checks exist, neither of them a dependency tracker. `scripts/deps.ts` prints the dependency graph between the built-in extensions and fails on a cycle or on a core-tier extension that needs an optional one (`node scripts/deps.ts` prints "✓ 68 extensions, 162 edges: no cycles"). `scripts/pi-upstream.ts` matches each `Pi upstream:` marker to the installed version and to its entry in `docs/pi-upstream.md`. Nothing says that a newer release of pi-codemode, pi-mcp or pi-schema exists.
- ULT-69 (Done) names this task: "ULT-62: it will track these dependency versions. It has no order requirement against this work."
- ULT-68 (To refine) names this task: "It asks for a way to track dependencies, pi-durable included." It leaves no work to this task.
- related: ULT-68, which shares `patches/`, `docs/pi-upstream.md` and `scripts/pi-upstream.ts`, and upgrades pi-durable instead of tracking versions.
- related: ULT-69, which shares the three patch files and the markers, and finished one upgrade to 1.7.0.
- The description quotes the user with small edits: "PyDurable" is written "Pi Durable", and "The idea here is" is written "The idea is".
- Milestone: none; no milestone fits, because none holds a task with this owner folder or subject. m-4 "Improvements to tools" holds chat tool cards only (ULT-49, ULT-66, ULT-72).

Suggestions:
- type: `feature`, because the task asks for a new extension or subsystem and it has no type today.

Questions for the user:
- Which mechanism should track the dependencies: a new extension, a check in `scripts/`, or a section of `docs/pi-upstream.md`? because the origin offers "an extension or subsystem" and "something else", and the facts do not choose one.
- Which dependencies must it cover: the seven `@earendil-works` packages only, or also the other packages and the three patches? because the markers cover five packages and nothing covers pi-codemode, pi-mcp or pi-schema.
- When a dependency changes, should it open a backlog task, and under which status? because the origin says "maybe create a backlog task or something else".

Not checked: whether a check can learn about a newer release on the network, because that needs the network; the UI of a future extension, because no code exists yet.
<!-- SECTION:NOTES:END -->
