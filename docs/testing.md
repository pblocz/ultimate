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

Three shapes come back in many tasks:

- **Prove a removal with a search.** A criterion that a name, a rule or a part is gone is checked by a `grep` over the
  code and the docs that prints nothing.
- **Guard a fixture before it waits.** A fixture that needs a precondition, such as a document on a conversation,
  asserts it before it waits. A later change then fails with a message that names the missing part, not with a
  timeout (ULT-76).
- **Compose the real facets for a contract between extensions.** To prove that each owner registers its part in the
  agreed place and order, render or install the real facets in one fast test, with one owner left out when the test
  is about its absence (ULT-80).

Behavior that must not change needs a regression test that passes after the change. If the same test also runs
unchanged on the revision before the change, record that passing run too. A new test for behavior that the base
revision cannot run, for example because the interface changed, needs only the run after the change.

Before you submit a branch that changes source, mutate the change: run the mutation check on the lines the branch
changed, not on whole files, with incremental mode on. Fix each surviving mutant on a changed line, or state in the
commit message why it is equivalent and cannot die. The budget is five minutes. Skip the check when the branch changes
no source file.

The command names the changed line ranges and their tests:

```bash
pnpm test:mutation --mutate <changed line ranges> --testFiles <their test files>
```

A range is `file:start-end`, and several ranges are separated by commas. This command prints the ranges of a branch,
for the `.ts` and `.tsx` source files outside `test/` folders. The tip is `HEAD` when you leave it out:

```bash
pnpm test:mutation:ranges <base> <tip>
```

A whole file holds code the branch did not change, so its survivors hide the result for the change, and the run is
slow: one whole-file run took 4 min 46 s with 71 survivors in unchanged code, and the same change as ranges took 9 s.
If a large new file passes the budget, run one file at a time; incremental mode keeps the finished results.

`stryker.config.mjs` sets `ignoreStatic: true`, and this runner needs it. A static mutant changes code that runs only
when the module loads, such as a module-level constant or a `const f = () => ...` definition. Vitest does not load the
module again for each mutant, so a static mutant survives with no covering test even when it breaks the code. With the
setting, the report shows it as `Ignored`. For each ignored static mutant on a changed line, name in the commit
message the test that asserts that value.

`stryker.config.mjs` sets two more options, so that a branch run and the nightly run behave in the same way:

- `vitest.pool: 'forks'`. The runner's default pool is threads. In a worker thread, a test's `vi.stubEnv('HOME', ...)`
  does not reach `os.homedir()`, so tests that rely on it fail, and a test can write to the real home folder before
  it fails. With `forks` the same tests pass, and the coverage is the same.
- `disableTypeChecks: false`. By default Stryker adds `// @ts-nocheck` to every TypeScript and HTML file in its copy,
  and a test that reads `web/index.html` as text then fails to load. Vitest does not check types, so nothing needs
  the default.

The test list is required. The Vitest config includes every fast test, and the test list is what keeps a run small.
`stryker.config.mjs` sets `vitest.related: false` because many tests reach the code through a fixture or the
extension harness instead of importing it; such a test takes a few seconds per mutant, so keep the targets to the
files the branch changed. A mutation run does not see a changed dependency, environment variable or snapshot:
when one of those changed, add `--force` to the command, so the current targets run again from no recorded result.

The contract-text ignore plugin in `stryker-contract-ignorer.mjs` marks the text that Ultimate reads from extension
contract files as `Ignored`: the core tier lines of `extensions/*/api.ts` and the event names of the exported
`defineEvent` calls in `extensions/*/refs.ts`. The readers in `shared/extension-api.ts` and `lib/api-files.ts`
therefore stay free of Stryker's generated `stryMutAct`/`stryCov` code. The core event names in `shared/events.ts`
stay mutable, because that file declares `defineEvent` itself instead of importing it.

Two pitfalls of the runner. First, a mutated `api.ts` or `refs.ts` changes text that Ultimate reads (the core
tier line, the summary comment and the event names), and the contract-text ignore plugin above covers part of it.
Second, a run that `timeout` stops saves its partial results only on one `SIGINT`. Start
`node_modules/.bin/stryker` directly, not through `pnpm exec`, and use `timeout --foreground`. A second signal while
Stryker saves makes it exit with nothing saved (`Forced exit. Received signal again while shutting down.`).

The mutation check runs only the fast suite. If a changed source file shows `no coverage` everywhere and only an e2e
test reaches it, the branch is missing its fast test. Write that test; do not skip the mutation check.

