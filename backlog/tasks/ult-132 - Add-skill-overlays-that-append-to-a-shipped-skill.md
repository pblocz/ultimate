---
id: ULT-132
title: Add skill overlays that append to a shipped skill
status: Done
assignee: []
created_date: '2026-12-14T20:21:24Z'
updated_date: '2026-12-16T02:27:02Z'
labels:
  - skills
  - agents
milestone: m-4
dependencies: []
priority: medium
ordinal: 164000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Add a task to explore skill overlays, so similar to the agent overlays where we just append something a similar behavior to skills."
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A later scope folder with the base skill's name and `SKILL.append.md` extends the skill. The skill's path points to a merged `SKILL.md` under the project home with the base body then the appended text, and the shipped `SKILL.md` stays unchanged. Check: one fast test in `test/skills.test.ts`: an extension skill and a user `SKILL.append.md` return a skill whose path is under the test project home; that file holds the base body then the appended text; the shipped file does not hold the appended text.
- [x] #2 `SKILL.prepend.md` puts its text after the base frontmatter and before the base body. Check: one fast test in `test/skills.test.ts`: the merged file holds the base frontmatter, then the prepended text, then the base body.
- [x] #3 Two overlays merge in layer order: user prepend, project prepend, base body, user append, project append. Check: one fast test in `test/skills.test.ts` with a user overlay and a trusted project overlay asserts that exact order of unique marker lines.
- [x] #4 The merged folder holds the base skill's supporting files and none from the overlay folder. Check: one fast test in `test/skills.test.ts`: a base with `references/guide.md` and a user overlay with `SKILL.append.md` and `references/extra.md` give a merged folder with `references/guide.md` and without `references/extra.md`.
- [x] #5 A change to the base, to an overlay, or the removal of an overlay is seen on the next `projectSkills()` call, with no restart. Check: one fast test in `test/skills.test.ts`: edit the append file and the base between calls; each merged file holds the new text; remove the overlay folder and the skill's path returns to the base `SKILL.md`.
- [x] #6 A later folder with `SKILL.md` uses only its `SKILL.md`, and a marker file beside it gives the warning `<file name> is ignored: the folder has SKILL.md` with the marker file's path. Check: one fast test in `test/skills.test.ts`: a later `SKILL.md` with `SKILL.append.md` returns the later skill's text only and that warning with the marker path.
- [x] #7 An overlay with no earlier skill of its name gives no skill and the warning `An overlay needs an earlier skill named <name>` with the overlay folder's path. Check: one fast test in `test/skills.test.ts`: a user `ghost/SKILL.append.md` with no base gives no `ghost` skill and that warning with the `ghost` folder path.
- [x] #8 A later full `SKILL.md` still replaces the earlier skill and lists the earlier path in `overrides`; an earlier overlay does not survive it. Check: the existing fast test that loads every scope and checks the later skill wins and its `overrides` list stays green with the `home` field added to its fixture.
- [x] #9 `/skill:name` sends the merged text, with the prepended text first and the appended text last. Check: one fast test in `test/skills.test.ts`: `expandSkillCommand('/skill:ship', skills)` returns a `<skill>` block that holds the prepended text, the base body and the appended text in that order.
- [x] #10 A `.pi/skills` overlay in an untrusted working directory lists the merged skill and answers `/skill:` with its text; an `always: true` base loads no text from that directory into the system prompt until the working directory is trusted. Check: one fast test in `test/skills.test.ts`: without trust, the skill's `alwaysBody` holds the base body only; after trust, it holds the appended text too.
- [x] #11 A skill row keeps the base `SKILL.md` path and lists the marker file paths in `overlays`; a warning names the source file, not the merged file. Check: one fast test in `test/skills.test.ts` over `skillRows(projectSkills(...))`: a skill with an append overlay has `path` equal to the base `SKILL.md` and `overlays` equal to the marker path; a base with `always: true` and `disable-model-invocation: true` has its conflict warning at the base `SKILL.md` path.
- [x] #12 The Info panel shows `· overlays one` on a skill row with one overlay and `· overlays 2` on one with two. Check: one fast test in `extensions/info/test/web/sections.test.ts` renders the Skills section with those rows and finds both tags.
- [x] #13 The docs explain the overlay folder, the merge order, the merged copy under the project home, the warnings, the `overlays` field, the trust rule and the generated files in the runtime home; the stale lines no longer state the old rule alone. Check: read `docs/settings.md` (Skills section: the overlay folder, merge order, the merged copy, warnings, `overlays` field, trust rule; the sentence "A later skill replaces an earlier skill with the same name." now names the overlay exception), `docs/extensions/places.md` (the overlay folder in the project skills), `docs/extensions/server.md` (`skills(cwd)` names `overlays` and the merged path), `docs/running.md` (the Runtime home row names the generated skill files), `extensions/prompt/README.md` (the merged location in the skill list and `overlays` in `skillRows`) and `extensions/info/README.md` (the overlay count on the skill row); confirm each states the parts that apply to it.
- [x] #14 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

