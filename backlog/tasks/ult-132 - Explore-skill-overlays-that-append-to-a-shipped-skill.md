---
id: ULT-132
title: Explore skill overlays that append to a shipped skill
status: To refine
assignee: []
created_date: '2026-12-14T20:21:24Z'
updated_date: '2026-12-15T21:48:56Z'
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
<!-- SECTION:NOTES:END -->
