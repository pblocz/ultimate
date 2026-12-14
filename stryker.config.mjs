// Mutation testing with StrykerJS. A branch runs it from its own diff:
//   pnpm test:mutation --mutate lib/source-frames.ts --testFiles test/source-frames.test.ts
// The test list is required: the Vitest config includes every fast test, and a run without it would
// execute the whole suite for each mutant.
export default {
  testRunner: 'vitest',
  // pnpm keeps each package apart, so the default `@stryker-mutator/*` glob does not find the runner.
  plugins: ['@stryker-mutator/vitest-runner'],
  // Marks the contract text that Ultimate reads as Ignored: the core tier line and the extension event names.
  appendPlugins: ['./stryker-contract-ignorer.mjs'],
  ignorers: ['contract-text'],
  vitest: { configFile: 'vite.config.ts', related: false },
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
