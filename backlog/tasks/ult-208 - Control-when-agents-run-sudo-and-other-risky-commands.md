---
id: ULT-208
title: Control when agents run sudo and other risky commands
status: To refine
assignee: []
created_date: '2026-12-29T11:52:18Z'
updated_date: '2026-12-29T18:42:37Z'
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

Draft 1 (unapproved), #391900

### Problem

Every agent in the container can run any command as root: `Dockerfile` gives `node` `NOPASSWD: ALL`. Agents that are careless or too eager use it without being asked, for example to install a tool with sudo when the user only asked about the tool. It affects the user of this installation and every project that runs in the container.

**Why:** the user's words: "I want the capability of an agent to run sudo if I want them to install it. The thing is that I do not want them to install it if it's not something I wanted them to do." Success: a common command such as `sudo apt-get install` runs when the user asked for it, a risky one needs the user's explicit yes, an approval can be remembered, and the rules grow from settings and extensions.

### Outcome

`bash` and `process run` apply command rules with the levels allow, soft and hard. A soft command needs the `USER_APPROVED=1` marker. A hard command needs the user's yes on a permission card, which can allow once, for 1 hour in that conversation, or always as an allow or soft rule. The Settings page lists the rules and the active allowances.

### Components today and after

```mermaid
flowchart LR
  subgraph Today
    A1[Agent] --> B1[bash: coding-tools]
    A1 --> P1[process run: processes]
    C1[codemode script] --> B1
    B1 --> G1[ToolGuards registry: sync, refuse or allow]
    P1 --> G1
    S1[secrets.store guard] --> G1
    A1 --> Q1[ask_user: messages] --> U1[Card to the user]
  end
```

```mermaid
flowchart LR
  subgraph After
    A2[Agent] --> B2[bash: coding-tools]
    A2 --> P2[process run: processes]
    C2[codemode script] --> B2
    B2 --> G2[ToolGuards registry: check gets the conversation]
    P2 --> G2
    S2[secrets.store guard] --> G2
    R2[Command rules: core owner, new] -->|registers a guard| G2
    US[User settings] --> R2
    PS[Project settings] --> R2
    BI[Built-in rules] --> R2
    BR[browser extension] -->|contributes rules| R2
    AL[Allowances: once and 1 hour, per conversation] --> R2
    A2 --> T2[request_permission tool]
    T2 -->|MessagesApi.dispatch and questionAnswered| U2[Permission card]
    T2 -->|writes| AL
    T2 -->|writes a permanent rule| PS
    T2 -->|writes a permanent rule| US
    SE[Settings section] -->|reads rules and allowances, ends one| R2
  end
```

### Normal flow

```mermaid
sequenceDiagram
  participant Ag as Agent
  participant Ba as bash
  participant Ru as Command rules guard
  participant Rq as request_permission
  participant Us as User
  Ag->>Ba: sudo apt-get install -y jq
  Ba->>Ru: check the command and the conversation
  Ru-->>Ba: hard (rule sudo *), no allowance
  Ba-->>Ag: refused: call request_permission with a pattern
  Ag->>Rq: command, pattern sudo apt-get install *, reason
  Rq->>Rq: pattern covers the command, not banned
  Rq->>Us: permission card
  Us-->>Rq: allow the pattern for 1 hour, note
  Rq->>Ru: store the allowance for this conversation
  Rq-->>Ag: allowed for 1 hour, and the note
  Ag->>Ba: sudo apt-get install -y jq
  Ba->>Ru: check
  Ru-->>Ba: allowed by the allowance
  Ba-->>Ag: command output
  Note over Ag,Ru: Soft: refused once, then USER_APPROVED=1 sudo apt-get ... runs
```

Mocks (MOCK, not the built feature): the permission card, `card-mock-desktop.png` and `card-mock-phone.png`; the Settings section, `settings-mock-desktop.png` and `settings-mock-phone.png`. Kept in `/home/node/refine/ULT-208/` until the approval; attached to the task after it.

