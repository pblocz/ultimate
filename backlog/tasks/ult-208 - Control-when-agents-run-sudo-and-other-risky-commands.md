---
id: ULT-208
title: Control when agents run sudo and other risky commands
status: Done
assignee: []
created_date: '2026-12-29T11:52:18Z'
updated_date: '2026-12-30T17:04:43Z'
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
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

Every agent in the container can run any command as root: `Dockerfile` gives `node` `NOPASSWD: ALL`. Agents that are careless or too eager use it without being asked, for example to install a tool with sudo when the user only asked about the tool.

**Why:** the user's words: "I want the capability of an agent to run sudo if I want them to install it. The thing is that I do not want them to install it if it's not something I wanted them to do." Success: a common command such as `sudo apt-get install` runs when the user asked for it, a risky one needs the user's explicit yes, an approval can be remembered, and the rules grow from settings and extensions.

### Outcome

`bash` and `process run` apply CLI permission rules with the levels allow, soft and hard. A soft command needs the `USER_APPROVED=1` marker. A hard command needs the user's yes on a permission card, which can allow once, for 1 hour in that conversation, or always as an allow or soft rule. The Settings page lists the rules and the active allowances.

### Components today

Each box with a title is one extension; the title gives its tier. Each arrow is a dependency, labeled with the contract and the pattern of `docs/architecture/patterns.md`.

```mermaid
flowchart TB
  classDef core fill:#1e293b,stroke:#60a5fa
  classDef opt fill:#1f2937,stroke:#a3a3a3,stroke-dasharray:4 3
  subgraph CT["coding-tools (core)"]
    bash[bash tool]
    TG[ToolGuards: guard registry]
    bash -->|refuseBash| TG
  end
  subgraph SE["secrets (core)"]
    sg[check secrets.store]
  end
  subgraph PR["processes (optional)"]
    prun[process run]
  end
  subgraph CM["codemode (optional)"]
    nested[nested tool calls]
  end
  subgraph MS["messages (core)"]
    ask[ask_user tool: park and resume inside]
    MA[MessagesApi: dispatch, questionAnswered]
  end
  subgraph ST["settings (core)"]
    sec[settings.section web point]
  end
  sg -->|register a check, Service| TG
  prun -->|need ToolGuards, Service| TG
  nested -->|runs bash, the checks apply| bash
  class CT,SE,MS,ST core
  class PR,CM opt
```

### Components after

```mermaid
flowchart TB
  classDef core fill:#1e293b,stroke:#60a5fa
  classDef opt fill:#1f2937,stroke:#a3a3a3,stroke-dasharray:4 3
  classDef new fill:#14532d,stroke:#4ade80
  subgraph CP["cli-permissions (core, NEW)"]
    chk["check: allow / soft marker / hard allowance"]
    reg["cli-permissions.rules: kind registry (soft, hard only)"]
    doc[allowances document, project level]
    rp[request_permission tool]
    view[Settings section]
  end
  subgraph CT["coding-tools (core)"]
    bash[bash tool]
    TG["ToolGuards: guard registry<br/>CHANGED: the check gets the conversation and the call id"]
    bash -->|refuseBash| TG
  end
  subgraph SE["secrets (core)"]
    sg[check secrets.store]
  end
  subgraph PR["processes (optional)"]
    prun[process run]
  end
  subgraph CM["codemode (optional)"]
    nested[nested tool calls]
  end
  subgraph MS["messages (core)"]
    MA[MessagesApi: dispatch, questionAnswered]
    PK["NEW: shared park helper (wait, deadline, resume)"]
    ask[ask_user tool]
    ask -->|uses| PK
  end
  subgraph ST["settings (core), unchanged"]
    sec[settings.section web point]
  end
  subgraph EXT["any optional extension"]
    erule[its own soft or hard rules]
  end
  subgraph CORE2["conversations, documents (core), unchanged"]
    cv[conversation title and link]
    dc[document storage]
  end
  subgraph LIB["lib/settings.ts"]
    rd[settings read, updateSettings]
  end
  chk -->|register a check, Service| TG
  sg -->|register a check, Service| TG
  prun -->|need ToolGuards, passes conversation and call id| TG
  nested -->|runs bash, the checks apply| bash
  rp -->|dispatch the card, Service| MA
  rp -->|wait and resume, Service| PK
  view -->|fills, Web point| sec
  view -->|reads| cv
  erule -->|register in onOpen, Kind registry| reg
  chk -->|reads both layers, merges by rule| rd
  rp -->|saves a permanent rule| rd
  doc -->|stored as| dc
  class CT,SE,MS,ST,CORE2 core
  class PR,CM,EXT opt
  class CP new
```

- Dependencies point toward the core: `cli-permissions` is core and depends only on core parts. All dependencies on `messages` go one way: `dispatch`, `questionAnswered` and the new park helper.
- The core keeps its decisions: only core checks refuse `bash`. An optional extension adds only soft or hard rules; it cannot loosen a rule.
- No extension imports another one's code: each arrow is an `api.ts` token or a web point.
- The levels live in the one check that `cli-permissions` registers in `ToolGuards`. allow: no refusal. soft: no refusal with `USER_APPROVED=1` directly before that command, otherwise a refusal with guidance. hard: no refusal when an active allowance covers the command, otherwise a refusal that names `request_permission`. `ToolGuards` keeps its contract (a refusal or nothing) and gets the conversation and the call id. Not a `beforeTool` hook, because codemode nested calls skip tool hooks. The check is synchronous, so `cli-permissions` keeps the rules and the allowances in memory and refreshes them through `reloadOnSettings` and on a document change.

### Where things are stored

