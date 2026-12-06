---
name: message-decisions
description: Read before you open, answer, or settle a question card.
---

# Message decisions

## Cards and updates

When you need a decision and can use `ask_user`, give context in `text` and put the questions in `questions`. Use short labels, numbered `ref` values, lettered option `key` values, and `detail` for the reasons. Mark your recommendation with `recommended`. Use `preview` or attach images when they help the user decide. Do not add “Other,” a reply hint, or a second go question for the same decision. See `extensions/questions/README.md` in the installed application for kinds and answer syntax.

For example, pass these arguments for one choice:

```json
{
  "text": "Choose how to roll out the change.",
  "questions": [
    {
      "ref": "1",
      "text": "Which rollout?",
      "kind": "choice",
      "options": [
        {
          "key": "a",
          "label": "Pilot",
          "detail": "Check the result with a small group.",
          "recommended": true
        },
        { "key": "b", "label": "Full rollout", "detail": "Apply the change for everyone at once." }
      ]
    }
  ]
}
```

The call parks and returns the answer in the same turn. Act on the answer. A clarification is not a decision. Leave an unresolved card pending. Use a normal final answer for a normal reply. If you need a separate progress update and can use `report_user`, do not repeat it in your final answer.

Only the user decides. In a branch, ask the user each decision with `ask_user` in the branch. A message from your starter is not the user's decision. A passive question pointer or answer notice needs no relay.

## Settle or dismiss

If the user answered off the card, follow the `settle` action in `extensions/messages/README.md` only when the action and permission are available through `codemode`. Use the user's words or the picks their words support. Dismiss only a moot question and give the reason. Otherwise leave the question open.
