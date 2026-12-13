# Testing

## Fast tests

Test the behavior at the smallest boundary that can prove the result. Call the function or action directly when
possible. Use temporary files for file behavior, a small test harness for state, and mocks for other services.

Do not start a full Ultimate server by default. `fauxServer()` starts a real server in the test process. The model
responses are scripted, but the server startup is real. Use at most one full server start per extension's fast
suite. Keep that start for the critical path that needs real runtime behavior. Use `test/e2e/` for tests that must
prove a restart or isolation between servers. Use a browser only when browser behavior is part of the check.

`extensionHarness()` in `test/extension-harness.ts` opens the durable runtime and the real extension manager in the
test process, without a Vite server or a web bundle. It reports the server's own system info, built by
`createSystem` as `server/main.ts` builds it: the project setup and decision, the skills, the extension diagnostics
and the access origins. A check that reads the system feed needs no server. `watchSources: true` adds Vite and its
watcher, for a check whose subject is a source reload; `localSetup: false` leaves the project undecided, as a fresh
project is; `web()` serves the real JSON routes on a temporary listener.

Use `sourceCopy()` only when a smaller fixture cannot prove the result. If tests need the same source tree, share
one copy only if the tests do not modify it. Give each test separate settings and storage. If a test must change
the source tree, give it a separate copy.

## Targeted checks

Check the files you changed, not the whole repository. The whole-repository run belongs to the lander.

- `pnpm exec vp lint <paths>` is the cheapest check for a file you edited. One file takes about 5 seconds.
- `pnpm exec vp check --no-fmt <paths>` adds the type check. One file takes 4 to 9 seconds; one extension
  folder takes about 20; the whole repository takes about 38.
- `pnpm test --run <paths>` runs the tests under the paths. Name the test file, not the extension folder,
  unless the change reaches the folder.
- `pnpm exec vp check web/src/...` adds the format check, but only for a path under `web/`. `vite.config.ts`
  sets `root: 'web'`, so the format stage finds no file for any other path. A path with `..` fails.
- Neither `vp check` nor `vp fmt` reads Markdown. A change to Markdown only runs no formatting check.

## Test design

One test names one behavior. If a test checks several unrelated things, split it. A name that needs the word
"and" to describe it is usually two tests.

Assert the behavior, not the calls that produce it. A test must fail when the behavior is wrong. Three patterns
pass without checking anything, and none of them is acceptable on its own: a call inside `try` with no assertion
in `catch`, an assertion that only checks that a value exists, and a test whose only check is that nothing threw.

Prove that a test can fail. Run it before the change that makes it pass, and keep the failing output. A test that
already passed proves nothing about a bug fix. A new behavior fails because the behavior is missing.

Before you submit a branch that changes source, mutate the change: run the mutation check on the source files the
branch touched, with incremental mode on. Fix each surviving mutant, or state in the commit message why it is
equivalent and cannot die. The budget is five minutes. Skip the check when the branch changes no source file.

The command names both the sources and their tests:

```bash
pnpm test:mutation --mutate <changed source files> --testFiles <their test files>
```

The test list is required. The Vitest config includes every fast test, and the test list is what keeps a run small.
`stryker.config.mjs` sets `vitest.related: false` because many tests reach the code through a fixture or the
extension harness instead of importing it; such a test takes a few seconds per mutant, so keep the targets to the
files the branch changed. A mutation run does not see a changed dependency, environment variable or snapshot:
delete `reports/stryker-incremental.json` when one of those changed, so only the current targets run again.

Record three results in the commit message: the failing run, the passing run, and the mutation summary. A branch
with no failing run has no evidence that its test checks the change.

## Time target

Target less than 10 seconds for each extension's fast suite. Run `pnpm test --run extensions/<name>/` three times
on the same machine, with no other suite active. Use the median elapsed time. Include setup and cleanup in that
time. If a suite reaches 10 seconds, look for slow fixtures, repeated server starts, and work that a smaller test
can replace. The target is a signal to investigate, not a requirement to land a change.