| What | Where | Written when |
|---|---|---|
| Permanent rules from the user | A key in `<project>/.ultimate/settings.json` when the project is trusted (`host.projectSetup()`), otherwise `~/.ultimate/settings.json`. The key merges both layers by a rule, not with `readLayeredSetting` | The user edits the file, or picks "Always allow" or "Add as a soft rule" on the card (`updateSettings`) |
| Built-in rules | The code of `cli-permissions` | Never |
| Rules from extensions | In memory, in the kind registry; soft and hard only | The extension opens; removed when it closes |
| Banned patterns | A settings key with defaults `sudo *`, `sudo bash *`, `sudo sh *`, `sudo rm *`, `sudo su *` | The user edits the file |
| Allowances (once, 1 hour) | One project-level document of `cli-permissions`: conversation, pattern, end time, and for once the call id that used it | The user picks "Allow once" or "Allow for 1 hour"; removed when the hour ends or on End; a once allowance is used by the call that it covers, and a replay of that call passes again |

### Normal flow

```mermaid
sequenceDiagram
  participant Ag as Agent
  participant Ba as bash (coding-tools)
  participant Ch as cli-permissions check
  participant Rq as request_permission (cli-permissions)
  participant Ms as messages
  participant Us as User
  Ag->>Ba: sudo apt-get install -y jq
  Ba->>Ch: ToolGuards check: command, conversation, call id
  Ch-->>Ba: refusal: hard (rule sudo *), no allowance
  Ba-->>Ag: refused: call request_permission with a pattern
  Ag->>Rq: command, pattern sudo apt-get install *, reason
  Rq->>Rq: pattern covers the command, not banned
  Rq->>Ms: dispatch the card, park with the shared helper
  Ms->>Us: permission card
  Us-->>Ms: allow the pattern for 1 hour, note
  Ms-->>Rq: questionAnswered wakes the call
  Rq->>Rq: write the allowance to the document
  Rq-->>Ag: allowed for 1 hour, and the note
  Ag->>Ba: sudo apt-get install -y jq
  Ba->>Ch: ToolGuards check
  Ch-->>Ba: no refusal: the allowance covers it
  Ba-->>Ag: command output
  Note over Ag,Ch: Soft: refused once, then USER_APPROVED=1 sudo apt-get ... runs
```

Mocks (MOCK, not approved), attached to the task: the permission card ([desktop](../assets/ULT-208/card-mock-desktop.png), [phone](../assets/ULT-208/card-mock-phone.png)) and the Settings section "CLI permissions" ([desktop](../assets/ULT-208/settings-mock-desktop.png), [phone](../assets/ULT-208/settings-mock-phone.png)). The card's lines go in its Markdown text; the mock shows the intent, not exact styling. With several hard commands, the card has one question for each pattern.

### Children

ULT-208.1, ULT-208.2, ULT-208.3, ULT-208.4.

In order. Each child can land and work alone.

1. CLI permission rules and the soft check: the `cli-permissions` extension (core) with rules from user settings and project settings (merged by a rule), the kind registry for extensions (soft and hard only) and built-in defaults; levels allow, soft and hard; patterns with `*` anywhere, wrappers and sudo flags skipped; the strictest level of a call applies; one check in `ToolGuards`, which gets the conversation and the call id; a soft command runs with `USER_APPROVED=1`; a hard command is a plain refusal that tells the agent to ask the user. No default rules yet.
2. Permission requests for hard commands: the shared park helper in `messages`, used by `ask_user` with no change in its behavior; the `request_permission` tool checks that each proposed pattern covers its command and is not banned (banned patterns key and defaults), posts the permission card (only "Allow once" and "No" for a banned pattern), stores "once" and 1-hour allowances for the asking conversation in the allowances document, and saves a permanent allow or soft rule to the project settings when the project is trusted, otherwise to the user settings. Dismiss and a timeout count as "No". Refused in a codemode script; a hard command in a subagent is always refused. Waits on child 1.
3. The default sudo rules: an unknown `sudo` command is hard and `sudo apt-get` is soft, as built-in rules; the instructions that tell agents to use sudo (`/workspace/AGENTS.md` in `/repo`, and skills that run sudo apt commands) match the new rules. Waits on child 2.
4. The Settings section "CLI permissions": the rules by source, the banned patterns, and the active allowances with the conversation, the pattern, the minutes left and an End button. Waits on child 2.

**Why this cut:** the work spans `coding-tools`, `processes`, `messages`, the new `cli-permissions`, the Settings page and the documentation, and holds four separate concerns: the rules, the permission request, the default rules, and the view. Child 1 works alone with user rules. Child 3 waits on child 2, so sudo is never blocked with no way to ask. Child 4 needs the allowances of child 2, and can land before child 3.

### Non-goals

- Do not make a security boundary against a hostile agent. The container is that boundary.
- Do not change the sudoers file, the `Dockerfile` or the entrypoint.
- Do not detect a command inside a script file, `bash -c "..."` or `eval`.
- Do not add a deny level.
- Do not use a small model to make or judge a pattern.
- Do not edit rules in the Settings section.
- Do not show allowances in the conversation's status line.
- Do not add a rule for the browser extension.
- Do not let a subagent request permission.

### Decisions

1. Protect against careless or over-eager agents, not a hostile agent. [user]
2. Rules cover any command pattern, customizable from settings, sudo first. [user]
3. Rules come from settings and extensions. [user]
4. An unknown sudo command is hard; some patterns, such as `sudo apt-get`, are soft. [user]
5. The soft marker is `USER_APPROVED=1`. [user]
6. The hard check: the agent requests permission with a tool and proposes the pattern; no small model. Rejected: a card from inside `bash`; a small model for each card. [user]
7. Card answers: allow once, allow the pattern for 1 hour, always allow, add as a soft rule, no; a note goes to the agent. Rejected: "allow in this conversation"; 15 minutes as a second duration. [user]
8. A 1-hour allowance applies only in the conversation that asked. [user]
9. A permanent rule goes to the project settings when the project is trusted, otherwise to the user settings. [user]
10. Active allowances show only in the Settings section. [user]
11. The extension is named `cli-permissions`. [user]
12. No browser rule. [user]
13. The levels live in the one check that `cli-permissions` contributes to `ToolGuards`. Rejected: a `beforeTool` hook. [user]
14. A hard command in a subagent is always refused; no `request_permission` there. Rejected: the parent's allowances; a card in the parent's name. [user]
15. An extension adds only soft and hard rules. Rejected: any level. [user]
16. At the same pattern, the project file wins over the user file. Rejected: the user file; the stricter level. [user]
17. The park code of `ask_user` becomes a shared helper in `messages`. Rejected: a copy. [user]
18. Child 2 stays one child. Rejected: the park helper or the permanent-rule save as their own children. [user]
19. `cli-permissions` is core tier, as a new extension, by "The core keeps its decisions" and "One concern per extension". [mine]
20. The most specific pattern (most literal characters) wins; then project, user, extension, built-in. [mine]
21. A banned pattern leaves only "Allow once" and "No"; several hard commands get one question each on one card; `*` can stand anywhere; the card waits 24 hours by default. [mine]
22. Matching skips leading variable assignments, the wrappers `env`, `timeout`, `nohup`, `nice`, `time`, `xargs`, and the sudo flags `-n -E -H -S`, and uses the basename of the first word. [mine]
23. A soft command in a subagent works as anywhere else; an automation run waits on the card. [mine]
24. The card's lines go in its Markdown text, so the card's web code does not change. [mine]

