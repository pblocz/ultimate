---
id: ULT-48
title: >-
  Keep the standing conversation on an hour-long Claude cache, branches on five
  minutes
status: To refine
assignee: []
created_date: '2026-12-06T18:57:19Z'
updated_date: '2026-12-09T19:53:58Z'
labels: []
milestone: m-2
dependencies: []
ordinal: 59000
complexity: 4
effort: 4
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I think I am getting just 5 minutes of cache". They are right: Ultimate asks for the five-minute tier on every `anthropic` request, and Anthropic did not downgrade their subscription. They like how Claude Code splits the tiers — one hour for the conversation you talk to, five minutes for subagents — and asked whether Ultimate can do the same. This task carries the investigation and the proposed change.

## Measured evidence from this machine

Gaps between consecutive `anthropic/claude-opus-5-5` answers, across ten conversations, from the stored `pi.assistant` usage:

| Gap before the turn | Result |
|---|---|
| 2.2 – 4.9 min | full cache hit (345,564 sent, 345,562 read) |
| 5.9, 6.1, 6.5, 6.7, 7.3, 7.4, 9.2 min | `cacheRead: 0`, the whole prompt written again |
| 16.9 – 58.2 min | `cacheRead: 0`, the whole prompt written again |

The cliff sits at five minutes: 15 of 24 gaps between 3 and 180 minutes were cold. Conversation #12751 wrote 1,480,167 cache tokens that way; #16080 read 41,639,117 and wrote 703,307.

Two facts confirm the tier: `cacheWrite1h` is 0 in every conversation that used `anthropic/claude-opus-5-5`, so no one-hour write ever happened; and the captured request `wire/16080/00000207.json.gz` carries four `cache_control` markers, all `{"type":"ephemeral"}` with no `"ttl"` (that request reports `cacheRead 357,442`, `cacheWrite 1,776`). The same request carries the OAuth betas `claude-code-20250219` and `oauth-2025-04-20` plus the `You are Claude Code, Anthropic's official CLI for Claude.` system block, so the user runs a subscription token through Pi's `anthropic` provider, not the Claude Code CLI.

## How Anthropic sets the lifetime

Five minutes by default; one hour only with `"cache_control": {"type": "ephemeral", "ttl": "1h"}`. A five-minute write costs 1.25× base input, a one-hour write 2×, a read 0.1×. Each hit renews for free, and the lifetime counts from the start of the request that writes or reads the entry. Pi's model data agrees: `promptCache: { short: 300, long: 3600 }` for `claude-opus-5-5`.

## What Claude Code does

| Request bucket | Subscription, inside plan usage | API key, usage credits, cloud |
|---|---|---|
| Main conversation (interactive, `-p`, Agent SDK) | 1 hour | 5 minutes |
| Everything else (subagents, forks, compaction, titles) | 5 minutes | 5 minutes |

Past the plan's usage limit, drawing on usage credits, the main bucket drops to five minutes. Both buckets can be forced: `promptCacheTtl` or `CLAUDE_CODE_PROMPT_CACHE_TTL`, `subagentPromptCacheTtl`, `FORCE_PROMPT_CACHING_5M=1`, `ENABLE_PROMPT_CACHING_1H=1` (2.1.242+; subagent frontmatter `cacheTtl` needs 2.1.248). Claude Code never warms an idle cache: its answer to a stale session is a nudge to `/clear` and an experiment with a 400k default window (`CLAUDE_CODE_AUTO_COMPACT_WINDOW=400000`). It invalidates on a model switch, an effort change, fast mode, connecting or removing an MCP server, enabling or disabling a plugin, denying a tool, compaction, many images, and an upgrade. File edits, CLAUDE.md edits mid-session, permission mode, output style, skills and `/recap` keep it.

## What Pi provides

