Shows Claude Code and Codex subscription usage in one status-line chip with a popover on click.

- **Claude Code:** Pi Durable supplies the `claude-code.rate-limit` diagnostic on a model response when the provider reports it. The extension reads the windows from `unifiedWindows`. It makes no extra Claude request. If the response has no windows, the UI shows no reading.
- **Codex:** The server uses the model runtime's existing ChatGPT OAuth login to read `chatgpt.com/backend-api/wham/usage`. It tries on host readiness and after a Codex response, at most once every ten minutes. It makes no request without a login. No credentials or account identifiers go to the browser or the usage document.
- **State:** The latest readings are shared on root conversation 1. The browser does not poll the providers. If a refresh fails, the last good reading and its age stay visible. A Codex login change clears the previous reading.
- **Display:** The chip shows the highest current usage. It warns at 80% and uses the error color at 95% or when a provider reports a limit. A window after its reset time or a reading at least six hours old does not count toward the summary. The popover shows the last reading and reset times. On a phone, open More status (`⋯`) to find the chip.

The design follows [the upstream limits extension](https://github.com/HazAT/ultimate/tree/main/extensions/limits) and uses Ultimate's React components.
