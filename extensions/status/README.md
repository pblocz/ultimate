One compact, read-only summary of this Ultimate for dashboards that poll several instances: failed runs, open questions to the user, how many conversations are busy and which extensions are on or broken. On by default; it does nothing until called.

## Action

`status { since? }` → `Status` (contract in `refs.ts`). `since` is epoch milliseconds and only filters `failures`; it defaults to 24 hours before the call.

```json
{
  "at": 1793112000000,
  "failures": [
    {
      "conversation": 42,
      "title": "Fix the build",
      "at": 1793101000000,
      "error": "429 rate limited",
      "retried": true
    }
  ],
  "questions": {
    "count": 1,
    "first": { "text": "questions 1. Ship it?", "conversation": 57, "message": 812 }
  },
  "busy": 3,
  "extensions": [
    { "name": "status", "source": "builtin", "enabled": true },
    { "name": "cloud", "source": "builtin", "enabled": false },
    { "name": "deploys", "source": "user", "enabled": true, "error": "SyntaxError: …" }
  ]
}
```

Each field comes from the API of the extension that owns it, never from its documents:

- `failures`: the failed runs Watchdog reported since `since` (`WatchdogApi.failures()`), newest first. Watchdog keeps the last 20, including @ultimate's own. Absent while Watchdog is off.
- `questions`: the messages waiting on the user's answer (`MessagesApi.openQuestions()`), `first` the oldest, its text the one line its card shows.
- `busy`: conversations running a turn now.
- `extensions`: every discovered extension from the host's registry (`host.extensions()`), with its `source` (`builtin`, `user` or `project`), whether it is `enabled`, and `error` when its server facet failed to load. A dashboard compares the enabled set with what it expects, and spots a broken extension after a rollout.

Another machine calls it like any action, with an `Origin` header of the instance's own origin: `POST <url>/api/extensions/status/actions/status` with `{ "args": { "since": 1793025600000 } }` answers `{ "result": Status }`. The caller must be in that instance's `remoteAccess.origins`. It reads only memory, a small file and two documents, so polling every 30 seconds is cheap; the trace counts repeated calls instead of writing each.
