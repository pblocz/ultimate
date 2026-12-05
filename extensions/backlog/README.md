Browse the project's Backlog.md tasks and milestone progress without changing the ledger.

# Backlog

Open **Backlog** from the surface switcher or run **Open Backlog** in the command palette. Select a task to see its details. The conversation dock is available on wide screens. On narrow screens, use the surface switcher to return to Agent.

The Ultimate host needs the `backlog` executable and an existing ledger. The default ledger is `backlog/` in the project. To use a different ledger, set `backlog.root` in the trusted project's `.ultimate/settings.json`. Use an absolute path or a path relative to the project. Point it to the Backlog.md `backlog/` directory that contains `config.yml`.

```json
{
  "backlog": { "root": "planning/backlog" }
}
```

The surface checks for changes every two seconds while it is visible. It calls the CLI again only when the ledger files change. The extension does not start the Backlog.md web server or run commands that modify the ledger.