### Related tasks

None that sets an order. ULT-32 "Warn when bash writes the ledger with the Backlog CLI" stays separate, because `USER_APPROVED=1` means the user approved, which does not fit a warning.

### Documentation check

No document can be landed before the implementation. Each child lists its documents with a criterion:
- Child 1: `docs/architecture/patterns.md` (guard registry rule, the rules kind registry with soft and hard only), `docs/extensions/core-tier.md` (the new core extension), `docs/extensions/registries.md` (the rules registry; the guard check gets the conversation and the call id), `docs/settings.md` (the rules key, in the "merge the layers by a rule" list), `extensions/coding-tools/README.md`, and the `cli-permissions` README.
- Child 2: `docs/settings.md` (banned patterns, the save of a permanent rule), `docs/architecture/conversations-and-branches.md` (the subagent exception for hard commands), `extensions/messages/README.md` (the shared park helper), `extensions/questions/README.md` (questions also go with `request_permission`), and the `cli-permissions` README.
- Child 3: the `cli-permissions` README (default rules).
- Child 4: the `cli-permissions` README (the Settings section).
<!-- SECTION:PLAN:END -->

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

Draft 2 (unapproved), #391900. Replaces Draft 1. Changes from Draft 1, from the user's corrections in #391900: component diagrams that show the extensions, their tier and their contracts; where rules and allowances are stored; no browser rule; the levels live in one check that `cli-permissions` contributes to the `ToolGuards` registry, not in a hook; the new extension is named `cli-permissions` (the user: "let's call it something like CLI permissions or something more specific").

### Problem

Every agent in the container can run any command as root: `Dockerfile` gives `node` `NOPASSWD: ALL`. Agents that are careless or too eager use it without being asked, for example to install a tool with sudo when the user only asked about the tool.

**Why:** the user's words: "I want the capability of an agent to run sudo if I want them to install it. The thing is that I do not want them to install it if it's not something I wanted them to do." Success: a common command such as `sudo apt-get install` runs when the user asked for it, a risky one needs the user's explicit yes, an approval can be remembered, and the rules grow from settings and extensions.

### Outcome

`bash` and `process run` apply CLI permission rules with the levels allow, soft and hard. A soft command needs the `USER_APPROVED=1` marker. A hard command needs the user's yes on a permission card, which can allow once, for 1 hour in that conversation, or always as an allow or soft rule. The Settings page lists the rules and the active allowances.

### Components today

Each box with a title is one extension; the title gives its tier. Each arrow is a dependency, labeled with the contract and the pattern of `docs/architecture/patterns.md`.

```mermaid
flowchart TB
  classDef core fill:#1e293b,stroke:#60a5fa
  classDef opt fill:#1f2937,stroke:#a3a3a3,stroke-dasharray:4 3
  subgraph CT["coding-tools (core)"]
    bash[bash tool]
    TG[ToolGuards: guard registry]
    bash -->|refuseBash| TG
  end
  subgraph SE["secrets (core)"]
    sg[check secrets.store]
  end
  subgraph PR["processes (optional)"]
    prun[process run]
  end
  subgraph CM["codemode (optional)"]
    nested[nested tool calls]
  end
  subgraph MS["messages (core)"]
    ask[ask_user tool]
    MA[MessagesApi: dispatch, questionAnswered]
  end
  subgraph ST["settings (core)"]
    sec[settings.section web point]
  end
  sg -->|register a check, Service| TG
  prun -->|need ToolGuards, Service| TG
  nested -->|runs bash, the checks apply| bash
  class CT,SE,MS,ST core
  class PR,CM opt
```

### Components after

```mermaid
flowchart TB
  classDef core fill:#1e293b,stroke:#60a5fa
  classDef opt fill:#1f2937,stroke:#a3a3a3,stroke-dasharray:4 3
  classDef new fill:#14532d,stroke:#4ade80
  subgraph CP["cli-permissions (core, NEW)"]
    chk["check: allow / soft marker / hard allowance"]
    reg[cli-permissions.rules: kind registry]
    doc[allowances document]
    rp[request_permission tool]
    view[Settings section]
  end
  subgraph CT["coding-tools (core)"]
    bash[bash tool]
    TG["ToolGuards: guard registry<br/>CHANGED: the check gets the conversation"]
    bash -->|refuseBash| TG
  end
  subgraph SE["secrets (core)"]
    sg[check secrets.store]
  end
  subgraph PR["processes (optional)"]
    prun[process run]
  end
  subgraph CM["codemode (optional)"]
    nested[nested tool calls]
  end
  subgraph MS["messages (core), unchanged"]
    MA[MessagesApi: dispatch, questionAnswered]
  end
  subgraph ST["settings (core), unchanged"]
    sec[settings.section web point]
  end
  subgraph EXT["any extension, for example backlog (ULT-32)"]
    erule[its own rules]
  end
  subgraph LIB["lib/settings.ts"]
    rd[readLayeredSetting, updateSettings]
  end
  chk -->|register a check, Service| TG
  sg -->|register a check, Service| TG
  prun -->|need ToolGuards, passes the conversation| TG
  nested -->|runs bash, the checks apply| bash
  rp -->|dispatch the card, wait on questionAnswered, Service| MA
  view -->|fills, Web point| sec
  erule -->|register in onOpen, Kind registry| reg
  chk -->|reads user and project rules| rd
  rp -->|saves a permanent rule| rd
  rp -->|writes| doc
  chk -->|reads| doc
  view -->|reads, ends an allowance| doc
  class CT,SE,MS,ST core
  class PR,CM,EXT opt
  class CP new
```

