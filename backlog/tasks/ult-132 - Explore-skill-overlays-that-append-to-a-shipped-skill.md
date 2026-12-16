---
id: ULT-132
title: Explore skill overlays that append to a shipped skill
status: To refine
assignee: []
created_date: '2026-12-14T20:21:24Z'
updated_date: '2026-12-16T00:26:55Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