A later skill of the same name replaces the earlier skill (`server/skills.ts`). To add one section to a shipped skill, a user copies the whole skill folder into `~/.ultimate/skills/` or the project's skills folder. The copy then stops receiving changes to the shipped skill. The user's copies of `refine-task`, `coding-execution` and `coding-review` already differ from the shipped text, and the `refine-task` copy is behind the shipped skill in several places.

**Why:** "Add a task to explore skill overlays, so similar to the agent overlays where we just append something a similar behavior to skills." Success: a user adds `SKILL.append.md` or `SKILL.prepend.md` to a folder with the skill's name, and the skill carries that text while the shipped skill keeps updating.

### Outcome

A later scope folder with a skill's name and `SKILL.append.md` or `SKILL.prepend.md` extends that skill, so the agent reads the base skill with the extra text.

### Approach

An overlay is a folder in any skill layer with the base skill's name and one or both of `SKILL.append.md` and `SKILL.prepend.md`. It has no `SKILL.md`. Its files are plain Markdown body text. The folder name is the skill's loaded name. The base `SKILL.md` keeps its frontmatter and its settings: `name`, `description`, `always` and `disable-model-invocation`.

`projectSkills()` merges the base with each overlay in layer order. The merged text is the prepended text in layer order after the frontmatter, then the base body, then the appended text in layer order. A blank line separates the parts. Other files in an overlay folder have no effect. The loader takes the project home from its host, the same `home` the extensions receive.

When a skill has at least one overlay, `projectSkills()` writes the merged skill to a folder named after the skill under the project home (`host.home`, where the web bundle also lives). That folder is a complete copy of the base skill folder: a `SKILL.md` with the merged text, and every supporting file the base skill ships (`references/`, `assets/`, `scripts/` and any other folder). Relative paths in the base text therefore resolve inside the merged folder, as in the shipped skill. The skill's file path points to it, so the system prompt lists it and the agent reads the complete skill, with its relative references, like a normal skill. The merged folder is keyed by the sources it merges, so two working directories with different overlay sets do not overwrite each other. The source folders do not change. A change to the base, to an overlay, or the removal of an overlay updates the merged folder, or its removal, on the next `projectSkills()` call, with no restart. Warnings and the Info row name the source files, not the merged file.

```mermaid
flowchart LR
  base["shipped skills/refine-task/SKILL.md"] --> merge["projectSkills()"]
  user["~/.ultimate/skills/refine-task/SKILL.append.md"] --> merge
  merge --> view["merged folder under the project home: SKILL.md and the base files"]
  prompt["system prompt and /skill:name"] --> view
  agent["agent read"] --> view
```

A folder with `SKILL.md` is a full skill and still replaces the earlier skill. A later full `SKILL.md` replaces the merged skill, including its earlier overlays, and gives no warning, as a later full agent definition does. A `SKILL.append.md` or `SKILL.prepend.md` in a folder that has `SKILL.md` has no effect and gives the warning `<file name> is ignored: the folder has SKILL.md`, with that file's path.

An overlay folder with no earlier skill of its name has no effect and gives the warning `An overlay needs an earlier skill named <name>`, with the overlay folder's path.

A skill row from `prompt`'s `skills` action gains `overlays`: the marker file paths. The row's `path` stays the base `SKILL.md`. The Info panel shows `· overlays one` or `· overlays N` on the row, next to `· overrides N`.

### Scope

**Size:** one branch, `server/skills.ts`, the prompt contract and Info row, the docs and tests.

**Non-goals:**
- Do not merge or replace supporting files from an overlay folder. Other files there are ignored.
- Do not let an overlay change `always`, `disable-model-invocation`, `description` or another frontmatter setting.
- Do not add an insertion marker or an anchor in the middle of a skill. The overlay adds text after the frontmatter and after the body only.
- Do not copy another skill folder to satisfy a relative path that leaves the base skill folder, such as `ledger`'s Markdown link `../refine-task/SKILL.md`.
- Do not change agent overlays, or how a later full `SKILL.md` replaces an earlier skill.
- Do not change the ⌘K Run a skill picker.
- Do not convert or change the user's current copies in `~/.ultimate/skills/`.

**Files:**
- `server/skills.ts`: overlay detection, merge, merged folder under `host.home`, warnings.
- `extensions/prompt/refs.ts`, `extensions/prompt/server.ts`: the `overlays` field and the row mapping.
- `extensions/info/resources.tsx`: the overlay count on the skill row.
- `docs/settings.md`, `docs/extensions/places.md`, `docs/extensions/server.md`, `docs/running.md`: the overlay folder, merge order, merged copy, warnings, the `overlays` field and the generated files in the runtime home.
- `extensions/prompt/README.md`, `extensions/info/README.md`: the skills list and the row.

**Related tasks:**
- ULT-137 "State the rule that skills and agent text is generic and the project holds the specifics": the rule says a shipped skill stays generic and the project adds its specifics in the project instructions or a user overlay. A skill overlay is one way to add those specifics. No order is necessary.

### Decisions