- Dependencies point toward the core: `cli-permissions` is core and depends only on `coding-tools`, `messages`, `settings` and `lib/`. Optional extensions depend on core contracts.
- The core keeps its decisions: only core checks refuse `bash`. An extension only adds rules to the registry; the decision stays in `cli-permissions`.
- No extension imports another one's code: each arrow is an `api.ts` token or a web point.
- Who implements the levels: the one check that `cli-permissions` registers in the existing `ToolGuards` registry. allow: no refusal. soft: no refusal with `USER_APPROVED=1`, otherwise a refusal with guidance. hard: no refusal when an active allowance covers the command, otherwise a refusal that names `request_permission`. `ToolGuards` keeps its contract (a refusal or nothing) and only gets the conversation. Not a `beforeTool` hook, because codemode nested calls skip tool hooks (`patterns.md`, guard registry rule). The check is synchronous, so `cli-permissions` keeps the rules and the allowances in memory and refreshes them on a change.
- `messages` and `settings` do not change.

### Where things are stored

| What | Where | Written when |
|---|---|---|
| Permanent rules from the user | A key in `<project>/.ultimate/settings.json` when the project is trusted, otherwise `~/.ultimate/settings.json` | The user edits the file, or picks "Always allow" or "Add as a soft rule" on the card (`updateSettings`) |
| Built-in rules | The code of `cli-permissions` | Never |
| Rules from extensions | In memory, in the kind registry | The extension opens; removed when it closes |
| Allowances (once, 1 hour) | A document of `cli-permissions`, one list for the project: conversation, pattern, end time | The user picks "Allow once" or "Allow for 1 hour"; removed when a once allowance is used, when the hour ends, or on End |

### Normal flow

```mermaid
sequenceDiagram
  participant Ag as Agent
  participant Ba as bash (coding-tools)
  participant Ch as cli-permissions check
  participant Rq as request_permission (cli-permissions)
  participant Us as User
  Ag->>Ba: sudo apt-get install -y jq
  Ba->>Ch: ToolGuards check: command and conversation
  Ch-->>Ba: refusal: hard (rule sudo *), no allowance
  Ba-->>Ag: refused: call request_permission with a pattern
  Ag->>Rq: command, pattern sudo apt-get install *, reason
  Rq->>Rq: pattern covers the command, not banned
  Rq->>Us: permission card (MessagesApi.dispatch), waits on questionAnswered
  Us-->>Rq: allow the pattern for 1 hour, note
  Rq->>Rq: write the allowance to the document
  Rq-->>Ag: allowed for 1 hour, and the note
  Ag->>Ba: sudo apt-get install -y jq
  Ba->>Ch: ToolGuards check
  Ch-->>Ba: no refusal: the allowance covers it
  Ba-->>Ag: command output
  Note over Ag,Ch: Soft: refused once, then USER_APPROVED=1 sudo apt-get ... runs
```

Mocks (MOCK, not the built feature), in `/home/node/refine/ULT-208/` until the approval: the permission card, `card-mock-desktop.png` and `card-mock-phone.png`; the Settings section "CLI permissions", `settings-mock-desktop.png` and `settings-mock-phone.png` (the extension rule shown is an example for ULT-32).

### Children

In order. Each child can land and work alone.

1. CLI permission rules and the soft check: the `cli-permissions` extension (core) with rules from user settings, project settings, the extension kind registry and built-in defaults; levels allow, soft and hard with word-prefix patterns; the strictest level of a call applies; one check in `ToolGuards`, which gets the conversation; a soft command runs with `USER_APPROVED=1`; a hard command is refused with guidance to ask the user. No default rules yet.
2. Permission requests for hard commands: the `request_permission` tool checks that the proposed pattern covers the command and is not banned, posts the permission card with five answers and a note, writes "once" and 1-hour allowances for the asking conversation to the allowances document, and saves a permanent allow or soft rule to the project settings when the project is trusted, otherwise to the user settings. Waits on child 1.
3. The default sudo rules: an unknown `sudo` command is hard and `sudo apt-get` is soft, as built-in rules. Waits on child 2.
4. The Settings section "CLI permissions": the rules by source, the banned patterns, and the active allowances with the conversation, the pattern, the minutes left and an End button. Waits on child 2.

**Why this cut:** the work spans `coding-tools`, `processes`, the new `cli-permissions`, the Settings page and the settings documentation, and holds four separate concerns: the rules, the permission request, the default rules, and the view. Child 1 works alone with user rules. Child 3 waits on child 2, so sudo is never blocked with no way to ask. Child 4 needs the allowances of child 2.

### Non-goals

- Do not make a security boundary against a hostile agent. The container is that boundary.
- Do not change the sudoers file, the `Dockerfile` or the entrypoint.
- Do not detect a command inside a script file, `bash -c "..."` or `eval`.
- Do not add a deny level.
- Do not use a small model to make or judge a pattern.
- Do not edit rules in the Settings section.
- Do not show allowances in the conversation's status line.
- Do not add a rule for the browser extension: agents do not run `sudo playwright install-deps`; the startup scripts do.

### Decisions

