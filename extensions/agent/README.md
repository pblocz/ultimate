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