1. Scope: this task adds skill overlays to Ultimate as a feature; it is not only a recommendation. [user]
2. Overlay shape: a same-named folder in a later scope holds `SKILL.append.md` and `SKILL.prepend.md` and no `SKILL.md`. A folder with `SKILL.md` still replaces the skill. [user] Rejected: `overlays/*.md` in a same-named folder, because the Agent Skills proposal closed without adoption and it appends only by file name order. Rejected: a marked `SKILL.md` with a frontmatter field, because it needs a frontmatter that other tools read as a normal skill.
3. Supporting files: an overlay holds only the two text files; other files in the overlay folder are ignored. [user]
4. Merge target: `projectSkills()` writes one merged `SKILL.md` under the project home, which the agent reads on demand, with the base skill's supporting files. [user] Rejected: the prompt lists the base file and the overlay files and the agent joins them, because the agent would merge the text itself instead of reading one complete skill.

### Choices I made

- Overlay files are body text only; the base `SKILL.md` supplies the frontmatter and its settings.
- Merge order is layer order inside each side: prepends in layer order, then the base body, then appends in layer order. A blank line separates the parts; no generated heading or divider.
- The merged folder is a copy of the whole base skill folder, so relative references resolve as in a normal skill folder. A relative path that leaves that folder, such as `ledger`'s `../refine-task/SKILL.md` link, does not resolve.
- A later full `SKILL.md` replaces the merged skill with no warning, as the approved shape rule and agent overlays do: a later full agent definition replaces an overlaid definition.
- A marker file in a folder that has `SKILL.md` warns `<file name> is ignored: the folder has SKILL.md`, so a misplaced append file does not go unnoticed.
- An overlay with no earlier skill warns `An overlay needs an earlier skill named <name>`, like an agent overlay with no earlier definition.
- Existing scope and trust rules apply to overlay folders: a project overlay loads only when the project is trusted. An `always` body includes text only from layers trusted for bodies. If the base layer is untrusted, the skill has no always body, as today. If only a `.pi/skills` overlay is untrusted, the always body holds the base text without that overlay's text; the skill lists and answers `/skill:` with the merged text.
- The merged folder is keyed by its sources so two working directories with different overlays do not overwrite each other. A removed overlay returns the skill's path to the base `SKILL.md`.
- The Info row shows `· overlays one` or `· overlays N`; the ⌘K Run a skill picker does not change.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Skill overlay patterns in other tools (research 2026-12-15)

Today Ultimate replaces a same-named skill. No client in the Agent Skills standard merges skill bodies. The projects below added their own overlay mechanism. None is in the standard. Proposal agentskills/agentskills#220 (`overlays/*.md` inside a skill folder, not discovered alone, loaded after activation) is closed and not adopted.

### Patterns

- **Folder without `SKILL.md` as an extension.** yelmuratoff/exuno#41: a folder with the inherited skill's name and no `SKILL.md` adds its files to the inherited skill. A file at the same path replaces the base file. `SKILL.append.md` appends to the inherited `SKILL.md`. A folder with its own `SKILL.md` still replaces the skill.
- **Sibling append and prepend files.** Most common shape.
  - laravel/boost#537: `.ai/skills/<name>/SKILL.append.md` appends. `SKILL.prepend.md` inserts after the frontmatter. Guidelines use `core.append.md` and `core.prepend.md`.
  - oliveralerubio/muster#77: `skill-overlays/<name>/SKILL.append.md` is appended after a `---` divider. Other files are added or replace the same path. A manifest `append = "..."` also exists. Overlays apply at render time, so upstream pins and update checks stay clean.
  - misty-step/harness-kit#12: `overlays/<harness>/<skill>/` is merged on top of `core/<skill>/`, with `SKILL.append.md` for harness-specific text.
- **Patch plus append against a pinned upstream.** gke-labs/kube-agents `docs/designs/upstream-skill-overlays.md`: upstream copy, `upstream.lock`, numbered patch files, and `append.md`. Sync does a three-way merge and stops for a person on conflict. Issue #4083 proposes the same for customer overlays.
- **Skill text names an overlay file.** dikology/skills#44: `SKILL.md` tells the agent to read `.agents/skills/<name>/overlay.md` before the first step. No loader change. chen09/skillcraft#18: `overlays/<skill>/section.md` with `upstream.json`, applied by a script.
- **Render-time overlays by model or harness.** nightgauge/nightgauge ADR 016: `_overlays/` under `skills/_shared/` and `skills/<skill>/`, resolved per provider, tier, and model, composed general to specific. EoinFarrell/dotfiles#24: materialize upstream plus patch at link time and fail loudly when the patch does not apply.

### Common rules across these patterns

- `SKILL.md` stays the only entry point. Overlays never appear as separate skills in the catalog.
- The marker is a file name (`SKILL.append.md`, `SKILL.prepend.md`) or the absence of `SKILL.md`.
- A folder with `SKILL.md` still replaces the base skill. The current override behavior stays.
- Extra files join the skill directory. A same-path file replaces the base file, or the overlay refuses.
- The merge happens at load or render time. The shipped folder stays untouched, so updates keep the overlay.
- Prepended text goes after the frontmatter, never before it.
- A changed base fails loudly, or stops for a person, when the overlay cannot apply.