1. Protect against careless or over-eager agents, not a hostile agent. [user]
2. Rules cover any command pattern, customizable from settings, sudo first. [user]
3. Rules come from settings and extensions. [user]
4. An unknown sudo command is hard; some patterns, such as `sudo apt-get`, are soft. [user]
5. The soft marker is `USER_APPROVED=1`. [user]
6. The hard check: the agent requests permission with a tool and proposes the pattern; no small model. Rejected: a card from inside `bash`; a small model for each card. [user]
7. Card answers: allow once, allow the pattern for 1 hour, always allow, add as a soft rule, no; a note on each answer goes to the agent. Rejected: "allow in this conversation"; 15 minutes as a second duration. [user]
8. A 1-hour allowance applies only in the conversation that asked. [user]
9. A permanent rule goes to the project settings when the project is trusted, otherwise to the user settings. [user]
10. Active allowances show only in the Settings section. [user]
11. The extension is named `cli-permissions`. [user]
12. No browser rule. [user]
13. The levels live in the one check that `cli-permissions` contributes to the `ToolGuards` registry. Rejected: a `beforeTool` hook, because codemode skips it. [user, with the reason from `patterns.md`]
14. `cli-permissions` is core tier, because a core service does not let an optional extension refuse its actions; child 1 confirms it as a new extension rather than part of `coding-tools`, by the rule "one concern per extension". [mine]
15. User and project rules combine; the most specific pattern wins, then project over user over extension over built-in. [mine]
16. The permission card reuses the `ask_user` card through `MessagesApi.dispatch` and `questionAnswered`; `ask_user` does not change. [mine]
17. Allowances live in a document of `cli-permissions`, so they survive a restart and the Settings section reads them. [mine]

### Related tasks

- ULT-32 "Warn when bash writes the ledger with the Backlog CLI" can become a soft rule that `backlog` registers after child 1. No dependency, because either can go first.

### Documentation check

- `docs/architecture/patterns.md`: the guard registry rule gains the conversation and the CLI permission levels. Children 1 and 2 list it in their Files list with a criterion.
- `docs/settings.md`: the rules key and the banned patterns key (child 1), the save of a permanent rule (child 2).
- No document can be landed before the implementation.

Mocks of Draft 2 (unapproved), #391900. MOCK, not the built feature, and not approved. Attached before the approval at the user's request: "I have not approved any of the draphs or the diagrams, and you have already added them, so that does not make sense as it's not consistent."

The permission card, open and answered:
![Permission card, desktop](../assets/ULT-208/card-mock-desktop.png)
![Permission card, phone](../assets/ULT-208/card-mock-phone.png)

The Settings section "CLI permissions" (the extension rule is an example for ULT-32):
![Settings section, desktop](../assets/ULT-208/settings-mock-desktop.png)
![Settings section, phone](../assets/ULT-208/settings-mock-phone.png)

Sources: [card-mock.html](../assets/ULT-208/card-mock.html), [settings-mock.html](../assets/ULT-208/settings-mock.html). They load the running app's stylesheet `/assets/index-CMOl_zUg.css`, which changes with each build.

Refinement in progress, #391900. Settled after Draft 2:
- User decision (card 3906): a subagent always gets a refusal for a hard command, and it is not offered `request_permission`. The user's words: "I would keep it simple for now ... They are not going to have the tool ... we are always going to reject on them. I see this being a blocker, we will extend the uh the code later." Rejected: parent's allowances cover its subagents; a card in the parent's name.
- My choices, stated in #391900 with no correction: a banned pattern leaves only "Allow once" for the exact command and "No" (like Codex); a call with several hard commands sends one pattern for each, on one card, one allowance for each pattern (like Claude Code); `*` can stand anywhere in a pattern (corrects "prefix" in Draft 2); the card waits as long as an `ask_user` card, 24 hours by default.
- My choices, new: matching skips leading variable assignments and the wrappers `env`, `timeout`, `nohup`, `nice`, `time`, `xargs`, so `timeout 300 sudo apt-get ...` matches `sudo apt-get *`; a soft command in a subagent behaves as anywhere else (the marker), because the decision covers only hard commands; an automation run waits on the card like any other conversation that can ask.
These go into Draft 3 together with the findings of the video branch #392752.

Refinement in progress, #391900. Refinement review of Draft 2 and later notes (refinement-review subagent, run at the user's request although an epic usually skips it). Results:
- Minor, settled (draft fixes for Draft 3):
  - Subagent: the result stays "always refused"; child 2 picks the mechanism (withhold the tool, or the tool fails because `MessagesApi.dispatch` already refuses a subagent, `messages/send.ts:40-44`); the hard refusal text tells a subagent to report to its parent.
  - "Once" allowance: consumed by the check and tied to the call id, so a replayed `process run` (`replay: 'safe'`) passes again; `GuardCall` gains `callId` with the conversation. Child 2.
  - Matching (child 1): match the basename of the first word (`/usr/bin/sudo`); skip the sudo flags `-n -E -H -S` like the wrapper list; `*` matches any characters, a trailing ` *` also matches no argument; "most specific" is the most literal characters; the marker counts only as an inline assignment directly before that simple command and never for a hard command; a pattern is banned when it is at least as broad as a banned pattern; default banned list `sudo *`, `sudo bash *`, `sudo sh *`, `sudo rm *`, `sudo su *`.
  - Codemode: `request_permission` refuses in a script as `ask_user` does (`ask-user.ts:44-51`). Dismiss and an expired wait count as "No".
  - Card look: the Command, Pattern, Reason and Rule lines go in the Markdown text of the card; `messages` web code does not change; the mock rows show the intent, not exact styling.
  - Several hard commands: one card with one question for each pattern, so each gets its own answer; one note for the card.
  - ULT-32: the "Related tasks" claim is removed, because `USER_APPROVED=1` means the user approved, which does not fit a warning; ULT-32 stays separate.
  - Dependencies of `cli-permissions` also include `conversations` (title and link in the Settings rows) and `documents`.
  - The banned patterns key moves from child 1 to child 2. Child 4 can land before child 3.
  - Child 3 names the instructions that tell agents to use sudo: `/workspace/AGENTS.md` (repository `/repo`) and skills that run sudo apt commands.
  - Documents for the children's Files lists: `docs/extensions/core-tier.md`, `docs/extensions/registries.md`, `docs/architecture/conversations-and-branches.md` (the subagent exception), `docs/architecture/patterns.md`, `docs/settings.md` (the rules key merges layers by a rule), `extensions/coding-tools/README.md`, and a README for `cli-permissions`.
