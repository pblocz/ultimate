# Examples of a good ready task

Contents: the rule for each line; a UI change (ULT-78); an extension point (ULT-34.4); a small change (ULT-72).

Read this file before you write the draft (Step 5). It holds three approved tasks, rewritten to the level of detail that a draft needs. Copy the level of detail, not the words or the subject. Each example ends with notes on what is in the task and what is left out.

The test for each line: would the user notice if the implementer chose otherwise? If yes, the line belongs in the task. If no, the implementer decides it.

- **In the task:** the outcome, the behavior that the user sees, the look of UI work (the mock and the values that show, such as size, color, spacing and states), the scope boundary (the Files list and the non-goals), the contract that other code or agents depend on (names, error texts, event names), and the decisions that the user made.
- **Out of the task:** line numbers, internal function and hook names, the internal data structure, the order of calls, retry and ID mechanics, CSS selectors, and lists of helpers to reuse. The implementer reads the code and decides these.
- **Rarely, one line:** a trap that the investigation found and that would cost the implementer much time, written as a fact, without the fix. Most tasks have none, and none of these examples needs one.

<example name="UI change: pin a conversation in the sidebar (ULT-78)">

### Problem

The ordinary chats are the last section of the sidebar, sorted by their latest activity. A chat that the user returns to sinks as other chats get activity, so a longer conversation about an idea gets lost.

**Why:** "if it's kind of a longer conversation when I'm discussing an idea, I might want to pin it to the top ... so I can then finish the conversation and unpin it." Success: a pinned chat holds a fixed place until the user unpins it.

### Outcome

A pinned chat shows above the In flight branches, in the shape of a branch row with a pin glyph, until the user unpins it from its row menu.

### Approach

The sidebar extension adds a group of pinned chats to the slot that the coding workflow draws below the automations section. A pinned row reuses the two lines of the In flight branch row and adds the pin glyph. The chat menu gets `Pin to top` and `Unpin`. The pin list is durable UI state of the sidebar, like its other UI state. The approved look is in `backlog/assets/ult-78/pinned-chats.png`.

### Scope

**Size:** one branch, `extensions/sidebar`.

**Non-goals:**
- Do not pin branches, subagents or side chats. They already hold a place in the tree.
- Do not reorder the other sidebar sections.
- Do not store the pins in `settings.json` or on the server.
- Do not show a chat twice in the sidebar.

**Files:** `extensions/sidebar/` (source, README and tests). No other folder.

### Decisions

1. The group sits below the automations section and above In flight, with no heading and no fold. [user]
2. A pinned row has the In flight row's two lines: the pin glyph, the state dot and the title; then the label tag, the state word and the age. [user]
3. Pin and unpin only from the row's `…` menu. [user]
4. A pinned chat leaves the ordinary list. Several pins show the newest pin first. [user]
5. With the coding workflow disabled, the pins are hidden. [user]

### Choices I made

- A pinned chat that is gone, or is no longer a chat, is skipped: the group cannot show it.

### Acceptance criteria

1. A chat pinned from its menu appears below the automations section and above In flight. Check: observe the running app.
2. A pinned row matches the approved image: the pin glyph, the state dot, the title, then the label tag, the state word and the age. Check: a screenshot next to `pinned-chats.png`.
3. The menu offers `Pin to top` on an unpinned chat and `Unpin` on a pinned one. Check: observe the running app.
4. A pinned chat is not in the ordinary list, and an unpin returns it to its sorted place. Check: `pnpm test extensions/sidebar/`.
5. Several pins show the newest pin first. Check: `pnpm test extensions/sidebar/`.
6. The pins stay after a page reload. Check: observe the running app.

</example>

Notes on this example:
- The look is fully in the task: the place, the row's two lines, the glyph, the menu labels and the approved image. The user decided each of them on a mock, and the image link puts that mock next to the Approach.
- Left out: the hook names, the shared row context, the state key, the slot order number and the line numbers. The original task had all of them. The implementer finds them in one read of the code.
- The Files list is one folder. It keeps the work in the sidebar, and it does not list each file.

