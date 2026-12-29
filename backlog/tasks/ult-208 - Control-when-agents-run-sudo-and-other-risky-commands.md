---
id: ULT-208
title: Control when agents run sudo and other risky commands
status: To refine
assignee: []
created_date: '2026-12-29T11:52:18Z'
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