Pi has the mechanism, not the policy. `pi-ai` resolves the lifetime per request in `resolveCacheRetention`: the call's `cacheRetention` option, else `PI_CACHE_RETENTION=long`, else `short`; `getCacheControl` sends `{"type":"ephemeral"}` for `short`, adds `ttl:"1h"` for `long`, and sends no markers for `none`. Pi Durable exposes it as one harness-wide setting, `HarnessSettings.stream.cacheRetention` (`types.d.ts:597`). `getPromptCacheTtlMs` reads `promptCache`, and `pi-coding-agent` has a `CacheWarmer` (setting `cacheWarming: off | streaming | idle`, default `idle`) that refreshes at 90% of the lifetime, up to 60 minutes streaming or 30 idle, and only when it expects to save $0.05. Ultimate does not run it. `beforeProviderRequest` receives the built `payload` and `api.conversationId`, and `wire` and `fast` already edit bodies there. No code in Pi compares a conversation's role, so "conversation 1h, subagent 5m" is not a feature; the pieces to build it exist.

## State of this checkout

`server/harness.ts` builds `stream` from the retry and idle-timeout settings only, with no `cacheRetention`, so every generation inherits `PI_CACHE_RETENTION`, which is unset on the host process. The per-call choices are all `none`: `extensions/conversations/summary.ts`, `extensions/lineage/server.ts`, and Pi's own compaction. `extensions/keep-warm/server.ts` gates on `hourLong()`: `provider === 'claude-code'` or `anthropic` with `PI_CACHE_RETENTION=long`, so with `anthropic` and no env var it never pings. `~/.ultimate/settings.json` disables `keep-warm` and `claude-code`. `@earendil-works/pi-claude-code` rewrites every relayed request to `{type:"ephemeral", ttl:"1h"}` (`src/claude-cli.ts`, `src/transcript.ts`), so that path is one hour everywhere.

## Upstream changes since this checkout's merge base

Merge base with `upstream/main` is `cba8151e`, 2026-11-12. Upstream rebuilt keep-warm on 2026-11-22–29: a durable `keep-warm.ping` task replaces the minute timer (`81a178cb`); renewals are watched through commit observation and keyed by conversation, provider and model (`e2b03b45`, `9f83b611`); the next ping is planned from the model selected after a ping and survives model switches and edits (`eff4e967`, `6400bca5`); lost wake-ups, paging and one renewal lookup are fixed (`0aeca879`, `f968e075`, `98781834`); a test pins `PI_CACHE_RETENTION` (`567b465a`). The policy is unchanged: a ping 55 minutes after the last cache request, only while the user's last input is under 8 hours old. `f54d8397` removed Wire and the claude-code exchange tap, and `0a8a21b7` stopped an identity line after a compaction from rewriting the cache; both are absent here.

## What the community does

Keeping the cache warm is common practice: `cache-tax` (492★), `claude-code-cache-keepalive`, `cache-refresher`, `keepwarm`, `claude-code-coffee`. Their rules: ping at 50 minutes and arm a bounded window the user chooses; prove each ping renewed, as `cache-tax` does by stopping when reads are zero or writes exceed 10% of reads; on a subscription judge a cold send by plan windows, not list price (`cache-tax` asks only when a plan window has 15% or less left); watch the tier, not only the clock, as `claude-code-cache-fix` does with a `TTL:1h` or red `TTL:5m` status line, and keep the prefix stable by pinning `ANTHROPIC_MODEL` with `CLAUDE_CODE_DISABLE_LEGACY_MODEL_REMAP=1`. Measured: a 330k-token session showed a $6.61 API-equivalent cold send, and a ping at minute 50 read 157k, with the return at minute 62 reading 156,886 and writing 2,255.

## Proposed change