- Answered: the trusted check is `host.projectSetup().decision`; a settings change reaches the rules through `reloadOnSettings`.
- For the user, open: extensions may register `allow` (review: breaks "The core keeps its decisions"); project over user at equal specificity (review: `docs/settings.md` keeps settings that a repository must not choose in the user layer); the park and resume code of `ask_user` is internal to `messages` (copy it, or a shared helper in `messages`, which is added scope); optional split of the permanent-rule write out of child 2.

Refinement in progress, #391900. User decision (card 3908): an extension can add only soft and hard rules. Allow rules come only from the user's settings or a permission card. Rejected: any level, because an optional extension could then switch off a protection, against "The core keeps its decisions".

Refinement in progress, #391900. User decision (card 3911): when a project rule and a user rule have the same pattern, the project file wins, as in Draft 2 decision 15. Rejected: the user file wins; the stricter level wins. The review finding (a repository could loosen a user rule) is settled by this decision.

Refinement in progress, #391900. User decision (card 3915): the wait, the deadline and the resume of a parked card become a shared helper that `messages` offers in its `api.ts`; `ask_user` and `request_permission` both use it, and `ask_user` keeps its behavior. Child 2 therefore also changes `messages` (replaces Draft 2 decision 16, "`ask_user` does not change"). Rejected: a copy in `cli-permissions`. Dependencies of `cli-permissions` on `messages`, all one way: `dispatch`, the `questionAnswered` signal, and the new helper.

Refinement in progress, #391900. User decision (card 3917): child 2 stays one child, with the tool, the card, the allowances document, the save of permanent rules, the call id in the guard check, and the shared wait helper in `messages`. Rejected: the helper as its own child; the save of permanent rules as its own child. The review is fully resolved; next is Draft 3.

Draft 3 (unapproved), #391900. Replaces Draft 2. Adds the decisions and the refinement review after Draft 2, and the findings of the video branch #392752 (all six are settled below: the rules key merges layers by a rule; the allowances document is one project-level document; refresh through `reloadOnSettings`; the "once" allowance is tied to the call id; the subagent exception; the `questions` and `messages` READMEs).

### Problem

Every agent in the container can run any command as root: `Dockerfile` gives `node` `NOPASSWD: ALL`. Agents that are careless or too eager use it without being asked, for example to install a tool with sudo when the user only asked about the tool.

**Why:** the user's words: "I want the capability of an agent to run sudo if I want them to install it. The thing is that I do not want them to install it if it's not something I wanted them to do." Success: a common command such as `sudo apt-get install` runs when the user asked for it, a risky one needs the user's explicit yes, an approval can be remembered, and the rules grow from settings and extensions.

### Outcome

`bash` and `process run` apply CLI permission rules with the levels allow, soft and hard. A soft command needs the `USER_APPROVED=1` marker. A hard command needs the user's yes on a permission card, which can allow once, for 1 hour in that conversation, or always as an allow or soft rule. The Settings page lists the rules and the active allowances.

### Components today

Each box with a title is one extension; the title gives its tier. Each arrow is a dependency, labeled with the contract and the pattern of `docs/architecture/patterns.md`.

```mermaid
flowchart TB
  classDef core fill:#1e293b,stroke:#60a5fa
  classDef opt fill:#1f2937,stroke:#a3a3a3,stroke-dasharray:4 3
  subgraph CT["coding-tools (core)"]
    bash[bash tool]
    TG[ToolGuards: guard registry]
    bash -->|refuseBash| TG
  end
  subgraph SE["secrets (core)"]
    sg[check secrets.store]
  end
  subgraph PR["processes (optional)"]
    prun[process run]
  end
  subgraph CM["codemode (optional)"]
    nested[nested tool calls]
  end
  subgraph MS["messages (core)"]
    ask[ask_user tool: park and resume inside]
    MA[MessagesApi: dispatch, questionAnswered]
  end
  subgraph ST["settings (core)"]
    sec[settings.section web point]
  end
  sg -->|register a check, Service| TG
  prun -->|need ToolGuards, Service| TG
  nested -->|runs bash, the checks apply| bash
  class CT,SE,MS,ST core
  class PR,CM opt
```

### Components after

```mermaid
flowchart TB
  classDef core fill:#1e293b,stroke:#60a5fa
  classDef opt fill:#1f2937,stroke:#a3a3a3,stroke-dasharray:4 3
  classDef new fill:#14532d,stroke:#4ade80
  subgraph CP["cli-permissions (core, NEW)"]
    chk["check: allow / soft marker / hard allowance"]
    reg["cli-permissions.rules: kind registry (soft, hard only)"]
    doc[allowances document, project level]
    rp[request_permission tool]
    view[Settings section]
  end
  subgraph CT["coding-tools (core)"]
    bash[bash tool]
    TG["ToolGuards: guard registry<br/>CHANGED: the check gets the conversation and the call id"]
    bash -->|refuseBash| TG
  end
  subgraph SE["secrets (core)"]
    sg[check secrets.store]
  end
  subgraph PR["processes (optional)"]
    prun[process run]
  end
  subgraph CM["codemode (optional)"]
    nested[nested tool calls]
  end
  subgraph MS["messages (core)"]
    MA[MessagesApi: dispatch, questionAnswered]
    PK["NEW: shared park helper (wait, deadline, resume)"]
    ask[ask_user tool]
    ask -->|uses| PK
  end
  subgraph ST["settings (core), unchanged"]
    sec[settings.section web point]
  end
  subgraph EXT["any optional extension"]
    erule[its own soft or hard rules]
  end
  subgraph CORE2["conversations, documents (core), unchanged"]
    cv[conversation title and link]
    dc[document storage]
  end
  subgraph LIB["lib/settings.ts"]
    rd[settings read, updateSettings]
  end
  chk -->|register a check, Service| TG
  sg -->|register a check, Service| TG
  prun -->|need ToolGuards, passes conversation and call id| TG
  nested -->|runs bash, the checks apply| bash
  rp -->|dispatch the card, Service| MA
  rp -->|wait and resume, Service| PK
  view -->|fills, Web point| sec
  view -->|reads| cv
  erule -->|register in onOpen, Kind registry| reg
  chk -->|reads both layers, merges by rule| rd
  rp -->|saves a permanent rule| rd
  doc -->|stored as| dc
  class CT,SE,MS,ST,CORE2 core
  class PR,CM,EXT opt
  class CP new
```

