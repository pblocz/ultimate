# Testing

## Principles

1. Prove each behavior with a fast test at the smallest boundary that can prove it.
2. Keep the fast suite fast and deterministic: no real-time waits, no spawned processes, at most one full server
   start per extension.
3. Prove that each test can fail: run it before the change and keep the failing output.
4. Use an end-to-end (e2e) test only for what no fast test can prove, and in addition to the fast tests of the same
   logic.

## Two suites

| Suite            | Command         | Files                                                                          | Its job                                                                                                                       |
| ---------------- | --------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Fast             | `pnpm test`     | `test/**/*.test.ts`, `extensions/*/test/**/*.test.ts`, without the e2e folders | Proves each behavior. The mutation check (`pnpm test:mutation`) runs only this suite.                                         |
| End-to-end (e2e) | `pnpm test:e2e` | `test/e2e/`, `extensions/*/test/e2e/`                                          | Proves that the parts work together: a real restart, isolation between servers, a real supervisor or a real external process. |

The project's lander settings decide which suites run at landing. The mutation check cannot see an e2e test, so
the mutants of code that only an e2e test reaches report `no coverage`.

When a behavior involves a process, a timer or another service, split the logic from the real resource. Pass the
process launcher, the clock or the service in as a parameter. A fast test gives a fake one and proves the logic.
One e2e test can then prove that the real resource works, if the task needs that proof. The `test/e2e` folder holds
the real path, not the logic.

## Fast tests

Test the behavior at the smallest boundary that can prove the result. Call the function or action directly when
possible. Use temporary files for file behavior, a small test harness for state, and mocks for other services.

Do not start a full Ultimate server by default. `fauxServer()` starts a real server in the test process. The model
responses are scripted, but the server startup is real. Use at most one full server start per extension's fast
suite. Keep that start for the critical path that needs real runtime behavior. Use a browser only when browser
behavior is part of the check.

Test a card, a row or a panel without a browser. Render the component with `renderToStaticMarkup` from
`react-dom/server` in a fast test under `extensions/<name>/test/web/`, and assert the text or the attributes that
the user sees. `extensions/backlog/test/web/card-marks.test.ts` is an example. Keep a browser for layout, focus,
gestures and the look, and prove the look with a screenshot that the task names.

`extensionHarness()` in `test/extension-harness.ts` opens the durable runtime and the real extension manager in the
test process, without a Vite server or a web bundle. It reports the server's own system info, built by
`createSystem` as `server/main.ts` builds it: the project setup and decision, the extension diagnostics and the access
origins. A check that reads the system feed needs no server. `watchSources: true` adds Vite and its
watcher, for a check whose subject is a source reload; `localSetup: false` leaves the project undecided, as a fresh
project is; `web()` serves the real JSON routes on a temporary listener.

Use `sourceCopy()` only when a smaller fixture cannot prove the result. If tests need the same source tree, share
one copy only if the tests do not modify it. Give each test separate settings and storage. If a test must change
the source tree, give it a separate copy.

## Lint rules for tests

Two rules in `lint/ultimate.ts` enforce the principles above.

- `ultimate/no-test-timeout` refuses each test timeout: a number or a `timeout` option on `it`, `test` or
  `describe`, and `testTimeout` in `vi.setConfig`. The rule has no exemption, and user approval cannot add one. Do
  not fix a slow test with a timeout or a skip. Make the test smaller, or move it to e2e if no fast test can prove
  it, and keep every assertion.
- `ultimate/no-real-wait-in-fast-tests` refuses a real wait or a real process in a fast test, for example a
  `child_process` or `execa` import, or a `setTimeout`. If a fast test or helper needs the real process, put a
  `fast-test-reason:` comment before it that says why. The rule then accepts it. Do not remove the check or move the
  call to make the rule pass.

## Targeted checks

Check the files you changed, not the whole repository. The whole-repository run belongs to the lander.

- `pnpm exec vp lint <paths>` is the cheapest check for a file you edited. One file takes about 5 seconds.
- `pnpm exec vp check --no-fmt <paths>` adds the type check. One file takes 4 to 9 seconds; one extension
  folder takes about 20; the whole repository takes about 38.
- Do not use a bare `tsc --noEmit` as type-check evidence. It fails on the type declarations of Pi's packages, not
  on our code. Use `vp check` or `pnpm check`.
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

Behavior that must not change needs a regression test that passes after the change. If the same test also runs
unchanged on the revision before the change, record that passing run too. A new test for behavior that the base
revision cannot run, for example because the interface changed, needs only the run after the change.

Before you submit a branch that changes source, mutate the change: run the mutation check on the lines the branch
changed, not on whole files, with incremental mode on. Fix each surviving mutant on a changed line, or state in the
commit message why it is equivalent and cannot die. The budget is five minutes. Skip the check when the branch changes
no source file.

The command names the changed line ranges, their tests, and `--ignoreStatic`:

```bash
pnpm test:mutation --mutate <changed line ranges> --testFiles <their test files> --ignoreStatic
```

A range is `file:start-end`, and several ranges are separated by commas. This command prints the ranges of a branch,
without test files:

```bash
git diff -U0 <base> <tip> -- '*.ts' '*.tsx' ':!**/test/**' ':!test/**' | awk '/^\+\+\+ b\//{f=substr($0,7)} /^@@/{split($3,a,","); s=substr(a[1],2); n=(a[2]==""?1:a[2]); if(n>0) printf "%s%s:%d-%d", (c++?",":""), f, s, s+n-1} END{print ""}'
```

A whole file holds code the branch did not change, so its survivors hide the result for the change, and the run is
slow: one whole-file run took 4 min 46 s with 71 survivors in unchanged code, and the same change as ranges took 9 s.
If a large new file passes the budget, run one file at a time; incremental mode keeps the finished results.

`--ignoreStatic` is required with this runner. A static mutant changes code that runs only when the module loads, such
as a module-level constant or a `const f = () => ...` definition. Vitest does not load the module again for each
mutant, so a static mutant survives with no covering test even when it breaks the code. With the flag, the report
shows it as `Ignored`. For each ignored static mutant on a changed line, name in the commit message the test that
asserts that value.

The test list is required. The Vitest config includes every fast test, and the test list is what keeps a run small.
`stryker.config.mjs` sets `vitest.related: false` because many tests reach the code through a fixture or the
extension harness instead of importing it; such a test takes a few seconds per mutant, so keep the targets to the
files the branch changed. A mutation run does not see a changed dependency, environment variable or snapshot:
when one of those changed, add `--force` to the command, so the current targets run again from no recorded result.

The mutation check runs only the fast suite. If a changed source file shows `no coverage` everywhere and only an e2e
test reaches it, the branch is missing its fast test. Write that test; do not skip the mutation check.

Record three results in the commit message: the failing run, the passing run, and the mutation summary. A branch
with no failing run has no evidence that its test checks the change.

## Time target

Target less than 10 seconds for each extension's fast suite. Run `pnpm test --run extensions/<name>/` three times
on the same machine, with no other suite active. Use the median elapsed time. Include setup and cleanup in that
time. If a suite reaches 10 seconds, look for slow fixtures, repeated server starts, and work that a smaller test
can replace. The target is a signal to investigate, not a requirement to land a change.
