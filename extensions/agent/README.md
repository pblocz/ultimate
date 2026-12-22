The built-in Agent surface: the conversation in a centred column, with the sidebar and the right panel beside it. It
is the home surface, shown by default and whenever another surface cannot be.

It is composed only of the primitives from `@/sdk` (`Header`, `Sidebar`, `Conversation`, `Panels`, `StatusLine`), so
it doubles as the smallest example of a surface. To change it for yourself or one project, copy this folder to
`~/.ultimate/extensions/agent/` or `<project>/.ultimate/extensions/agent/`; the copy wins by name. If the Agent surface
fails to load, the host still shows a bare header, conversation, and status line, so you can always ask for a fix.

It also brings the conversation's commands: stop the run (`agent.stop`, Escape, also from the composer but not other
inputs) on every surface.
Compact the context (`agent.compact`), focus the composer (`agent.composer`), and show the main conversation
(`agent.main`) are available on every surface.

Clear conversation (`agent.clear`) shows for an open ordinary chat (`chat` label) and for an open current standing
agent: a conversation that the `Standing` document points to. A standing agent's old conversation keeps its `agent`
label after a clear, so the label alone does not show the command. Until the `Standing` document streams, the command
shows for an `agent` conversation and the server decides.

Where Clear conversation applies, the composer's mode switch offers the New pill after Normal and before Thread and
Branch. It is absent on a branch, a thread, conversation 1 and an old conversation of a standing agent. A click on New
only selects it. Send uploads attached images first; with text or attached images in the draft, it then clears the
conversation, submits the text and uploaded image references as the fresh conversation's first message, and opens it.
An image-only New draft submits empty text with its images; without images the submit call stays unchanged. The fresh
conversation's model image limits refuse over-limit images with the model's message, as in Normal. With an empty draft,
Send stays enabled as `Start a new conversation`, clears the conversation, and opens the empty fresh conversation in
Normal without sending input. On a standing agent, the `@name` address moves to the fresh conversation; on an ordinary
chat, the fresh chat keeps the persona, model and thinking. The old conversation keeps its history in the sidebar.

While New is chosen, a pin checkbox sits to the left of the mode pills, off by default; its tooltip names `Alt+P`, and
`Alt+P` toggles it only in that composer's editor. With the toggle on, the hint reads `starts a pinned conversation`, the
placeholder names an empty pinned conversation, and the empty-send button shows the pin icon and `Start a pinned
conversation`. Send creates an ordinary chat with `api.createConversation` (no persona; the chosen family as `preset`,
or the shown conversation's recorded family or model, with the thinking level the controls show), adds it as the newest
pin through the sidebar's `usePins`, submits the draft text and images to it, and opens it unless the user moved away.
It never calls Clear conversation, so a standing agent keeps its `@name` address and an ordinary chat stays unchanged.
An empty Send creates and opens an empty pinned chat and submits nothing. The toggle goes back to off after a
successful Send and when the user leaves New. A failed create keeps the toggle and the draft and writes no pin; a failed
submit after the create keeps the toggle and the draft, and the created chat stays pinned. While the toggle is on, the
extension provides the models target (`ModelTargetPoint`): the family and thinking controls start at the shown
conversation's family or model and thinking level, and change only the new pinned chat's settings, never configuring the
shown conversation.
