Ultimate's awareness of its own code: the replay-safe `restart` tool requests a type-checked core swap from the supervisor (`pnpm start`). Failed preparation returns diagnostics while the old core continues. The tool saves the next generation before activation; replay reports the running generation or activation rollback.

Maintenance guidance is the `maintain-ultimate` skill, not an unconditional system-prompt section.
The prompt lists its name, description, and path; the agent reads the procedure when the task needs it.
Read `maintain-ultimate` to diagnose, update, or restart Ultimate. Read `write-extension` for extension changes
and `verify-ui` for UI checks. These skills belong to `self`. Disabling `self` removes all three skills from later discovery.
It does not erase text already present in conversation history.

Call after authorized changes to `server/` or `shared/`, and after a landing that changed packages (`patches/` or `pnpm-lock.yaml`). Never call for `web/`, `extensions/`, or `agents/`: those reload without a core swap.

An isolated conversation must first land into the running Ultimate clone. Restart requires that clone to be clean and its HEAD to equal the workspace's saved landed commit; otherwise it asks you to land first. A shared conversation, including one in a project subdirectory, uses ordinary restart behavior.

Restart affects all conversations. Landing never restarts automatically. A restart first waits for the `onBeforeLoad` callbacks and is refused when one fails. `POST /api/restart` requests the same swap; reconnect to `/api/events` to observe readiness.

`web.tsx` renders restart results, build information, and transcript reload markers. While `server/` or `shared/`
changed since this core booted, the status line shows `core changed · restart` just left of `live · gen N`; clicking
it restarts the host, and a failed restart turns it into `restart failed` with the reason in a popover. While
effective environment values differ from boot (`system.process.envChanged`) and core is not stale, the same item
shows `env vars changed · restart` with the environment tooltip; on a phone the label prefix is hidden and `restart`
remains. When `server/` or `shared/` also changed (`system.code.coreStale`), the `core changed · restart` label and
core tooltip take precedence. The item uses the same restart action; a restart or returning the effective values to
boot clears it, and a failed restart keeps the error popover.
After the page switched to a new web bundle (`extensions/web/bundle.ts`), a quiet toast above the bottom right of the status line
names the sources that changed for 4 s, or the landing that brought them when one was recorded within a minute.
