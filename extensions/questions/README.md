# Questions

Answer cards for questions to the user. Two tools ask: `ask_user { text, questions }` and `request_permission` for a
hard command, whose permission card uses the same questions. The tool declares them; messages validates them at the
tool boundary (`extensions/messages/questions.ts`) and stores them on the message, and the card renders exactly what
was declared. No model reads the text, and nothing is extracted. Final answers never ask: the agents' instructions put
every decision in such a message.

The `ask_user` call waits for the answer and returns it as its result in the same turn, unless it asks with `wait: false`
(see [Messages](../messages/README.md)).
A card whose call is gone, stopped, timed out or never waited still takes its answer, as an input.

```ts
type Question = {
  text: string // Markdown
  kind: 'choice' | 'multi' | 'confirm' | 'text' | 'scale'
  ref?: string // the message's own number, "2"
  options?: {
    label: string // Markdown
    key?: string
    detail?: string // Markdown
    recommended?: boolean
    preview?: string // Markdown
  }[]
  scale?: { min: number; max: number; low?: string; high?: string }
  placeholder?: string
}
```

Four fields are Markdown: the question's `text` and an option's `label`, `detail` and `preview`. They render as
Markdown on the card: paragraphs, lists, bold, code spans and links in a question's text; strong text and code spans in
a label or a detail, which sit in a button and hold no blocks; a link in them shows as its text. Every other field is
plain text. The folded line, the `preview` header, the Inbox row, the push body, the notice and Voice read a text in
one line, without its marks.

The tool refuses, naming the question: no questions, a choice or multi with fewer than two options or repeated labels
or keys, an option that is "Something else"/"Other" (the card adds it), a scale without an ascending range of at most
10 steps, and repeated question texts or refs. Fields that do not apply to a kind are dropped, text is trimmed.
`questions` goes with `ask_user` and with the permission card of `request_permission`.

## Who can ask

Every conversation except a subagent can ask. Messages owns this rule (see [Messages](../messages/README.md)).

A question stays open until the user answers it (its card, or a Reply to that message) or dismisses it, or @ultimate
settles it for them from what they said in its chat (messages' `settle`; the card then reads "@ultimate answered for
you"). Typed input,
answers to other messages and agent messages leave it open. While it is open, messages starts each of the asker's runs
with a line listing it by its questions (see [Messages](../messages/README.md)).

## Card

Under the outgoing `ask_user` card in the asker's transcript, through messages’ `MessageAnswers` point. A question's
text draws as Markdown above its options, with its number mark beside it. One question is
open at a time; the others fold to a line with their answer (`1b drop them`) or “not answered”, and a dot per question
shows progress. Kinds: `choice` (one option), `multi` (any), `confirm` (Yes/No), `scale` (numbered steps with end
labels) and `text` (a field); options offer “Something else…” with an inline field, and an option's Markdown `preview`
shows beside the options for the hovered or chosen one. Recommended options (@ultimate's picks, also on a branch's card) carry a “my pick” chip. Under the questions,
a note field is always there: whatever it holds goes after the answer lines, or on its own (“Send note”), and never
changes a pick. **Accept picks** chooses every pick still open; Send sends what is answered (“Send 2 of 5”). Sending
opens a 3 s window with Undo before the answer goes out, then the card settles into the summary of what was sent, the
note on its own line. Dismiss closes the message without an answer. A message without questions gets a one-line answer
field (sent as a Reply to that message) and Dismiss. On desktop, 1–9 or an option's letter (`y`/`n` for Yes/No, `o`
for Something else) chooses, ↑/↓ moves between questions, Enter takes the open question's pick or goes to the next,
and sends from the last one; ⇧Enter accepts every pick and sends; `/` focuses the note field, where Enter sends and
⇧Enter breaks a line; Esc clears an answer, leaves the note field or, while sending, undoes. Only the shown
conversation's newest open card takes these keys; they leave alone input/textarea editing and keys pressed in another
card, on another control or in the panel, whose cards take no global keys.

Once the user answers or dismisses, messages draws the answered card through its `MessageAnswered` point, in place of
the reply text: the heading reads `You answered` (or `@ultimate answered for you`, `You dismissed it`) with when, and
the questions stay with the chosen option under each and the reply's words. A question folds to one line with its
answer, or opens on a click; a one-question card opens on its answer, and a dismissed card stays folded. The card
reads the message and its reply, so it draws the same after a reload and after a call that was stopped.

**The answered card always draws.** The reply never removes the card. A question the reply leaves out reads `skipped`
once the card was sent, and `not answered` on a card that was dismissed. A reply that names no question at all, such
as a note sent on its own or text typed in the transcript, keeps every question `skipped` and shows its words on the
`note` row. A message that asked no question has no card here; messages draws its plain reply below it (see
[Messages](../messages/README.md)).

## Where open questions wait

The Inbox (`extensions/inbox`) lists every message that waits on the user beside the server notices, the failed runs and any
row another extension provides, oldest first, and shows this card under the selected question, so it is answered or
dismissed there. ⌘K “Show open questions" opens the Inbox on its questions view, which lists only these rows; meanwhile the
Inbox row under @ultimate's carries the count of everything that waits, and the row of the conversation that asked says
`waits on you`.

## Actions

Both are user-only.

- `answer { messageId, answers: [{ question, answer }], note? }`, a multi answer as its list of labels, validates against the message's questions, refusing
  unknown or duplicate answers, and posts a normal user reply to the sender with `re: messageId`, one line per
  answer in the message's own numbering: `1a. option` for an option, `2a,c. a, c` for several, `3: text` for typed text or a rating (`Topic: answer` when the message numbered
  nothing), then `Note: …`; with no answers the note alone is the reply. Returns `{ id }`. `answer { messageId, text }`
  posts `text` instead, for a message with or without questions. Messages admission atomically verifies that the
  original remains open, so concurrent answers produce exactly one reply; normal Messages delivery wakes the sender.
- `dismiss { messageId }` marks the message `dismissed` and posts a one-way user note to the sender with `re`, in one
  commit, returning `{ id }`. The note reaches the sender as a note: it reads it with its next input, and no run
  starts. A message that is no longer open is refused.

Messages asked before questions were declared (their cards came from a `questions.board` document, now gone) keep
the plain answer field. Retired transcript question and answer entries are hidden rather than exposing their raw JSON.