### Choice for refinement

- `SKILL.append.md` and `SKILL.prepend.md` files inside the overriding skill folder (most common).
- A folder with no `SKILL.md` that extends by files.
- `overlays/*.md` inside the skill folder, as agentskills#220 proposed.

No implementation decision is made.

## Sources for the skill overlay patterns

- Agent Skills standard, specification: https://agentskills.io/specification
- Agent Skills standard, name collisions and discovery: https://agentskills.io/client-implementation/adding-skills-support
- agentskills/agentskills#220, "Proposal: Skill overlays for domain-specific specialization": https://github.com/agentskills/agentskills/issues/220
- yelmuratoff/exuno#41, "extend an inherited skill instead of replacing it": https://github.com/yelmuratoff/exuno/pull/41
- laravel/boost#537, "allow extending guidelines/skills with custom content": https://github.com/laravel/boost/pull/537
- oliveralerubio/muster#77, "customization overlays applied on top of upstream skills": https://github.com/oliveralerubio/muster/pull/77
- misty-step/harness-kit#12, "add harness overlays and capability gating": https://github.com/misty-step/harness-kit/pull/12
- gke-labs/kube-agents, upstream skill overlays design: https://github.com/gke-labs/kube-agents/blob/main/docs/designs/upstream-skill-overlays.md
- gke-labs/kube-agents#4083, customer skill overlay artifact: https://github.com/gke-labs/kube-agents/issues/4083
- dikology/skills#44, a place for a consuming repo overlay: https://github.com/dikology/skills/issues/44
- chen09/skillcraft#18, third-party skill overlays: https://github.com/chen09/skillcraft/pull/18
- nightgauge/nightgauge#73, model-aware skill overlays (ADR 016): https://github.com/nightgauge/nightgauge/issues/73
- nightgauge ADR 016: https://github.com/nightgauge/nightgauge/blob/main/docs/decisions/016-model-aware-skill-overlays.md
- EoinFarrell/dotfiles#24, skill overlays that survive upstream pulls: https://github.com/EoinFarrell/dotfiles/issues/24

Refinement in progress, #249958. Scope: the user chose that ULT-132 adds skill overlays to Ultimate as a feature task (option a). It is not only an exploration or a design recommendation. The research already in the task notes stays as the source. Milestone m-4 stays. The task relates to ULT-137 "State the rule that skills and agent text is generic and the project holds the specifics", with no order requirement.

Refinement in progress, #249958. Shape: the user chose `SKILL.append.md` and `SKILL.prepend.md` in a same-named folder without `SKILL.md` (option a). A folder with its own `SKILL.md` still replaces the skill. The user asked whether the research found insertion in the middle. The answer: laravel/boost#537 prepends text after the frontmatter, and gke-labs/kube-agents edits the middle with numbered patch files and a three-way merge. No other pattern in the research inserts in the middle.

Refinement in progress, #249958. Supporting files: the user chose option c. An overlay folder holds only `SKILL.append.md` and `SKILL.prepend.md`. Other files in the folder, such as `references/project-rules.md`, are ignored. An overlay can add text only; it cannot add or replace a supporting file. The user also asked how agent overlays work today: a later `.md` file with `addTools` extends the earlier definition of its name. Its settings replace, its tool lists add, and its body is appended under `## User additions` or `## Project additions`. An agent is one file, so it has no supporting files.

Refinement in progress, #249958. Mechanism: the user chose approach A. `projectSkills()` writes one merged `SKILL.md` under the project home (`host.home`, where the web bundle also lives), and the skill list points to it, so the agent reads the prepend, base body and append in one read. The base folder stays the source and the merged folder holds a copy of the base's supporting files, so relative references work. The user asked how other systems and Hermes Agent do it. Almost all surveyed tools materialize a merged skill file (boost, muster, harness-kit, skillcraft, nightgauge, kube-agents, dotfiles); agentskills#220 (closed) had the client load overlay files; dikology edits the skill text to point to an overlay file. nightgauge inserts at an optional `<!-- overlay -->` anchor in the base skill, the only middle-insert pattern found. Hermes Agent has no overlay: it copies bundled skills into `~/.hermes/skills/`, records origin hashes, and skips an update when the user copy changed. It picks one copy by tier precedence and does not merge.