<example name="Extension point: optional settings on a branch start (ULT-34.4)">

### Problem

The `branch` tool has a fixed set of parameters, so an extension cannot record its own value on a new branch. The backlog extension needs to link a branch to its task.

**Why:** "can the branch be extended with optional parameters that other modules can implement? This would allow for the backlog extension to extend branches with an optional task, that get recorded properly." Success: `branch` takes `settings: {task: 'ULT-34.4'}`, and the backlog extension records the task on the branch when it starts.

### Outcome

Extensions register branch settings with the coding workflow, and `branch` and `startBranch` record them on the new branch in its start.

### Approach

The coding workflow adds a registration point that several extensions can use. Each registration holds a key, a line of help text, a check of the value, and an optional write in the start. `branch` takes one `settings` object and refuses an unknown key before it starts. The tool's description lists the registered keys. The result and the branch card show the settings.

```mermaid
flowchart LR
  ext["registering extension"] -- "register a key" --> cw["coding-workflow"]
  agent["agent"] -- "branch with settings" --> cw
  cw -- "coding-workflow.branch-started" --> ext
  cw -- "result text with settings" --> card["branch card in messages"]
```

### Scope

**Size:** one branch, `extensions/coding-workflow` and the branch card in `extensions/messages`. The card change needs a preview.

**Non-goals:**
- Do not register any setting. ULT-34.5 owns `task`.
- Do not add a settings control to the composer or the board. ULT-34.10 owns the board.
- Do not change the result or the card of a branch without settings.

**Files:** `extensions/coding-workflow/` (source, README, tests), `extensions/messages/data.tsx` and `cards.tsx` (the card line), `docs/extensions/events.md` (the new event).

### Decisions

1. A registration point for several extensions, not a single provider. [user]
2. An unknown key fails the call with `Unknown branch setting: <key>`, and no branch starts. [user]
3. The start emits the event `coding-workflow.branch-started` with the settings. [user]
4. The result reads `Branch #12 started in a worktree; settings: task ULT-34.4; message 5 sent.`, and the card shows `task ULT-34.4` in one muted line under the mode. [user]

### Choices I made

- A second registration of the same key throws: two owners of one key cannot both record it.

### Acceptance criteria

1. A start with a registered setting records it on the branch and emits `coding-workflow.branch-started`. Check: `pnpm test:e2e extensions/coding-workflow/`.
2. An unknown key fails with `Unknown branch setting: <key>`, and no branch exists. Check: the same suite.
3. A value that the check refuses fails the call with its message, and no branch exists. Check: the same suite.
4. A start without settings is unchanged: no record and no event. Check: the same suite.
5. The tool description lists each registered key with its help text. Check: `pnpm test extensions/coding-workflow/`.
6. The card shows the settings line under the mode. Check: a preview, approved by the user with a screenshot.

</example>

Notes on this example:
- For an extension point, the contract is what other code sees, so it is in the task: the parameter name, the error text, the event name and the result text.
- The diagram came from the discussion. It stays in the task because it shows the boundary between the extensions faster than the text does. It names the parts and the messages between them, not the internal code.
- Left out: the registry's storage, the memo on a rerun, the release hooks, the type rename and the exact entry signature. The original task had 13 decisions and 15 criteria about them. The implementer designs these inside the contract.

<example name="Small change: the Bash card crashes on a lone cd (ULT-72)">

### Problem

The Bash tool card fails to render when the command is only `cd <dir>`, for example `cd /tmp`. The reader sees a boundary error in place of the command.

### Outcome

A Bash card with a lone `cd` renders the command, and `cd x && y` renders as today.

### Scope

**Size:** small change.

**Files:** `extensions/coding-tools/bash-command.tsx` and its test.

### Acceptance criteria

1. A Bash call with the command `cd /tmp` renders the command, with no error. Check: `pnpm test extensions/coding-tools/`, with a case for it.
2. `cd /repo/src && git status` renders as today. Check: the same test.

</example>

Notes on this example:
- A small change drops Approach, Decisions and Choices. The cause in the task notes is enough for the implementer.
- Two criteria: the fix and the behavior that must not change.