### Children

In order. Each child can land and work alone.

1. Command rules and the soft check: rules from user settings, project settings, extensions and built-in defaults, with the levels allow, soft and hard and word-prefix patterns; the strictest level of a call applies; a soft command runs with `USER_APPROVED=1`; a hard command is refused with guidance to ask the user. No default rules yet, so nothing changes until the user adds a rule.
2. Permission requests for hard commands: the `request_permission` tool checks that the proposed pattern covers the command and is not banned, posts the permission card with five answers and a note, stores "once" and 1-hour allowances for the asking conversation, and saves a permanent allow or soft rule to the project settings when the project is trusted, otherwise to the user settings. Waits on child 1.
3. The default sudo rules: an unknown `sudo` command is hard, `sudo apt-get` is soft, and the browser extension contributes `sudo playwright install-deps` as soft. Waits on child 2.
4. The Settings section: the rules by source, the banned patterns, and the active allowances with the conversation, the pattern, the minutes left and an End button. Waits on child 2.

**Why this cut:** the work spans `coding-tools`, `processes`, a new core owner of the rules, the Settings page, the settings documentation and the browser extension, and holds four separate concerns: the rules, the permission request, the default rules, and the view. Child 1 works alone with user rules. Child 2 adds the way through for hard rules. Child 3 waits on child 2, so sudo is never blocked with no way to ask. Child 4 needs the allowances of child 2.

### Non-goals

- Do not make a security boundary against a hostile agent. The container is that boundary.
- Do not change the sudoers file, the `Dockerfile` or the entrypoint.
- Do not detect a command inside a script file, `bash -c "..."` or `eval`.
- Do not add a deny level. The hard level with its card covers that need.
- Do not use a small model to make or judge a pattern.
- Do not edit rules in the Settings section. The user edits the settings files.
- Do not show allowances in the conversation's status line.

### Decisions

1. What the work protects against: careless or over-eager agents, not a hostile agent. [user]
2. Rules cover any command pattern, customizable from settings, sudo first. [user]
3. Rules come from settings and extensions. [user]
4. An unknown sudo command is hard; some patterns, such as `sudo apt-get`, are soft. [user]
5. The soft check uses a marker, named `USER_APPROVED=1` to show that the user approved. [user]
6. The hard check: the agent requests permission with a tool and proposes the pattern; no small model. Rejected: a card from inside `bash`, because the agent knows the intent and a tool needs no park inside `bash`; a small model for each card, because of the cost and the time. [user]
7. Card answers: allow once, allow the pattern for 1 hour, always allow, add as a soft rule, no; a note on each answer goes to the agent. Rejected: "allow in this conversation", because conversations last long; 15 minutes as a second duration, because it overloads the card. [user]
8. A 1-hour allowance applies only in the conversation that asked. Rejected: every conversation. [user]
9. A permanent rule goes to the project settings when the project is trusted, otherwise to the user settings. [user]
10. Active allowances show only in the Settings section. Rejected: a status-line item. [user]
11. The rule owner is core tier, because `docs/architecture/patterns.md` says a core service does not let an optional extension refuse its actions; child 1 decides between `coding-tools` and a new core extension. [mine]
12. User and project rules combine; the most specific pattern wins, then project over user over extension over built-in. [mine]
13. The permission card reuses the `ask_user` card through `MessagesApi.dispatch` and `questionAnswered`; `ask_user` does not change. [mine]

### Related tasks

- ULT-32 "Warn when bash writes the ledger with the Backlog CLI" asks for the same soft behavior. It can become a soft rule after child 1. No dependency, because either can go first.

### Documentation check

- `docs/architecture/patterns.md`: the command rules and the permission request change the guard registry rule. Only the implementation makes this true, so child 1 and child 2 list it in their Files list with a criterion.
- `docs/settings.md`: the new rules keys. Child 1 lists it with a criterion; child 2 for the save of a permanent rule.
- No document can be landed before the implementation.
<!-- SECTION:NOTES:END -->