Refinement in progress, #249958. Refinement review (one independent refinement-review subagent over the draft): 3 for the user, 10 minor, 2 too much. Results:
- Earlier overlay under a later full `SKILL.md` (user pile): answered. The approved playback said "A later full `SKILL.md` of the same name replaces the merged skill", and agent definitions replace an overlaid definition with no warning (`lib/agents.ts`, `discoverAgents`). The draft states it in Approach and Choices; criterion 8 says an earlier overlay does not survive.
- `docs/running.md` becomes false (user pile): fixed. Added to Files and the docs criterion; the Runtime home row names generated skill files.
- Trust rule missing from the docs criterion (user pile): fixed. The criterion and Choices name the `always` trust rule.
- `projectSkills()` has no `home` (minor): fixed. Approach says the loader takes `home` from its host; the test fixtures pass it; criterion 8 notes the fixture change.
- Merged folder keyed by skill name only (minor): fixed. Approach and Choices key it by its sources, so two working directories do not overwrite each other.
- Folder name vs loaded skill name (minor): fixed. Approach says the overlay folder name is the skill's loaded name.
- `always` rule for untrusted layers (minor): fixed. Choices states that an `always` body includes text only from layers trusted for bodies; an untrusted base has no always body, and an untrusted `.pi/skills` overlay leaves the base text in the always body.
- Criterion 8 base-revision run (minor): fixed. Criterion 8 is the regression guard with the `home` field added.
- Criterion 11 vacuous warning (minor): fixed. Uses `skillRows` and an `always: true` plus `disable-model-invocation: true` base, and asserts the warning path is the base `SKILL.md`.
- Criterion 10 prompt test too big (minor and too much): fixed. The `test/prompt.test.ts` criterion is removed; criteria 1, 9 and 10 prove the path and the body.
- Docs criterion read check (minor): fixed. It names the facts and stale lines for each document.
- Criterion 5 change detection (minor): fixed. It adds a base edit and an overlay removal that returns the path to the base `SKILL.md`.
- Review criterion wording (minor): no change. `refine-task` and `coding-execution` require the standard review criterion word for word and a follow-up review round when a fix changes the tip.
- `overlays` field order (too much): fixed. Approach and criterion 11 say the marker file paths only.

Refinement in progress, #249958. The user asked whether the merged folder must copy the whole skill folder, or relative paths would break. The draft already did that; the Approach now states it directly: the merged folder is a complete copy of the base skill folder (the merged `SKILL.md` plus every supporting file, such as `references/`, `assets/` and `scripts/`). Only the overlay's other files are not copied, per the user's text-files-only choice. A relative path that leaves the base skill folder, such as the `ledger` skill's Markdown link `../refine-task/SKILL.md`, does not resolve in the merged copy; added to Non-goals and Choices.

Approved by the user on 2026-12-16 in #249958.

Rejected: `overlays/*.md` in a same-named folder: the Agent Skills proposal closed without adoption, and it appends only by file name order.
Rejected: a marked `SKILL.md` with a frontmatter field: it needs a frontmatter that other tools read as a normal skill.
Rejected: the prompt lists the base file and the overlay files and the agent joins them: the agent would merge the text itself instead of reading one complete skill.

Refinement review (one independent refinement-review subagent over the draft):
- Earlier overlay under a later full `SKILL.md` (user pile): fixed in Approach, Choices and criterion 8; the approved playback says a later full `SKILL.md` replaces the merged skill, and agent definitions replace an overlaid definition with no warning.
- `docs/running.md` becomes false (user pile): fixed in Files and criterion 13.
- Trust rule missing from the docs criterion (user pile): fixed in criterion 13 and Choices.
- Rolled-up minor findings: the loader takes `home` from its host (Approach, criterion 8); the merged folder is keyed by its sources (Approach, Choices); the overlay folder name is the loaded skill name (Approach); the `always` trust rule is stated (Choices, criterion 10); criterion 8 is the regression guard with the fixture change; criterion 11 warns on a real conflict and checks the source path; the prompt test criterion was removed; criterion 13 names the facts and stale lines per document; criterion 5 adds a base edit and an overlay removal; the `overlays` order detail was removed.
- Two too-much findings: the removed prompt test criterion and the removed `overlays` order detail.
- Review criterion wording (minor): no change; the project requires the criterion word for word and a follow-up review round covers a new tip.
- The user asked whether the merged folder must copy the whole skill folder so relative paths do not break. Approach, Choices and Non-goals now state that the merged folder is a complete copy of the base skill folder, and that a path leaving it, such as `ledger`'s `../refine-task/SKILL.md` link, does not resolve.

## Implementation evidence (tip 07faffb59)

Acceptance criteria at 07faffb59; commands run in worktree /home/node/.ultimate/projects/workspace-c52ddf65/worktrees/257321. Failing run at base 55092f8b with the new tests: `pnpm test --run test/skills.test.ts` 11 failed / 10 passed; `pnpm test --run extensions/info/test/web/sections.test.ts` 1 failed / 9 passed.

