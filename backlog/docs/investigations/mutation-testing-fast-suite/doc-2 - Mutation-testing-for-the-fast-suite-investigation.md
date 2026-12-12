---
id: doc-2
title: 'Mutation testing for the fast suite: investigation'
type: other
created_date: '2026-12-12T17:12:47Z'
updated_date: '2026-12-12T17:13:30Z'
---
Input for the refinement of a task that adds mutation testing to this repository. This document is research. It holds no decision and no scope. Refinement reads it, reads the sources it needs, and then decides the scope with the user.

Source conversation: #139463. Measured and read on 2026-12-12.

Related work: ULT-101, Reduce slow tests and full server starts in the fast suite, changes the cost and the shape of the same suite. The policy that task follows is `docs/testing.md`.

## The question

Three questions came up while the fast suite was being made faster:

1. Which unit tests actually protect behavior, and which only take time?
2. Which tests can be deleted or split without losing protection?
3. How do we run a check like that on this container, without making the fast suite slower?

Mutation testing answers all three. This document records how it works, how it would run here, and what it will not answer.

## What a mutant is

A mutant is a copy of the source with one small, deliberate change. A tool builds many mutants, runs the tests against each one, and records which mutants the tests notice.

The usual changes are those that a developer gets wrong: a condition inverted (`a < b` becomes `a >= b`), a boundary moved (`<` becomes `<=`), an arithmetic operator swapped, a returned value replaced, a statement deleted, a block removed, a string emptied, a logical operator changed (`&&` becomes `||`), a method call removed.

### Worked example from this repository

`lib/source-frames.ts` resolves bundled stack frames through their source maps. Four mutants of its 69 lines:

| Mutant | The change | A test notices it when |
| --- | --- | --- |
| Arithmetic | `column) - 1` becomes `column) + 1` | a test checks the exact column of a resolved frame |
| Conditional | `resolved[index] ?? match[0]` becomes `match[0]` | a test checks that a bundled frame became a source path |
| Logical | `position?.source && …` becomes `position?.source \|\| …` | a test checks a frame whose map has no source |
| Statement | `at = match.index + match[0].length` is deleted | a test checks text around two frames, or a suffix after the last one |

`test/source-frames.test.ts` holds 2 tests and takes 92 ms. If all four mutants die, those two tests carry that logic well. If a mutant survives, the tests read the resolved text without checking that part of it. That is the whole method: the survivor names the missing assertion.

### The five outcomes of a mutant

| Outcome | Meaning | What to do |
| --- | --- | --- |
| Killed | At least one test failed | The behavior is protected |
| Survived | Every test passed | A test ran the line and did not check it. Add one assertion, split a test, or accept it as equivalent |
| No coverage | No test ran the line | The code is not tested at all. Add a focused test if the behavior matters |
| Timeout | The tests did not finish in the limit | A hanging or too-slow test covers this code. Treat it as a test defect |
| Runtime error | The harness broke, not the code | A fixture problem. Fix the run, do not count the mutant |

Two mutants are special. An **equivalent mutant** changes the program in a way that nothing can observe, such as a reordered pair of independent statements. It can never die, and it is not a defect. A **static mutant** changes code that runs when the module is imported, so a test cannot kill it without a fresh process. Both lower the score without indicating a weak test.

## Mutation score, and why coverage is not enough

The mutation score is the killed mutants divided by all mutants that a test could kill. Killed plus survived plus no coverage is the denominator; equivalent and static mutants are excluded.

Coverage says a line ran. It does not say that a test would notice a change to the line. A 2025 paper accepted by IEEE Transactions on Software Engineering reports test suites with 100 percent line coverage and a 4 percent mutation score (Wang, Xu, Briand and Liu, "Mutation-Guided Unit Test Generation with a Large Language Model"). That gap is the reason to measure mutants.

A score below 100 percent is normal. Defensible reasons for a survivor are: the code is defensive and unreachable today, the mutant is equivalent, or the behavior needs a whole system to observe and belongs in the end-to-end suite.

## The tool

StrykerJS is the JavaScript and TypeScript mutation runner. Its Vitest plugin runs our own test files, with our own Vitest version, through a `stryker.config` file. The plugin sets four things on every run and does not let the config change them:

- it runs the tests in a single thread, because Stryker runs its own parallel workers;
- it stops a test run at the first failure, to save time;
- it disables coverage reporting, because Stryker does its own per-test coverage analysis;
- it records each test's location, for incremental runs.

Limits that matter to us: browser mode is not supported, and Vitest must run with threads.

A first config for one module:

```js
export default {
  testRunner: 'vitest',
  vitest: { configFile: 'vite.config.ts', related: true },
  mutate: ['lib/source-frames.ts'],
  reporters: ['clear-text', 'html', 'json'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  incremental: true,
  incrementalFile: 'reports/mutation/incremental.json',
  concurrency: 4,
  timeoutMS: 30000,
  thresholds: { high: 80, low: 60, break: null },
  ignorePatterns: ['backlog/**', 'reports/**', '.stryker-tmp/**'],
}
```

`reports/` and `.stryker-tmp/` go into `.gitignore`, and `pnpm check` must ignore them.

### The `related` trap in this repository

The Vitest plugin defaults to `related: true`, which runs only the tests that import the changed file, directly or through the import graph. That is fast and correct for `lib/` and for pure extensions.

It is wrong for the fast tests that talk to the code over HTTP or through a fixture. Those files do not import the unit under test; they start a server and post to an action. With `related: true`, Stryker would run no test, and every mutant would survive as a false alarm. For those modules, set `related: false`, or point `vitest.configFile` at a small config that includes only that module's test files.

## The strategy for this repository

Three run modes, and no fourth:

1. **Nightly, per module, on this container.** One module per night, `incremental` on. The result is a score per module and a list of survivors.
2. **Per branch, scoped to the change.** `--mutate` limited to the files the branch touched. This answers "do my tests check my change?" in minutes, on the modules the change touches. It is the only mode that could later become a landing pre-check.
3. **On purpose, when a module's tests are being refactored.** This is the mode that pays for ULT-101: it says which tests to delete, which to split, and which to leave alone.

Mutation never runs inside `pnpm test` and never inside the lander's test check. It is slower than the suite it checks.

### Order of modules

Highest risk first, and the modules that carry the behavior the user depends on:

1. `shared/protocol.ts` and the core of `server/`.
2. `extensions/conversations` and `extensions/lineage`, which carry conversation and branching behavior.
3. The pure helpers in `lib/` that everything uses, such as `lib/settings.ts`, `lib/entries.ts` and `lib/source-frames.ts`.
4. The remaining extensions, in order of the failures they have caused.

Do not mutate the browser UI (`web/`, `*.tsx` renderers). Mutation there measures pixel code, and the check for it is a screenshot, not a unit test.

### What each outcome does to the suite

| Outcome | Action | Effect on speed |
| --- | --- | --- |
| Survived, and another test kills the same mutants | Delete or merge this test | The suite loses that test's runtime |
| Survived, with no other killer | Add one assertion or one small test for the branch | Almost none, and the suite is stronger |
| Survived inside a 200-line scenario test | Split the test so the assertion that kills the mutant stands alone | None, and each failure names one behavior |
| No coverage on code that matters | Add one focused test at the cheapest level | Small |
| No coverage on code that a server test reaches | Move the check to a pure test, then re-mutate | Large: a server start leaves the file |
| Timeout | Fix the test or its fixture | Large |

The policy in `docs/testing.md` says an extension starts a full server at most once in its fast suite. Mutation testing is how that policy gets proved rather than assumed: move a behavior to a pure test, mutate the module, and check that the pure test kills the mutants the server test used to kill.

## The first pilot

Target: `lib/source-frames.ts` with `test/source-frames.test.ts`.

Why this module:

- its test file imports the module directly, so `related: true` works and every mutant runs the right test;
- the tests take 92 ms, so a full run is affordable on this container;
- the logic is real branching: a regular expression, a column offset, a fallback, and text reassembly;
- it is not scheduled for removal, unlike `lib/chapters.ts`, which ULT-95.3, Remove chapter storage, will delete.

Cost, by the runner's arithmetic: mutants times the covering test time, divided by the worker count. About 40 to 80 mutants for 69 lines of this kind of code, each run costing the 92 ms test file plus Vitest startup of about 1 to 2 s. With 4 workers that is roughly 1 minute.

Success for the pilot:

- a mutation score for the file, and a triaged list of every survivor: equivalent, weak assertion, or missing test;
- at least one concrete change to the tests, such as an added assertion that kills a named mutant;
- a measured run time, so the next module can be planned.

## How this makes the suite faster

It does not make a single test faster. It makes deletion and splitting safe, and those make the suite faster and better:

- a deleted test removes its whole runtime, not a share of it;
- a split test keeps every kill and shortens each test, which also shortens the timeout path when it fails;
- a behavior moved from a server test to a pure test removes a server start from the file, which is the largest single cost in the suite today;
- fewer and smaller tests mean a failure names one behavior, so a red run costs less to read.

The unit suite as measured on 2026-12-12 has room for all four moves: 24 tests are longer than 100 lines, 90 tests check more than 10 things, 52 files start a server while holding 464 tests, and the fast files call `until(...)` 656 times.

## What it will not answer

- A missing feature. A mutant only exists in code that was written. Mutation testing cannot find a behavior that nobody built.
- The look of the app. That is a screenshot.
- Behavior that needs a browser or a separate process. Those checks stay in the end-to-end suite.
- A shortcut for a slow build or a slow fixture. A slow setup dominates every mutant run, and it must be fixed first.

## The unit suite today

Measured on 2026-12-12 from the repository at `ulti-agent-main`, with every `e2e` folder excluded:

| Measure | Value |
| --- | --- |
| Fast test files | 246 |
| Fast tests | 1536 |
| Fast test lines | 52,523 |
| Median test | 19 lines, 3 assertions |
| 90th percentile test | 53 lines, 8 assertions |
| Tests over 100 lines | 24 |
| Tests over 10 assertions | 90 |
| Tests with no assertion | 11 |
| Files that start a full server | 52, holding 464 tests |
| `until(...)` calls in fast files | 656 |
| Duplicate test names across files | 1 pair |

Unit test lines per source line, for extensions over 300 source lines, is uneven: `claude-code` 2.30 and `watchdog` 1.32 at the top; `models` 0.01, `inbox` 0.07 and `prompt` 0.07 at the bottom; `info`, `secrets`, `self`, `telegram` and `web` have no fast test file at all.

## How to reproduce the baseline

Run these in the source repository at the commit under review:

```bash
# fast tests per file, with durations, from the cleanest full run of that day
pnpm test --run --reporter=verbose 2>&1 | sed 's/\x1b\[[0-9;]*m//g' > /tmp/fast-suite.txt
```

Then count, per file: `it(` occurrences, `expect(` occurrences, `until(` occurrences, and whether the file names `fauxServer`, `prepareFauxServer` or one of the shared server fixtures.

## Sources

- Wang, Xu, Briand and Liu, "Mutation-Guided Unit Test Generation with a Large Language Model", IEEE TSE, accepted 2025 and revised 2026: https://arxiv.org/abs/2506.02954. Reports suites at 100 percent coverage and 4 percent mutation score, and mutation feedback as the better guide for generated tests.
- StrykerJS, Vitest runner: https://stryker-mutator.io/docs/stryker-js/vitest-runner/. The plugin, its fixed Vitest options, and its limits.
- StrykerJS, configuration: https://stryker-mutator.io/docs/stryker-js/configuration/.
- StrykerJS, incremental mode: https://stryker-mutator.io/docs/stryker-js/incremental/.
- Meta Engineering, "LLMs are the key to mutation testing and better compliance", 2025: https://engineering.fb.com/2025/09/30/security/llms-are-the-key-to-mutation-testing-and-better-compliance/.
- xUnit Test Patterns, Eager Test and Assertion Roulette: http://xunitpatterns.com/.
- Google Testing Blog, Test Sizes: https://testing.googleblog.com/2010/12/test-sizes.html.

The paper and the Meta article were read as abstracts and summaries, not in full.

## Open questions for refinement

1. Which modules make the first three nightly runs, and in which order?
2. Does the branch-scoped run become a landing pre-check, and at what scope: every changed file, or only the modules with a measured score?
3. What score blocks a change, if any? A blocking threshold on a module that also has legitimate equivalents would fail without a defect.
4. Where do the reports live, and for how long? The HTML report is the readable one.
5. Does the pilot add the two dependencies now, or in a spike with a throwaway config?