1. Set `PI_CACHE_RETENTION=long` where the host starts (`local.sh`, `start.sh`, `container-entrypoint.sh`, or the user's shell). Without it keep-warm is dormant and the tier stays at five minutes.
2. Turn `keep-warm` back on in `~/.ultimate/settings.json` or the project's settings.
3. Give the tiers the role split the user asked for: a `beforeProviderRequest` hook that checks `request.model.api === 'anthropic-messages'` and sets `ttl:"1h"` on the cache markers of a standing conversation while branch and subagent conversations keep the default five minutes. `api.conversationId` identifies the conversation and `lib/agents.ts` resolves an agent definition. A harness-wide `stream.cacheRetention` cannot differ per conversation.
4. Optionally align the ping with the community: 50 minutes, and stop when the last ping read nothing.

What stays the same: summaries and compaction keep `cacheRetention: 'none'`; the `claude-code` provider keeps its one-hour rewrite; providers other than `anthropic` and `claude-code` are untouched; usage storage is unchanged, because `cacheWrite1h` already reaches `pi.usage` and `lib/context-usage.ts` already reads it.

## How to verify

`cacheWrite1h` above zero in `pi.usage` for `anthropic/claude-opus-5-5`, where it is 0 today. A recorded payload with `"ttl":"1h"` for a standing conversation and no `ttl` for a branch conversation — Wire is gone upstream, so a checkout that merges upstream needs the hook test or a `pi.usage` assertion instead. Repeat the gap table: a gap of 6 to 59 minutes should read the whole prefix instead of writing it. A branch conversation keeps writing five-minute entries. keep-warm's suite passes, plus a test for the new hook.

## Open question

Whether a subscription token honours `ttl:"1h"` on a direct Messages request as it does inside Claude Code. The docs place the one-hour request in Claude Code's own client, so the first check must show `ephemeral_1h_input_tokens` above zero. If the server downgrades a direct OAuth request, this task ends with "long retention does not apply to this path" and the `claude-code` provider becomes the answer.

## Sources

Anthropic prompt caching docs (lifetimes, multipliers, free renewal); Claude Code "How Claude Code uses prompt caching" (buckets, controls, invalidation lists, "Choose the TTL yourself"); anthropics/claude-code#46829 (the March 2026 move to per-request tiers) and #45381 (disabled telemetry forced five minutes; fixed in 2.1.108); Boris Cherny on HN 47740541 (stale sessions, the /clear nudge, the 400k experiment); karanb192/cache-tax and cnighswonger/claude-code-cache-fix for the community rules and numbers.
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
## Triage 2026-12-09, checked at 02f8310f

Origin: #17493, not readable. Created in `a0954bdcd`. Siblings: none.

Record: type none; no criteria and no plan; 1 open point in the task; the four Definition of Done items are unchecked.

Estimate: complexity 4, effort 4, uncertainty 4; likely split.
- Three owner folders: `extensions/keep-warm` (the gate and any hook), the user settings `~/.ultimate/settings.json` (its `extensions.disable` turns keep-warm off), and `/repo` (the start scripts that would set the environment variable). New tests and docs (DoD #2), one open point that needs the user, and one false claim.

Claims tested:
- "Ultimate asks for the five-minute tier on every `anthropic` request": holds. Evidence: `sed -n '29,44p' node_modules/@earendil-works/pi-ai/dist/api/anthropic-messages.js` prints `resolveCacheRetention` falling back to `"short"` and `getCacheControl` returning `{ type: "ephemeral" }` with no `ttl`; `tr '\0' '\n' < /proc/113/environ | grep '^PI_'` returns only `PI_CODING_AGENT_DIR` (pid 113 is `/opt/ultimate/server/main.ts`).
- "`server/harness.ts` builds `stream` from the retry and idle-timeout settings only, with no `cacheRetention`": holds. Evidence: `sed -n '85,92p' server/harness.ts` returns `timeoutMs`, `maxRetryDelayMs` and `maxRetries` only.
- "`extensions/keep-warm/server.ts` gates on `hourLong()`": holds. Evidence: `sed -n '44,46p' extensions/keep-warm/server.ts` returns `provider === 'claude-code' || (provider === 'anthropic' && process.env.PI_CACHE_RETENTION === 'long')`.
- "`~/.ultimate/settings.json` disables `keep-warm` and `claude-code`": holds. Evidence: `sed -n '1,14p' ~/.ultimate/settings.json` lists both under `extensions.disable`.
- "`wire` and `fast` already edit bodies there" (in `beforeProviderRequest`): false. Evidence: `grep -rn beforeProviderRequest --include=*.ts .` outside `node_modules` returns `extensions/wire/server.ts:132` only; `extensions/fast/server.ts:124` edits the payload in `onPayload`, and its comment says the tier goes in first so the `beforeProviderRequest` hooks of wire see it.
- "Ultimate does not run it" (Pi's `CacheWarmer`): holds. Evidence: `grep -rn --exclude-dir=node_modules 'CacheWarmer|cacheWarming' --include=*.ts .` returns nothing.
- "`@earendil-works/pi-claude-code` rewrites every relayed request to `{type:"ephemeral", ttl:"1h"}`": holds. Evidence: `grep -n ttl src/*.ts` in that package returns `claude-cli.ts:603`, `:610`, `:706` and `transcript.ts:346`, each `ttl: "1h"`.
- "the captured request `wire/16080/00000207.json.gz` carries four `cache_control` markers": not tested. Evidence: `ls /home/node/.ultimate/projects/workspace-c52ddf65/wire/16080` returns `No such file or directory`; that folder holds 291 conversation folders, the lowest id 64.
- Other claims: 4 hold, 2 not checked.
- Title: the title and the description agree.

Paths checked: `server/harness.ts`, `extensions/keep-warm/server.ts`, `extensions/conversations/summary.ts`, `extensions/lineage/server.ts`, `lib/agents.ts`, `lib/context-usage.ts`, `extensions/wire/server.ts`, `extensions/fast/server.ts`.

Context:
- Today: `server/harness.ts` sets no `cacheRetention`, so every `anthropic` generation resolves to `short` and sends `{type:"ephemeral"}`. `extensions/keep-warm` still runs a minute timer (`TICK = 60_000`) behind the `hourLong()` gate, and the user settings disable it. `extensions/conversations/summary.ts:289` and `extensions/lineage/server.ts:198` ask for `cacheRetention: 'none'`, and `lib/context-usage.ts:65` reads `cacheWrite1h`.
- The task cites `HarnessSettings.stream.cacheRetention` at `types.d.ts:597`; `grep -n cacheRetention node_modules/@earendil-works/pi-durable/dist/harness/types.d.ts` returns line 594.
- The upstream section holds: `git merge-base --is-ancestor 81a178cb HEAD` returns no, and the same check for `f54d8397` returns no, while `cba8151e` returns yes. There is no `upstream` remote: `git remote -v` lists `origin` only, so those commits are objects without a ref.
- ULT-23 (To refine) and ULT-39 (To refine) only place ULT-48 in m-2: "m-2 fits, because ULT-11 (the usage chip), ULT-39 (throttle on a rate limit), ULT-44 (virtual limits) and ULT-48 share the subject of limits and usage." No task leaves work to this one.
- related: ULT-23 and ULT-39, which name `server/harness.ts` for other outcomes; ULT-69 (Done) named `extensions/fast`.
- Milestone: m-2 "Usage and limits"; it fits, because ULT-11 (the usage chip), ULT-39 and ULT-44 sit in it and share the subject of usage and limits.

Suggestions:
- type: `spike`, because the first check must show `ephemeral_1h_input_tokens` above zero, and the task ends with a report if the server downgrades a direct OAuth request.

Questions for the user:
- Where must the one-hour tier be switched on: the user's shell, the start scripts in `/repo`, or the project settings? The running server has no `PI_CACHE_RETENTION` and starts from `/usr/local/bin/ultimate-entrypoint`, and only the user knows which start path their host uses.
- Do side chats and automation conversations count as standing conversations (one hour) or as branches (five minutes)? The task names only the standing conversation, branches and subagents, and the code gives every conversation the same harness settings.

Not checked: the gap table and "`cacheWrite1h` is 0 in every conversation", because `ultimate.doc('pi.usage')` reports `cacheRead` and `cacheWrite` only, with no one-hour breakdown, and no command here queries the stored assistant messages; the four `cache_control` markers of the captured request, because the file is absent; the text of the upstream commits, because only their ancestry was checked.
<!-- SECTION:NOTES:END -->
