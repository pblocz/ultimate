# Make the coding workflow fit your project

Ultimate ships a coding workflow that works in any project. This page tells you how to make it specific to your project, and how to write the `AGENTS.md` that holds the specifics.

## What ships, and what is yours

The workflow is these files:

- The skills `coding-execution` and `coding-review` in `extensions/coding-workflow/skills/`.
- The skill `refine-task` and the agents `refinement-review` and `landing-audit` in `extensions/backlog/`.

They state each rule in generic terms. A rule that needs a command, an option, a path or a file pattern points to your project instructions, which are your project's `AGENTS.md`, or to your testing policy. The file does not name that command, because the same text goes to every project. Why: see [Text that works in any project](architecture/core-and-extensions.md#text-that-works-in-any-project).

The specifics are yours. Put them in the `AGENTS.md` of your project, or in a user overlay that adds to it. For a skill, put the specifics in `AGENTS.md`: a skill in your user scope replaces the shipped skill whole, but `AGENTS.md` adds to it. An agent definition overlay adds its body to the shipped instructions ([Overlays](subagents.md#overlays)).

## What your `AGENTS.md` supplies

Each row is a rule that the workflow states without a command. Your `AGENTS.md` gives the value.

| The workflow says                                                       | Your `AGENTS.md` names                                                                                                  |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Read the design documents, and check the design against its patterns.   | The pages that hold the design documents, and the page that names the patterns and the decision guides.                 |
| Put each lasting decision in the design documents.                      | Where each kind of decision goes.                                                                                       |
| Run the targeted checks for the paths you changed.                      | The check command, and the command that runs the tests for one folder or file.                                          |
| Follow the project's testing policy.                                    | The page that holds the policy, and the suites that your landing checks run.                                            |
| Mutate the changed lines and name their tests.                          | The mutation command, the option for ranges and for the test list, and the command that prints the changed line ranges. |
| Ignore static mutants.                                                  | The configuration setting or flag that does it.                                                                         |
| Keep the report folder and the incremental file.                        | Their paths, and when a run needs no recorded result.                                                                   |
| Triage each survivor by its status.                                     | The page that explains the statuses.                                                                                    |
| Record the mutation run, or `Mutation: not run, no repository command`. | Whether the project has a mutation command.                                                                             |
| Get a review before submit.                                             | Nothing, if you use the `reviewer` agent as shipped.                                                                    |
| Check the size: split work that spans three or more modules.            | What a module is in your project, the count when it is not three, and the type of a parent that groups work.            |

If your project has no mutation command, leave those rows out. The workflow then records `Mutation: not run, no repository command`. If your project has no landing checks, state which gates a branch runs before it reports success.

## How to write it

1. Name the commands that a rule needs, with their options, as one short paragraph or list for each rule. Name the options and file patterns there, not in a skill.
2. Link to the page that holds the policy. Keep the policy in one place, and link to it from `AGENTS.md`.
3. Keep installation facts out of a public file. A path of your machine or a tool of your container goes in the `AGENTS.md` of the installation.
4. Do not copy the skill text. Say only what is specific.

## An example

This is a shortened version of the paragraph in Ultimate's own `AGENTS.md` for the mutation check:

```text
- Mutation check: a branch that changes source runs it on the lines its own diff changes, as the fast test policy says.
  `pnpm test:mutation:ranges <base> <tip>` prints the changed line ranges. `pnpm test:mutation --mutate <ranges>
  --testFiles <their test files>` runs the check. `stryker.config.mjs` ignores static mutants and sets
  `vitest.related: false`. Add `--force` after a changed dependency, environment variable or snapshot. Keep `reports/`
  and its incremental file. The statuses and their dispositions are in docs/testing.md, "Read a mutation report".
```

The `coding-execution` skill says "run the project's mutation check on the changed line ranges". This paragraph tells the model which command that is. The policy page, [the fast test policy](testing.md), explains the report.
