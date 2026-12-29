---
id: ULT-208
title: Control when agents run sudo and other risky commands
status: To refine
assignee: []
created_date: '2026-12-29T11:52:18Z'
updated_date: '2026-12-29T18:34:45Z'
labels:
  - security
  - tools
milestone: m-9
dependencies: []
type: epic
ordinal: 257000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (voice transcript, conversation #391900):

"So this container has sudo permissions, which is fine, I want it, but I would like to have a bit more control on when sudo is running."

"So the goal here is more to protect against curlers or over-eager agents. So it's not the first time that I ask an agent about a tool and it tries to install it with sudo, for example. So those are the kind of things I would like to protect against. Not so much a malicious agent trying to change thing because in the end that's why the we have the container to keep any um anything from spreading out."

"I want the capability of an agent to run sudo if I want them to install it. The thing is that I do not want them to install it if it's not something I wanted them to do."

"I think I want probably the both the options of the marker and then the hard control. So for example, sudo with a like system package install is much better than sudo un install from a cool external command, right? So the first one could be a soft check and the second one would probably I would want to be a hard check. um and in general I would like this to be some kind of extensible system so uh we can add controls later or more patterns or change it depending on maybe the extensions or something like that."

The user's answers on the design card (message 3858):
1. "Everything must go through the ledger. I think we create a new EPIC for this and then create the necessary task there."
2. Any command pattern, sudo first: "So option A, any command pattern, but to be clear, this should be customized. So this is what you would add now, but as I see commands, I'm at once to add more patterns there. So it should be some kind of settings or something similar."
3. Rules come from settings and from extensions.
4. A sudo command that no rule names: "It should be hard, but as I mentioned, there should be a way to make some patterns soft, like pseudo APT gets, for example."

Terms from the conversation:
- Soft check: the first call is refused with guidance. The agent runs it again with a marker, such as `SUDO_APPROVED=1 sudo ...`, only when the user asked for the command in the conversation or said yes on a card.
- Hard check: the call stops and the user gets a yes/no card. The command runs only after the yes. The agent cannot skip it.

Facts checked in conversation #391900:
- `Dockerfile` line 10 gives `node` `NOPASSWD: ALL`. The startup scripts in `/shared/startup` use sudo, and they do not run through the agent tools.
- The guard registry (`ToolGuards` in `extensions/coding-tools/api.ts`, from ULT-206) runs before `bash`, `process run` and `read`, also for codemode nested calls. A check is synchronous and returns a refusal message or nothing, so it cannot wait for the user. A hard check needs a source change.
- A codemode script cannot wait on a card, so a hard command there must be refused with guidance.
- Prior art: Hermes Agent asks before dangerous commands, `sudo` included, and asks for a sudo password out of band (https://hermesagents.net/blog/hermes-security-model-deep-dive/, https://github.com/NousResearch/hermes-agent/blob/main/cli-config.yaml.example).
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #391900. Workflow exception, the user's decision: the refinement runs in #391900, where the research was done, not in a separate branch ("We should do it here, that is where you have all the research and all the context."). The refinement branch #392210 was concluded by the user without results. The user asked the refinement to propose the split into child tasks (card 3860, answer 1b).

Findings from the first reading:
- `bash` (`extensions/coding-tools/server.ts`) and `process run` (`extensions/processes/server.ts`) call `guards.refuseBash` before they run. The result is a refusal message or nothing.
- `ask_user` (`extensions/messages/ask-user.ts`) parks the tool call on the `QuestionAnswered` signal and resumes from its checkpoint. A call from a codemode script cannot park (call id with a slash). A hard check can reuse this park.
- `coding-tools` and `messages` are core tier; `processes` and `codemode` are not. `docs/architecture/patterns.md` rule "The core keeps its decisions": a core service does not ask an optional extension to allow or refuse an action. The owner of the rules must respect it.
- Related task: ULT-32 "Warn when bash writes the ledger with the Backlog CLI" asks to refuse the first call with a warning and let the agent continue. That is the soft level of this epic.

Refinement in progress, #391900. The user corrected the order: refine the epic itself (outcome, scope, behavior) before any split (card 3865: "We have not refined the epic... so let's refine the epic."). The split question of card 3865 is withdrawn until the scope is settled.

Normal path proposed on card 3867: rules with a command pattern, a level (allow, soft, hard) and a message; sources are built-in defaults, extensions, user settings and project settings; the most specific pattern wins, then project over user over extension over built-in; defaults: any `sudo` hard, `sudo apt-get` soft; a call takes its strictest level; soft runs with the marker; hard asks a yes/no card and waits, refused in codemode; non-goals: no security boundary, no sudoers change, no detection inside scripts, `bash -c` or `eval`.

User decision (card 3867), added scope: remembered approvals. The user's words: "if you use cloud code or similar, they have this allow in this conversation or allow always or something similar. So we probably want to maybe do something like that to be able to make it easier on the next iterations." The hard card gets more answers than yes/no: allow once, allow in this conversation, allow always.

Refinement in progress, #391900. User decisions (card 3869), replacing the card answers proposed in #391900 before card 3869:
- No "allow in this conversation". The user's words: "the allowing this conversation, because conversations are so long term, is probably the wrong one. I think we should use some kind of list so we allow it for a set amount of time." A remembered answer is time-limited instead.
- "Allow always" adds a rule, so it needs more control. The user's words: "on the allow Always for remember I think we should have more controls since this is about adding like patterns. Maybe we just need to have like another small model generate the pattern and then some kind of secondary approval for that."
Open: what the time-limited answer covers; question 1 of card 3869 (exact command or proposed pattern) is replaced by this.

Refinement in progress, #391900. Research on how other agents make the pattern of a remembered approval (asked by the user on card 3873):
- Claude Code: the Bash prompt offers "Yes, and don't ask again for: npm test *" and saves the rule to `.claude/settings.local.json`; a compound command saves one rule per subcommand (https://code.claude.com/docs/en/permissions). A 2025 look at its requests shows a small-model prompt "Bash command prefix detection" with examples (`git commit -m "foo"` => `git commit`, `npm test` => none, `$(...)` => command_injection_detected) (https://medium.com/@outsightai/peeking-under-the-hood-of-claude-code-70f5a94a9a62). Current docs do not say how the prefix is made.
- Codex CLI: two answers, the exact command for the session, and "commands that start with <prefix>" saved as a `prefix_rule`. The prefix answer shows only when the agent's own call proposed a prefix or a heuristic matched, and the prefix must pass a banned-prefix list and cover the command (https://github.com/openai/codex/issues/38328).
- OpenCode: once, always, reject; "always" saves the tool's proposed patterns, shell proposes command prefixes (https://opencode.ai/docs/permissions/). Users ask to edit the pattern before saving (issue 24795).
- Hermes Agent: once, session, always, deny; the pattern is the key of the dangerous-command rule that matched; "always" writes `command_allowlist`; a "smart" mode lets an auxiliary model approve low-risk commands (https://aiprofitboardroom.com/blog/hermes-agent-permissions/).

Refinement in progress, #391900. Correction: on card 3875 the option "simple prefix with a banned list" was called close to Codex. That was wrong: Codex mainly takes the prefix that the agent proposes; a fixed rule is only its fallback.

User decision (card 3875), replacing the hard card that posts from inside `bash` and the small model for a permanent rule. The user's words: "we have a special tool or action to basically request a uh a permission ... similar to the marker that we said that we are going to use with the soft stop, we can have maybe on the hardest stop a similar pattern, but we ask the agent to use a special action or tool to request it so they can propose the the pattern to use and then I can decide based on that pattern. That way we don't need a separate small model for it."
So: a hard command is refused with guidance; the agent calls a permission-request tool with the command and its proposed pattern; the user decides on a card; no small model.

Refinement in progress, #391900. User decisions (card 3877 and the follow-up message), replacing the card answers of card 3877:
- One duration only: "Rather than having those two options, allow 15 minutes, allow one hour, I would just do allow one hours. Like there is no need to overload it."
- A permanent answer can add an allow rule or a soft rule: "we can have a hard rule so we have also a soft rule so we probably need to have both so basically is this an allow always or an allow soft rule".
- The note on the card is important, on every answer, and goes back to the agent: "let's say that the pattern is too broad and I want to request a more specific pattern or a change to the pattern, I want to be able to do that in the notes." Also to redirect the agent: "it's pretty common that Cloud Code blocks recursive remove and it tends to use it when generating test folders as part of the command, so I can just leave it out and say do not use recursive remove for this test."
Resulting card answers: allow once (exact command), allow the pattern for 1 hour, always allow the pattern (allow rule), add the pattern as a soft rule, no; each with an optional note to the agent. Reuse: the `ask_user` card already has a note field.

Refinement in progress, #391900. User decision (card 3879): a 1-hour allowance applies only in the conversation that asked. Consequence: the guard check must know the conversation of the call; today `GuardCall` has no conversation.

Refinement in progress, #391900. User decision (card 3881) on where a permanent rule is saved: "both, depending on if the project is trusted or not. I think basically Clot and probably Codex save it to the project settings." My reading, to confirm in the scope playback: in a trusted project the card saves to `<project>/.ultimate/settings.json`; otherwise to `~/.ultimate/settings.json`, because an untrusted project's settings do not apply.

Refinement in progress, #391900. Scope playback on card 3883. User decisions:
- The marker is `USER_APPROVED=1`, not `ULTIMATE_APPROVED=1`: "Make this something like user approved rather than ultimate approve To make clear that it was approved by me."
- The Settings section with the rules is wanted: "you mentioned on the settings panel, I was going to say to add that."
- Open: how the Settings section shows the 1-hour allowances, which are per conversation ("So how would that work? We just show Which conversations have the least active?").
My reading of card 3881 (trusted project saves to project settings, otherwise user settings) got no correction on card 3883.

Refinement in progress, #391900. User decision (card 3885): the active 1-hour allowances show only in the Settings section, next to the rules. One row for each allowance: conversation number and title with a link, pattern, minutes left, End button. Rejected: a status-line item in the conversation, and the status line only. The scope is settled with this answer; next is the split.
<!-- SECTION:NOTES:END -->