Record three results in the commit message: the failing run, the passing run, and the mutation summary. A branch
with no failing run has no evidence that its test checks the change. Read and triage the report as
[Read a mutation report](#read-a-mutation-report) says.

## Read a mutation report

A mutant is one small change that Stryker makes in a source file: an operator, a condition, a literal, or a removed
call. Stryker then runs the tests that cover that code. If a test fails, the test detected the change and the mutant
is killed. If no test fails, the suite does not check that behavior. Line coverage does not show this: a test can run
a line and check nothing about its result.

### Each status and what to do

| Status                         | What it means                                                                                                                                                                          | What to do                                                                                                                                                                                                                               |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Killed`                       | A test failed with the mutant.                                                                                                                                                         | Nothing. The behavior is protected.                                                                                                                                                                                                      |
| `Survived`                     | Tests ran the mutated code, and all of them passed.                                                                                                                                    | Add an assertion, split a test so that one check stands alone, or delete a duplicate test. Fix it; do not explain it, unless it is equivalent.                                                                                           |
| `NoCoverage`                   | No test ran the mutated code.                                                                                                                                                          | First check that the test list of the run includes the tests that reach the code. Then add the cheapest focused test, or move a check from a server test to a pure test. If only an e2e test reaches the code, the fast test is missing. |
| `Timeout`                      | The tests did not end in time with the mutant. It counts as detected, but apart from `Killed`.                                                                                         | Find the cause: the mutant made a loop or a wait endless, the test is slow, or the machine was busy. Record which one.                                                                                                                   |
| `Ignored`                      | The configuration excluded the mutant: a static mutant with `ignoreStatic: true`, a `// Stryker disable` comment, or the contract-text ignore plugin (`stryker-contract-ignorer.mjs`). | Name the rule. For a static mutant on a changed line, name the test that asserts that value.                                                                                                                                             |
| `RuntimeError`, `CompileError` | The mutant broke the run itself. It is not in the score.                                                                                                                               | The run is not valid. Fix the run and run it again.                                                                                                                                                                                      |

The score is the share of detected mutants (`Killed` and `Timeout`) among all valid mutants. The covered score leaves
out `NoCoverage`. A score is a signal for where to look. It is not a target.

### Equivalent mutants

An equivalent mutant changes the code but not its behavior, so no test can detect it. For example, `a < b ? b : a`
and `a <= b ? b : a` return the same value. An equivalent mutant is the only survivor that you can accept, and you
must state the reason.

Before you call a survivor equivalent, or call the result wrong, apply that exact mutant by hand and run its tests.
Take the file, the line, the column and the replacement from the report. One line often holds several mutants. An
edit that changes more than the reported mutant proves nothing about that mutant: on 2026-12-14 a hand edit that
replaced a whole `||` condition with `false` failed its test, but the three reported survivors on that line each
changed one operand, and each passed all tests.

Record an accepted equivalent mutant where the next run can see it:

- In a branch, state it in the commit message with its reason.
- In code that a later run mutates again, add a comment that names the mutator and the reason, for example
  `// Stryker disable next-line EqualityOperator: <= returns the same value as <`. The mutant then shows as
  `Ignored` with that reason, and nobody triages it again.

Behavior that the task puts in its non-goals is out of scope. Report it as out of scope; do not accept it as an
equivalent mutant.

### A branch report and a module report

In a branch report, only the mutants on the changed lines count. Give each `Survived` and `NoCoverage` mutant on a
changed line a disposition from the table above.

A module report covers whole files, for example from a run over a module or the whole source tree. It holds many
mutants, and most of them are in code that no current change touches. Work on it in this order:

1. `Survived` mutants. A test already runs the code, so one assertion often kills several of them.
2. `NoCoverage` mutants in code that matters to the user. One focused test often covers many of them.
3. `Timeout` mutants, because they can show a slow or a fragile test.

With `--disableBail`, the report also names every test that kills each mutant. A test that kills no mutant checks
nothing that another test does not check. Delete it, or merge it into the test that kills the same mutants.

A run that stops before its end keeps a partial report. Stryker records `NoCoverage` right after its first test run,
without a test run for each mutant, so a partial report holds those first. A mutant that still waits for its test
run is not in the report. So a file that shows only `NoCoverage` can still have covered mutants that wait.

## Time target

Target less than 10 seconds for each extension's fast suite. Run `pnpm test --run extensions/<name>/` three times
on the same machine, with no other suite active. Use the median elapsed time. Include setup and cleanup in that
time. If a suite reaches 10 seconds, look for slow fixtures, repeated server starts, and work that a smaller test
can replace. The target is a signal to investigate, not a requirement to land a change.
