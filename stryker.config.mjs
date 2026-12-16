// Mutation testing with StrykerJS. A branch runs it on the lines its own diff changes, not on whole files:
//   pnpm test:mutation:ranges <base> <tip>    prints the changed line ranges, as file:start-end
//   pnpm test:mutation --mutate <the ranges> --testFiles <their test files>
// For example:
//   pnpm test:mutation --mutate lib/source-frames.ts:10-24,lib/source-frames.ts:40-42 --testFiles test/source-frames.test.ts
// The test list is required: the Vitest config includes every fast test, and a run without it would
// execute the whole suite for each mutant.
export default {
  testRunner: 'vitest',
  // pnpm keeps each package apart, so the default `@stryker-mutator/*` glob does not find the runner.
  plugins: ['@stryker-mutator/vitest-runner'],
  // Marks the contract text that Ultimate reads as Ignored: the core tier line and the extension event names.
  appendPlugins: ['./stryker-contract-ignorer.mjs'],
  ignorers: ['contract-text'],
  // A static mutant (code that runs only when the module loads) survives with no covering test with this runner, so the
  // report shows it as Ignored.
  ignoreStatic: true,
  // By default Stryker adds `// @ts-nocheck` to every TypeScript and HTML file in its copy, and a test that reads a
  // file as text then fails to load. Vitest does not check types, so nothing needs the setting.
  disableTypeChecks: false,
  // The default pool is threads, and in a worker thread `vi.stubEnv('HOME', ...)` does not reach `os.homedir()`.
  vitest: { configFile: 'vite.config.ts', related: false, pool: 'forks' },
  mutate: [],
  testFiles: [],
  incremental: true,
  incrementalFile: 'reports/stryker-incremental.json',
  reporters: ['clear-text', 'json'],
  jsonReporter: { fileName: 'reports/mutation.json' },
  ignorePatterns: ['backlog/**', 'reports/**', '.stryker-tmp/**', 'tsconfig*.json'],
  concurrency: 4,
  timeoutMS: 30000,
  thresholds: { high: 80, low: 60, break: null },
}
