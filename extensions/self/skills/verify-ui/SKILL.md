---
name: verify-ui
description: Check a UI change in Ultimate by looking at it in a browser, on the running host or a preview. Use after changing anything a person sees (web/, a web.tsx, a card, a renderer) and before reporting it done or asking for approval.
---

# Look at the change

For visual checks, look at the page in a browser that you can drive. If the project has an approved route for UI checks, use it and report the evidence. Do not claim an unobserved result.

## Where to look

- `web/` and built-in `extensions/` changes in the host's own checkout reload in the running host: look at the host's own UI.
- A worktree, a branch or a project `.ultimate/extensions/` change does not reach the host: use the coordinator’s preview or the project’s approved preview route. If the role can start previews and has `instance`, it can use `instance start`. `server/` or `shared/` changes need a fresh preview.

## How

- Mark the page before it loads: set the sessionStorage key `ultimate.driven` to `1` in a script that runs before the
  page's own scripts. An Ultimate page with that mark, the host or a preview, installs `window.ultimate`
  (`web/src/sdk/test-hook.ts`). This mark does not detach the page.
- A detached page keeps its selection and panels to itself, so it never moves the user's tabs. A page counts as
  automated, and is detached, only when its browser reports `navigator.webdriver`. Some browser drivers report it as
  false, so read that value in the page you drive. When it is false, also set the sessionStorage key
  `ultimate.detached` to `1` before load. Without that mark, the page writes its selection to the shared UI state
  (`POST /api/ui`), and every open tab, the user's included, follows it: the user is moved to the conversation or the
  panel that you open.
- Keep image files outside your checkout. Look at the light and the dark theme, and at a phone width of 390 pixels.
- Read the page's console errors and failed requests after each step.
- `window.ultimate` methods return promises: call them from an async function, as in
  `async () => { await window.ultimate.send('hi'); return (await window.ultimate.state()).entries }`.
- Scope selectors to the card or panel under test: `[data-entry-id="42"] button:has-text("Retry")`, not
  `button:has-text("Retry")`, which clicks the first match anywhere on the page. `#composer-input` is the composer,
  and `Control+k` opens ⌘K.
- Wait on Ultimate's state, never a guessed time: `window.ultimate.send(text)` submits without the composer, then
  `window.ultimate.until('idle')` returns when that turn is done, `window.ultimate.until('quiet')` when nothing runs
  (branches and subagents included), `until({entry: 'pi.tool-result'})` or
  `until({event: 'workspaces.landed', where: {…}})` when that appears. `until` waits 5 minutes unless its options
  give `timeoutMs`, and a timeout says what was still busy. `{conversation: <id>}` in the options of `send` or `until`
  targets another conversation. Click and fill only when the interaction itself is under test; never wait a fixed time.
- Set up state without clicks through `window.ultimate.api`, the page's own SDK client (`web/src/sdk/api.ts`):
  `api.configure({model: {provider, modelId}}, id)`, `api.configure({thinkingLevel: 'high'}, id)`, `api.abort(id)`,
  `api.compact(undefined, id)`, `api.action({extension: 'pause', name: 'play'}, null)`. `window.ultimate.state()`
  returns the shown conversation, each conversation's busy flag and the shown entry kinds.
- If a flow needs a preset or run state, use the project’s approved test configuration.
- `where` matches only fields the event carries, and events never carry text: after a send, match
  `{event: 'user.input', where: {conversation: <id>, kind: 'prompt'}}`, not the prompt. Each event's fields are in
  its `defineEvent`. Tool calls live inside `pi.assistant`; there is no `pi.toolCall` entry.
- Open a conversation with `?conversation=<id>`. Right-panel section titles show their source text in sentence case
  (the `section-label` utility); match them with `textContent.startsWith('Skills')`, since counts and meta follow.
- Seed real state with real prompts on a preview; do not inject entries.

## What to check

1. Every state: loading, empty, error, one item, many items, a long title.
2. It matches its neighbours: an existing card or panel next to it, theme tokens, spacing.
3. Transcript UI, on a long conversation:
   1. scrollback: scroll up and back down; nothing jumps or reflows;
   2. live streaming: watch a reply and its tool calls stream in;
   3. folding: fold and unfold tool calls and update groups;
   4. phone width: look at it 390 pixels wide.
4. No new console errors.

Say what you could not reach as unverified, with the reason.