1. **Overlay append and merged copy.** `test/skills.test.ts > merges a user SKILL.append.md into a copy of the base skill under the runtime home`: filePath under `<home>/skills/<12-hex>/ship/SKILL.md`, exact text frontmatter + base body + append, base `SKILL.md` unchanged. Pass 07faffb59; failed 55092f8b (no merge).
2. **Prepend after frontmatter.** `test/skills.test.ts > puts SKILL.prepend.md after the base frontmatter and before the base body`: exact merged text frontmatter, prepend, base body. Pass 07faffb59; failed 55092f8b.
3. **Layer order.** `test/skills.test.ts > merges user and trusted project overlays in layer order around the base body`: unique markers in order user-prepend, project-prepend, base, user-append, project-append. Pass 07faffb59; failed 55092f8b.
4. **Supporting files.** `test/skills.test.ts > copies the base supporting files into the merged folder and none from the overlay folder`: `references/guide.md` copied; `references/extra.md` absent. Pass 07faffb59; failed 55092f8b.
5. **Change detection and removal.** `test/skills.test.ts > updates the merged copy on each load and returns to the base skill when the overlay is removed`: edited base and append show in the merged file, stale supporting file removed, removed overlay returns base path and prunes copy and manifest. `keeps merged folders of two working directories apart and prunes only the one whose overlay is gone`: two cwd overlay sets have different paths, both copies survive until one overlay is removed, then only that copy is pruned. Pass 07faffb59; first failed 55092f8b.
6. **Later full SKILL.md with marker.** `test/skills.test.ts > uses only a later full SKILL.md and warns that the marker beside it is ignored`: user skill wins, marker text absent, `overlays: []`, warning `SKILL.append.md is ignored: the folder has SKILL.md` with marker path. Pass 07faffb59; failed 55092f8b.
7. **Overlay with no base.** `test/skills.test.ts > warns for an overlay with no earlier skill of its name`: no `ghost` skill, warning `An overlay needs an earlier skill named ghost` at the ghost folder; hidden folder, marker-less folder, broken link, loose skill and directory marker add no skill or warning; a loose root-level skill gives the same orphan warning. Pass 07faffb59; failed 55092f8b.
8. **Later full skill replaces.** Existing `test/skills.test.ts > loads every scope, lets later scopes override and keeps Pi diagnostics` stays green with `home` added to the fixture (passed at 55092f8b with new tests and at 07faffb59). Added `replaces an earlier overlay with a later full SKILL.md`: project `SKILL.md` path wins, `overrides` lists the extension base path, `overlays: []`, no ship warnings.
9. **/skill:name.** `test/skills.test.ts > expands /skill:name with the prepended text, base body and appended text in that order`: block holds prepend, base body, append in order. Pass 07faffb59; failed 55092f8b.
10. **Untrusted .pi/skills overlay.** `test/skills.test.ts > keeps an untrusted working directory overlay out of the always body until trust`: before trust alwaysBody is base only while expandSkillCommand holds the appended text; after trust alwaysBody is base + append. Pass 07faffb59; failed 55092f8b.
11. **Skill row and warning paths.** `test/skills.test.ts > keeps the base path in the skill row, lists overlay markers, and names the base file in a warning`: `skillRows` path is base `SKILL.md`, `overlays` is the marker paths, always/disable warning path is the base `SKILL.md` and not under the runtime home. Pass 07faffb59; failed 55092f8b.
12. **Info overlay count.** `extensions/info/test/web/sections.test.ts > shows the overlay count on a skill row`: finds `extension · overlays one</span>` and `project · overlays 2</span>`. Pass 07faffb59; failed 55092f8b.
13. **Docs.** docs/settings.md states the overlay folder, layer merge order, merged copy under `<runtime home>/skills/<hash>/<name>/` with manifest and supporting files, warnings, `overlays` row field, trust rule, loose-skill rule, and the old "A later skill replaces an earlier skill with the same name." sentence now names the overlay exception. docs/extensions/places.md names the overlay folder in project skills. docs/extensions/server.md `skills(cwd)` names `overlays`, `basePath` and the merged path. docs/running.md Runtime home row names merged skill copies with their manifests. extensions/prompt/README.md names the merged location and `overlays` in `skillRows`. extensions/info/README.md names the overlay count on the skill row. Verified by reading these sections at 07faffb59.
14. **Review.** Below; APPROVED for tip 07faffb59.

Extra tests: symlinked base folder and symlinked `SKILL.md` leave the linked file unchanged after two loads; empty overlay adds no blank line; merged folder is named after the skill under its 12-hex source-key folder.

Checks at 07faffb59: `pnpm test --run test/skills.test.ts extensions/info/ extensions/prompt/` 7 files, 45 passed; `pnpm test --run test/prompt.test.ts` 8 passed; `pnpm test --run test/workspace-configuration.test.ts extensions/extensions/test/system.test.ts` passed; `pnpm test --run extensions/onboarding/test/onboarding-flow.test.ts` 2 passed; `pnpm exec vp check --no-fmt` on changed source and test files passed; `vp fmt --check` on server/skills.ts and test/skills.test.ts passed.

Mutation at 07faffb59: `pnpm test:mutation --mutate <changed line ranges of 55092f8b..07faffb59> --testFiles test/skills.test.ts,extensions/info/test/web/sections.test.ts,extensions/prompt/test/actions.test.ts --ignoreStatic --force`: 153 killed, 0 survived, 0 no coverage, 0 timeout, 1 ignored. Ignored: server/skills.ts:73 BlockStatement from the inline disable comment; an empty catch returns undefined too and the directory-marker test runs the catch path. No ignored static mutants.

## Drift from the approved plan

