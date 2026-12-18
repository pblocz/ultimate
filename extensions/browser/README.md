The `drive-browser` skill: drive a headless Chromium from bash with `playwright-cli` to look at Ultimate's UI or another web page. The skill holds the container's rules (config, session name, clean-up, output files) and points to the CLI's own help for every command.

For the `window.ultimate` page hook and its `send` and `until` steps, see the skill and the `verify-ui` skill.

The extension has no server or web facet and is enabled by default. Its `skills/drive-browser/assets/cli.config.json` configures `playwright-cli`, and `data/shared/startup/70-install-playwright-cli.sh` links it as `~/.playwright/cli.config.json`.
