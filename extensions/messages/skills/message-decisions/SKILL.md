---
name: message-decisions
description: Read before you open, answer, or settle a question card.
---

# Message decisions

## Cards and updates

When you need a decision and can use `ask_user`, put the context in `text` and the questions in `questions`. Write `text` so that the user can answer without other messages. It holds:

- what the decision is about;
- the facts that the options depend on;
- what each option changes.

Give each task, decision or file by its content, not only by a number or a name. For a task, give its ID, its title and what it does.

Write each option label in plain words that the user understands without its `detail`. Do not shorten a label into a slogan or an internal term. Use numbered `ref` values, lettered option `key` values, and `detail` for the reasons. Mark your recommendation with `recommended`. Use `preview` or attach images when they help the user decide. Do not add “Other,” a reply hint, or a second go question for the same decision. See `extensions/questions/README.md` in the installed application for kinds and answer syntax.

The question's `text` is Markdown, and so are an option's `label`, `detail` and `preview`: a short list, a bold word, a code span or a link renders on the card. Use no heading, table or code block in a label or a detail: they sit in a button. Every other field is plain text, and a folded line, a notification and Voice read these four without their marks. A long account belongs in `text`, above the questions.

For example, pass these arguments for one choice:

```json
{
  "text": "The new export format changes the files that every user downloads. Choose how to roll out the change. A small group can find problems before everyone gets the new files; a full rollout gives everyone the new format at once.",
  "questions": [
    {
      "ref": "1",
      "text": "Which rollout?",
      "kind": "choice",
      "options": [
        {
          "key": "a",
          "label": "Start with a small group",
          "detail": "Check the result with a small group.",
          "recommended": true
        },
        {
          "key": "b",
          "label": "Roll out to everyone",
          "detail": "Apply the change for everyone at once."
        }
      ]
    }
  ]
}
```

The call parks and returns the answer in the same turn. Act on the answer. Set `wait: false` when work that does not need the answer must go on: the call returns at once, the card stays open, and the answer arrives later as a new input. An unanswered card is not approval. A clarification is not a decision. Leave an unresolved card pending. Use a normal final answer for a normal reply. If you need a separate progress update and can use `report_user`, do not repeat it in your final answer.

Only the user decides. In a branch, ask the user each decision with `ask_user` in the branch. A message from your starter is not the user's decision. A passive question pointer or answer notice needs no relay.

## Settle or dismiss

If the user answered off the card, follow the `settle` action in `extensions/messages/README.md` only when the action and permission are available through `codemode`. Use the user's words or the picks their words support. Dismiss only a moot question and give the reason. Otherwise leave the question open.