- The merged copy is `<runtime home>/skills/<hash>/<name>/SKILL.md`: the name folder is named after the skill as the plan says, and its parent folder is keyed by the source files. A plain-line manifest `<hash>.json` beside it records the sources so a copy is pruned when one source is gone; this manifest is an implementation addition.
- An overlay extends only a `SKILL.md` folder skill. A loose root-level `.md` skill gets the orphan warning; the plan did not cover it.
- A base file that vanishes between Pi's load and the merge read throws; the earlier read guard was removed because it had no test and its Stryker disable hid a non-equivalent mutant. No user-visible path changes this.
- Extra tests beyond the criteria: symlinked base folder and linked `SKILL.md`, empty overlay, loose skill, hidden/plain/broken folders, two working directories.

## Review, #258723, range 55092f8b..ab1ad3bba: NEEDS CHANGES

- [P1] Symlinked base skill folder overwrote the linked SKILL.md, server/skills.ts:112-113: fixed in d79782d5d.
- [P2] Merged folder name made the transcript show the hash suffix, server/skills.ts:109: fixed in d79782d5d (folder named after the skill).
- [P2] Cache upkeep could throw on a bad manifest, a missing copy, or a vanished base file, server/skills.ts:90,93,262: fixed in d79782d5d and 07faffb59 (plain-line manifest, force prune, guard then removed with direct read).
- [P3] Loose root-level skill could be overlaid, server/skills.ts:247: fixed in d79782d5d (orphan warning).
- [P3] Stale copy after a later full SKILL.md and rewriting on every load: no change; kept as non-blocking accepted behavior.
- [P3] Manifest not documented: docs updated in 07faffb59.
Decisions: none

## Review follow-up, #258723, range ab1ad3bba..d79782d5d: NEEDS CHANGES

- [P2] A symlinked SKILL.md was still overwritten, server/skills.ts:124-126: fixed in 07faffb59.
- [P2] Stryker disable on the untested base-read guard hid a non-equivalent mutant, server/skills.ts:277-278: fixed in 07faffb59 (guard and disable removed).
- [P3] docs/settings.md loose skill rule and docs/running.md manifests: fixed in 07faffb59.
- [P3] Update test no longer checks copy removal: no change; keeps merged folders of two working directories apart and prunes only the one whose overlay is gone covers removal.
- Earlier findings: linked folder P1 fixed; folder naming P2 fixed; cache safety P2 fixed; loose skill P3 fixed; stale copy and rewrite kept non-blocking.
Decisions: none

## Review follow-up, #258723, range d79782d5d..07faffb59: APPROVED

- [P2] Symlinked SKILL.md overwritten, server/skills.ts:125-126: fixed in 07faffb59; test failed on d79782d5d and passes on the tip.
- [P2] Untested base-read guard and Stryker disable, server/skills.ts:277: fixed in 07faffb59; throw accepted as the option without a test.
- [P3] Docs for loose skill and manifests: fixed in 07faffb59.
Decisions: none
Whole range covered: 55092f8b6d50bc5898fa46afc5fed246e9a3d8f7..07faffb59

## Review follow-up, #258723, range 07faffb59..135d57e8e: APPROVED

- Formatting only: vp fmt realigns the docs/running.md runtime-home table, whose wider row failed pnpm check at the lander. No code or test changed; earlier test and mutation records still apply.
Decisions: none
Whole range covered: 55092f8b6d50bc5898fa46afc5fed246e9a3d8f7..135d57e8e
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-16T01:38:09Z

---

Landing audit #260060 checked 07faffb: passed.
- Criterion 1: met. Commit 07faffb59 records the passing run of test/skills.test.ts, which holds `merges a user SKILL.append.md into a copy of the base skill under the runtime home`. That test checks the path under the runtime home, the merged text order and that the base file stays unchanged.
- Criterion 2: met. Commit 07faffb59 records the passing run of `puts SKILL.prepend.md after the base frontmatter and before the base body`, which asserts the exact merged text.
- Criterion 3: met. Commit 07faffb59 records the passing run of `merges user and trusted project overlays in layer order around the base body`, which asserts the marker order user-prepend, project-prepend, base, user-append, project-append.
- Criterion 4: met. Commit 07faffb59 records the passing run of `copies the base supporting files into the merged folder and none from the overlay folder`, which checks references/guide.md is present and references/extra.md is absent.
- Criterion 5: met. Commit 07faffb59 records the passing run of `updates the merged copy on each load and returns to the base skill when the overlay is removed`, which edits the base and the append file and checks the path returns to the base SKILL.md after the overlay folder is removed.
- Criterion 6: met. Commit 07faffb59 records the passing run of `uses only a later full SKILL.md and warns that the marker beside it is ignored`, which checks the user skill text only and the warning with the marker path.
- Criterion 7: met. Commit 07faffb59 records the passing run of `warns for an overlay with no earlier skill of its name`, which checks no ghost skill and the warning with the ghost folder path.
- Criterion 8: met. The existing test `loads every scope, lets later scopes override and keeps Pi diagnostics` gained the `home` field in setup() and passed at 55092f8b and at 07faffb59. The added test `replaces an earlier overlay with a later full SKILL.md` checks the later path wins and `overrides` lists the base path.
- Criterion 9: met. Commit 07faffb59 records the passing run of `expands /skill:name with the prepended text, base body and appended text in that order`.
- Criterion 10: met. Commit 07faffb59 records the passing run of `keeps an untrusted working directory overlay out of the always body until trust`, which checks alwaysBody is base only before trust and holds the appended text after trust, while expandSkillCommand holds the appended text before trust.
- Criterion 11: met. Commit 07faffb59 records the passing run of `keeps the base path in the skill row, lists overlay markers, and names the base file in a warning`, which checks the base SKILL.md path, the marker paths in `overlays`, and the conflict warning at the base path.
- Criterion 12: met. Commit 07faffb59 records the passing run of extensions/info/test/web/sections.test.ts, which holds `shows the overlay count on a skill row` and finds `extension · overlays one</span>` and `project · overlays 2</span>`.
- Criterion 13: met. I read the diffs of docs/settings.md, docs/extensions/places.md, docs/extensions/server.md, docs/running.md, extensions/prompt/README.md and extensions/info/README.md at 07faffb59. Each states the parts that apply to it, including the old skill replacement sentence now naming the overlay exception.
- Criterion 14: met. The Review sections for #258723 cover 55092f8b..ab1ad3bba, ab1ad3bba..d79782d5d and d79782d5d..07faffb59, ending at the submitted tip. Every P0 to P2 finding has a result fixed in d79782d5d or 07faffb59, both in the range.