- Dependencies point toward the core: `cli-permissions` is core and depends only on core parts. All dependencies on `messages` go one way: `dispatch`, `questionAnswered` and the new park helper.
- The core keeps its decisions: only core checks refuse `bash`. An optional extension adds only soft or hard rules; it cannot loosen a rule.
- No extension imports another one's code: each arrow is an `api.ts` token or a web point.
- The levels live in the one check that `cli-permissions` registers in `ToolGuards`. allow: no refusal. soft: no refusal with `USER_APPROVED=1` directly before that command, otherwise a refusal with guidance. hard: no refusal when an active allowance covers the command, otherwise a refusal that names `request_permission`. `ToolGuards` keeps its contract (a refusal or nothing) and gets the conversation and the call id. Not a `beforeTool` hook, because codemode nested calls skip tool hooks. The check is synchronous, so `cli-permissions` keeps the rules and the allowances in memory and refreshes them through `reloadOnSettings` and on a document change.

### Where things are stored

| What | Where | Written when |
|---|---|---|
| Permanent rules from the user | A key in `<project>/.ultimate/settings.json` when the project is trusted (`host.projectSetup()`), otherwise `~/.ultimate/settings.json`. The key merges both layers by a rule, not with `readLayeredSetting` | The user edits the file, or picks "Always allow" or "Add as a soft rule" on the card (`updateSettings`) |
| Built-in rules | The code of `cli-permissions` | Never |
| Rules from extensions | In memory, in the kind registry; soft and hard only | The extension opens; removed when it closes |
| Banned patterns | A settings key with defaults `sudo *`, `sudo bash *`, `sudo sh *`, `sudo rm *`, `sudo su *` | The user edits the file |
| Allowances (once, 1 hour) | One project-level document of `cli-permissions`: conversation, pattern, end time, and for once the call id that used it | The user picks "Allow once" or "Allow for 1 hour"; removed when the hour ends or on End; a once allowance is used by the call that it covers, and a replay of that call passes again |

### Normal flow

```mermaid
sequenceDiagram
  participant Ag as Agent
  participant Ba as bash (coding-tools)
  participant Ch as cli-permissions check
  participant Rq as request_permission (cli-permissions)
  participant Ms as messages
  participant Us as User
  Ag->>Ba: sudo apt-get install -y jq
  Ba->>Ch: ToolGuards check: command, conversation, call id
  Ch-->>Ba: refusal: hard (rule sudo *), no allowance
  Ba-->>Ag: refused: call request_permission with a pattern
  Ag->>Rq: command, pattern sudo apt-get install *, reason
  Rq->>Rq: pattern covers the command, not banned
  Rq->>Ms: dispatch the card, park with the shared helper
  Ms->>Us: permission card
  Us-->>Ms: allow the pattern for 1 hour, note
  Ms-->>Rq: questionAnswered wakes the call
  Rq->>Rq: write the allowance to the document
  Rq-->>Ag: allowed for 1 hour, and the note
  Ag->>Ba: sudo apt-get install -y jq
  Ba->>Ch: ToolGuards check
  Ch-->>Ba: no refusal: the allowance covers it
  Ba-->>Ag: command output
  Note over Ag,Ch: Soft: refused once, then USER_APPROVED=1 sudo apt-get ... runs
```

Mocks (MOCK, not approved), attached to the task: the permission card ([desktop](../assets/ULT-208/card-mock-desktop.png), [phone](../assets/ULT-208/card-mock-phone.png)) and the Settings section "CLI permissions" ([desktop](../assets/ULT-208/settings-mock-desktop.png), [phone](../assets/ULT-208/settings-mock-phone.png)). The card's lines go in its Markdown text; the mock shows the intent, not exact styling. With several hard commands, the card has one question for each pattern.

### Children

In order. Each child can land and work alone.

1. CLI permission rules and the soft check: the `cli-permissions` extension (core) with rules from user settings and project settings (merged by a rule), the kind registry for extensions (soft and hard only) and built-in defaults; levels allow, soft and hard; patterns with `*` anywhere, wrappers and sudo flags skipped; the strictest level of a call applies; one check in `ToolGuards`, which gets the conversation and the call id; a soft command runs with `USER_APPROVED=1`; a hard command is a plain refusal that tells the agent to ask the user. No default rules yet.
2. Permission requests for hard commands: the shared park helper in `messages`, used by `ask_user` with no change in its behavior; the `request_permission` tool checks that each proposed pattern covers its command and is not banned (banned patterns key and defaults), posts the permission card (only "Allow once" and "No" for a banned pattern), stores "once" and 1-hour allowances for the asking conversation in the allowances document, and saves a permanent allow or soft rule to the project settings when the project is trusted, otherwise to the user settings. Dismiss and a timeout count as "No". Refused in a codemode script; a hard command in a subagent is always refused. Waits on child 1.
3. The default sudo rules: an unknown `sudo` command is hard and `sudo apt-get` is soft, as built-in rules; the instructions that tell agents to use sudo (`/workspace/AGENTS.md` in `/repo`, and skills that run sudo apt commands) match the new rules. Waits on child 2.
4. The Settings section "CLI permissions": the rules by source, the banned patterns, and the active allowances with the conversation, the pattern, the minutes left and an End button. Waits on child 2.

**Why this cut:** the work spans `coding-tools`, `processes`, `messages`, the new `cli-permissions`, the Settings page and the documentation, and holds four separate concerns: the rules, the permission request, the default rules, and the view. Child 1 works alone with user rules. Child 3 waits on child 2, so sudo is never blocked with no way to ask. Child 4 needs the allowances of child 2, and can land before child 3.

### Non-goals

