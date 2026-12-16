What this Ultimate runs on, in the right panel's Info tab: the shown conversation's workspace (its checkout, the lander queue and every checkout counted, from workspaces' `Workspaces`), its model and usage, code (branch, sha, dirty, build, "core changed · restart pending"), execution environment, machine, process (uptime, generation, restart), persistence, skills and context files. Extensions and their load errors live in the Settings page's Extensions section.

Most of it comes from `useSystem()` (the server's `system` event), `useConversation()` and `useModels()`. The Context
files and Skills sections and the ⌘K → Run a skill picker come from prompt's `contextFiles` and `skills` actions
(`resources.tsx` and `skill-picker.tsx`): they answer for the shown conversation's folder, so a branch shows the
`AGENTS.md` and `.pi/skills` of its own checkout, and the picker offers the skills its command will find. The panel
asks again when it mounts, when the window regains focus and after a server restart, not while a file changes.
Paths copy on click; which sections are collapsed is kept in durable UI state. `rows.tsx` holds the section, row, and
copy primitives. A skill row shows its scope, owner, manual mark, override count and overlay count (`· overlays one`,
`· overlays 2`).
