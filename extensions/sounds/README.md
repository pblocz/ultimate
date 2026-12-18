Plays a short, soft sound when @ultimate needs you, answers or lands work.

Short, soft notification sounds when @ultimate talks to you: a question (needs input), a
finished answer, or a failed run, and when work lands.
"sounds" in the status bar opens a switch for all of them, a volume slider, and a checkbox and a play button for each
notification; the choices live in `ext.sounds.muted`, `ext.sounds.volume` and `ext.sounds.off`. The extension ships off
by default and has no server facet.

## Notifications

Question, answer, and failure sounds follow the default conversation. Landing sounds still cover every branch.

Only the primary standing agent sounds, read from the root's documents:

- **Needs input:** any `ask_user` question (`messages`), from any conversation.
- **Finished:** its `report_user` update, or its answer to your typed input.
- **Failed:** its run ended in an error (`ultimate.conversation-overview`); a stop or a reset does not.
- **Landed:** a submission landed on the project's target branch (the `workspaces.landed` event), from any branch.

Nothing else notifies: branches, workers, the lander, other standing agents, messages to you from anyone else, and
@ultimate's answers to other agents' messages (`internalInput`). A landing that arrives while the tab is hidden, its
stream is down, or within three seconds of it showing again or reconnecting is taken as heard.

Each event sounds once. Whatever the documents show when a tab opens has been heard already, and of several open tabs
the first that may play claims the event under a Web Lock in local storage. Browsers let a page play only after
someone clicked or typed in it, so a tab that never had input leaves the event to another. `cues.ts` decides what
sounds.

## Engine

Everything is synthesized with Tone.js in `engine.ts`, loaded on first sound (Tone opens an AudioContext when it
loads): a kalimba for the notifications and landings, in a short room so nothing lingers, with a limiter. The
notifications share one motif in G: Needs input rises a fourth (D–G), Finished falls home from the fifth (D–B–G),
Landed is Finished with the octave under its last note and a faint sparkle above, Failed falls to B♭; each lasts at
most about 0.6 s. Other extensions' `playNotes` play soft FM bells; `ui.tsx` exports `playNotes` for other extensions.
A page plays only after a click or key press.