---

author: landing-audit
created: 2026-12-16T01:40:26Z

---

Landing audit #260060 checked 135d57e: passed.
- Criterion 1: met. Audit #260060 checked commit 07faffb. I compared the diff 07faffb...135d57e8: it changes only table whitespace in docs/running.md, not the skills test or code that criterion 1 rests on.
- Criterion 2: met. Audit #260060 checked commit 07faffb. The only later commit 135d57e8 reformats docs/running.md, so the passing prepend test result that criterion 2 rests on is unchanged.
- Criterion 3: met. Audit #260060 checked commit 07faffb. The diff 07faffb...135d57e8 does not touch server/skills.ts or test/skills.test.ts, so the layer-order test result that criterion 3 rests on is unchanged.
- Criterion 4: met. Audit #260060 checked commit 07faffb. The diff 07faffb...135d57e8 does not touch the supporting-file test or its code, so the result that criterion 4 rests on is unchanged.
- Criterion 5: met. Audit #260060 checked commit 07faffb. The diff 07faffb...135d57e8 does not touch the change-detection tests or the merge code, so the result that criterion 5 rests on is unchanged.
- Criterion 6: met. Audit #260060 checked commit 07faffb. The diff 07faffb...135d57e8 changes no code or test, so the marker-warning test result that criterion 6 rests on is unchanged.
- Criterion 7: met. Audit #260060 checked commit 07faffb. The diff 07faffb...135d57e8 changes no code or test, so the orphan-warning test result that criterion 7 rests on is unchanged.
- Criterion 8: met. Audit #260060 checked commit 07faffb. The diff 07faffb...135d57e8 changes no code or test, so the scope-override test result that criterion 8 rests on is unchanged.
- Criterion 9: met. Audit #260060 checked commit 07faffb. The diff 07faffb...135d57e8 changes no code or test, so the /skill:name expansion result that criterion 9 rests on is unchanged.
- Criterion 10: met. Audit #260060 checked commit 07faffb. The diff 07faffb...135d57e8 changes no code or test, so the trust and alwaysBody test result that criterion 10 rests on is unchanged.
- Criterion 11: met. Audit #260060 checked commit 07faffb. The diff 07faffb...135d57e8 changes no code or test, so the skill-row test result that criterion 11 rests on is unchanged.
- Criterion 12: met. Audit #260060 checked commit 07faffb. The diff 07faffb...135d57e8 changes no code or test, so the Info overlay count test result that criterion 12 rests on is unchanged.
- Criterion 13: met. Audit #260060 checked commit 07faffb. I compared the diff 07faffb...135d57e8: the docs/running.md change only pads the table cells, and its words, including the Runtime home row, stay the same.
- Criterion 14: met. The new `Review follow-up, #258723, range 07faffb59..135d57e8e: APPROVED` section covers the commit added since audit #260060, so the ranges end at the tip 135d57e8e and every P0 to P2 finding has a result fixed in the branch range.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 1d8a15ecd805f9add0cd987d267ef303c428f83b on ulti-agent-main (#24069), 5 commits.

Skill overlays extend a shipped skill with a same-named folder holding SKILL.append.md or SKILL.prepend.md, merged into a copy of the base skill under the runtime home, with layer order, source-keyed copies, warnings, the overlays row field and the Info overlay count. Fast tests prove criteria 1 to 12 and pass at 07faffb59, the six documents state the overlay rules, and the recorded review covers the submitted tip 135d57e8e. The branch has not landed.
<!-- SECTION:FINAL_SUMMARY:END -->
