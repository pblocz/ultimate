Ultimate's system prompt: runtime guidance, project context, skills, and the source reload layers.

The environment section names the effective working directory, shared workspace, and installed application. Its paths
and commands refer to the server process environment, which can be a container, not necessarily the physical host.
These labels impose no new file-access restriction and do not require a Git checkout. It also names the user and project
env files for values that skills, tools, commands and extensions read, and points to
`docs/settings.md#environment-files` for the full rules.

Build IDs stay out of the system prompt. A build that does not change prompt contributions can keep the prompt cache.
The input that starts a
conversation's run gets a `prompt.build` note when the build differs from the one its last run started on: "Build
changed: <old> → <new> · generation N · changed: …". The note is decided in the commit that places the input (the
patched `beforeInput` hook), and the `prompt.build` document records the last build each conversation saw. A new
conversation records its first build silently, and a fork starts from its parent's.

The prompt's `identity` section names no role: "You are an assistant running in a durable agent runtime. Your selected
agent definition supplies your role and instructions." The selected definition (`Profile`) supplies the role. The
`coding-workflow` extension keeps its existing `coding_workflow` section for agents with the `branch` tool.
It also supplies `principles` and top-level `shared_checkout` advice outside ordinary chat trees.
A `chat` label on a conversation or its ownership/history ancestor keeps that conversation outside those two sections.
The generic prompt no longer supplies coding principles or Git commands for reload checks.

`project_context` reads the Ultimate user instruction file and applicable workspace instructions on each request, each
file once: the user's `AGENTS.md`, the project's from its root up, then those from the conversation's `cwd` up. A `cwd` in
the project's repository or one of its checkouts reads only its own files, so a checkout's copy of the project's
`AGENTS.md` replaces the project's; a folder in another repository (a submodule, a folder outside the project) adds its
files after the project's. A standalone profile's "Instructions changed" check hashes the same files.
This includes forks and owned children, whose persona instruction snapshots do not refresh. The shared user file
can supply reduced STE rules without a file reader. The full `asd-ste100` skill loads only on demand.

The `contextFiles` and `skills` actions answer the same files and skills for one folder, without prompting: the folder
the shown conversation works in, else the project root. The Info panel's Context files and Skills sections and the
⌘K → Run a skill picker read them, since the browser cannot read files. `skillRows` in `server.ts` maps a loaded skill
to the row the browser lists, with Pi's warnings, the base `SKILL.md` path and the overlay marker files in `overlays`,
and `ui.tsx` is the contract other browser code imports. Nothing else
reports skills or instruction files: the `system` event carries neither.

Use `test/prompt.test.ts` and `test/profile-prompt.test.ts` to check composition in disposable fixtures.
Use `test/server-reload.test.ts` to check build-note placement. These checks do not measure model behavior.

Skills come from enabled extensions and the existing configuration folders, with only summaries in the system prompt.
A skill with overlays is listed at its merged copy under the runtime home's `skills/` folder, which holds the prepended
text, the base body and the appended text; its row keeps the base `SKILL.md` path and lists the overlay markers.
A skill with `always: true` in its `SKILL.md` is the exception: the `skills` section carries its whole body in Pi's
`<skill>` block, and the on-demand list holds the other skills only, so nothing is listed for a read as well. The body
needs no file reader, so it loads for an agent without one too. The persona's Skills field narrows the body as it
narrows the list. A skill with `always: true` and `disable-model-invocation: true` loads no body, and `projectSkills()`
warns about the conflict. A body from the working directory's `.pi/skills` requires trust for the project that owns that
directory. The same skills still list and answer `/skill:` without trust.
The `self` extension supplies its maintenance guidance as the `maintain-ultimate` skill, not a `self` section.
Disabling an owner removes its skills and sections from later requests, not earlier history.
Other enabled extensions still supply their own descriptions, tool guidance, and definition lists.
A neutral base prompt does not hide an enabled coding workflow's advertised capabilities.

A top-level conversation with a selected definition also follows its instructions there: an ordinary chat (label
`chat`) or a standing agent such as @ultimate (label `agent`). Forks and children (a conversation with an owner or a
parent) keep the instructions they started with. When the definition's text differs from the conversation's, the
hook re-applies only the instructions, so a typed input picks up an updated definition file, for example
`extensions/supercoordinator/agents/ultimate.md`, as Messages deliveries already did. Model, thinking and tools stay as
chosen. The optional `ultimate.persona-application` provider can preserve its instructions during refresh.
`workspaces` uses it to keep the checkout instructions. If the
definition is gone, the hook keeps the configuration and writes a notice. The document keeps a hash of each project context file (`AGENTS.md`) and of the
clone's `AGENTS.md`, `docs/*.md`, `agents/*.md`, and enabled extensions' `agents/*.md`, and the note names the definition re-applied and the files changed
since the last run ("Instructions changed: … · Docs changed: …").

With a `prompt.build-details` provider (`BuildDetails` in `api.ts`, provided by `source-git`), a build note also names
what landed: the document keeps the clone's commit each run started on, and the first-parent
commits since then, grouped by the branch that made them (a lander merge's `from #N`, else the `Ultimate-Conversation`
trailer, a subagent under its owner), become "landed: <branch title> (#N), …". A commit made outside Ultimate is named
by its subject; a reload without commits (a hand edit in the clone) names none. Without a provider, the note names the builds only and
the document keeps the previous commit.

The transcript shows every note as one quiet divider: "↻ Reloaded · <branch> #N · <branch> #M · +K more" with links to
the branches, else "↻ Reloaded · build a → b" or "↻ Instructions changed · …", its full text on hover. `self`'s
update toast names the landing likewise ("Landed <branch>") when a `workspaces.landed` event comes within a minute
of the page switching to a new web bundle.