- Do not make a security boundary against a hostile agent. The container is that boundary.
- Do not change the sudoers file, the `Dockerfile` or the entrypoint.
- Do not detect a command inside a script file, `bash -c "..."` or `eval`.
- Do not add a deny level.
- Do not use a small model to make or judge a pattern.
- Do not edit rules in the Settings section.
- Do not show allowances in the conversation's status line.
- Do not add a rule for the browser extension.
- Do not let a subagent request permission.

### Decisions

1. Protect against careless or over-eager agents, not a hostile agent. [user]
2. Rules cover any command pattern, customizable from settings, sudo first. [user]
3. Rules come from settings and extensions. [user]
4. An unknown sudo command is hard; some patterns, such as `sudo apt-get`, are soft. [user]
5. The soft marker is `USER_APPROVED=1`. [user]
6. The hard check: the agent requests permission with a tool and proposes the pattern; no small model. Rejected: a card from inside `bash`; a small model for each card. [user]
7. Card answers: allow once, allow the pattern for 1 hour, always allow, add as a soft rule, no; a note goes to the agent. Rejected: "allow in this conversation"; 15 minutes as a second duration. [user]
8. A 1-hour allowance applies only in the conversation that asked. [user]
9. A permanent rule goes to the project settings when the project is trusted, otherwise to the user settings. [user]
10. Active allowances show only in the Settings section. [user]
11. The extension is named `cli-permissions`. [user]
12. No browser rule. [user]
13. The levels live in the one check that `cli-permissions` contributes to `ToolGuards`. Rejected: a `beforeTool` hook. [user]
14. A hard command in a subagent is always refused; no `request_permission` there. Rejected: the parent's allowances; a card in the parent's name. [user]
15. An extension adds only soft and hard rules. Rejected: any level. [user]
16. At the same pattern, the project file wins over the user file. Rejected: the user file; the stricter level. [user]
17. The park code of `ask_user` becomes a shared helper in `messages`. Rejected: a copy. [user]
18. Child 2 stays one child. Rejected: the park helper or the permanent-rule save as their own children. [user]
19. `cli-permissions` is core tier, as a new extension, by "The core keeps its decisions" and "One concern per extension". [mine]
20. The most specific pattern (most literal characters) wins; then project, user, extension, built-in. [mine]
21. A banned pattern leaves only "Allow once" and "No"; several hard commands get one question each on one card; `*` can stand anywhere; the card waits 24 hours by default. [mine]
22. Matching skips leading variable assignments, the wrappers `env`, `timeout`, `nohup`, `nice`, `time`, `xargs`, and the sudo flags `-n -E -H -S`, and uses the basename of the first word. [mine]
23. A soft command in a subagent works as anywhere else; an automation run waits on the card. [mine]
24. The card's lines go in its Markdown text, so the card's web code does not change. [mine]

### Related tasks

None that sets an order. ULT-32 "Warn when bash writes the ledger with the Backlog CLI" stays separate, because `USER_APPROVED=1` means the user approved, which does not fit a warning.

### Documentation check

No document can be landed before the implementation. Each child lists its documents with a criterion:
- Child 1: `docs/architecture/patterns.md` (guard registry rule, the rules kind registry with soft and hard only), `docs/extensions/core-tier.md` (the new core extension), `docs/extensions/registries.md` (the rules registry; the guard check gets the conversation and the call id), `docs/settings.md` (the rules key, in the "merge the layers by a rule" list), `extensions/coding-tools/README.md`, and the `cli-permissions` README.
- Child 2: `docs/settings.md` (banned patterns, the save of a permanent rule), `docs/architecture/conversations-and-branches.md` (the subagent exception for hard commands), `extensions/messages/README.md` (the shared park helper), `extensions/questions/README.md` (questions also go with `request_permission`), and the `cli-permissions` README.
- Child 3: the `cli-permissions` README (default rules).
- Child 4: the `cli-permissions` README (the Settings section).

Approved by the user on 2026-12-30 in #391900, from "Draft 3 (unapproved), #391900", with "Approve and refine the first child here".
Rejected: three children with the Settings section or the sudo defaults merged into child 2; five children with the park helper as its own child; six children with the permanent-rule save as its own child.
Children: ULT-208.1 "CLI permission rules and the soft check"; ULT-208.2 "Permission requests for hard commands" (waits on ULT-208.1); ULT-208.3 "Default sudo rules" (waits on ULT-208.2); ULT-208.4 "CLI permissions section on the Settings page" (waits on ULT-208.2).
Refinement review: run at the user's request; every finding is settled in the notes "Refinement in progress, #391900" and in Draft 3. Video branch #392752: its six findings are settled in Draft 3.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
All four children landed, so the epic outcome holds: `bash`, `process run` and codemode apply CLI permission rules with the levels allow, soft and hard; a soft command runs with `USER_APPROVED=1`; a hard command needs the user's yes on a permission card (once, 1 hour in the asking conversation, or a saved allow or soft rule); the Settings section "CLI permissions" lists the rules, the banned patterns and the active 1-hour allowances.

Children and evidence:
- ULT-208.1 "CLI permission rules and the soft check": Done, 13/13 criteria, landed as ab928b6 on ulti-agent-main (lander #24069).
- ULT-208.2 "Permission requests for hard commands": Done, 14/14, landed as 3938cab on ulti-agent-main (#24069). The 3 commits that arrived during its checks were ledger commits only.
- ULT-208.3 "Default sudo rules": Done, 9/9, landed as 84cfb9a on main in /repo (#30170): built-in hard `sudo *`; `sudo apt-get install *` and `sudo apt-get update *` soft only in the /workspace project file; AGENTS.md of the server and assist stacks point to /shared/startup/README.md; two skills updated.
- ULT-208.4 "CLI permissions section on the Settings page": Done, 12/12, landed as 2a0baa3 on ulti-agent-main (#24069); preview approved on card 4034; two small UI behaviors beyond the task text approved on card 4037 (an inline error line when End fails; minutes left capped at 60).

Each child's checks, documents and review are recorded in its own task. Scope changes during refinement were the user's decisions, recorded in the child notes. Follow-up idea: ULT-212 "Remove installation-specific startup script references from the browser skill" (To refine).
<!-- SECTION:FINAL_SUMMARY:END -->
