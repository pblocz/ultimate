---
id: ULT-16
title: Install the dependencies of a local folder package in settings
status: To Do
assignee: []
created_date: '2026-12-05T22:47:59Z'
labels:
  - enhancement
dependencies: []
priority: high
ordinal: 16000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user: "we can have packages as extensions in settings right?" ... "or an extra one follow the same process as the others and install if it is a package" ... "what we are going to do is change the extension behaviour so files in settings also install".

Today a settings `packages` entry of each kind is handled differently in server/extension-packages.ts: an npm: source installs into ~/.ultimate/packages/npm/ with npm install, a git: source clones and runs npm install --omit=dev when the package declares dependencies, but a local folder is only checked for existence (installPackages, the local branch). So an extension kept as a folder under ~/.ultimate/extensions, or a local folder package listed in settings, never gets its own node_modules.

That is what broke web search in this container: ddgs-search imports the npm package pythonia at runtime (extensions/ddgs-search/python.ts, import('pythonia')), the folder declares it in package.json and package-lock.json, and no script installed it. ddgs_search and ddgs_extract answered "ddgs is not available: ... Cannot find module 'pythonia'". Running npm ci by hand in the extension folder fixed it, and the next container start will lose it again.

The change: the local branch installs a package's dependencies the same way the other two do, with a lock file honoured (npm ci / pnpm install --frozen-lockfile) and the install skipped when it is already there.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->
