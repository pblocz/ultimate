The `drive-browser` skill for this extension: drive a headless Chromium from bash with the Playwright CLI (`playwright-cli`). The extension has no server or web facet; it supplies the skill and its config.

The config in `skills/drive-browser/assets/cli.config.json` is the config that the container startup script links as `~/.playwright/cli.config.json`. Its `assets/driven.js` marks a driven Ultimate page and installs `window.ultimate`.

Disabling this extension removes the skill from the next discovery.
