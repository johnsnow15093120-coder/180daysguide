# Tests

Automated tests live inside `/source` so they can resolve the project's
`node_modules` (Vitest, Playwright) via normal Node module resolution:

- **Unit tests** — `source/src/**/*.test.ts` (rocket XP/level/rank math,
  launch-stage naming, quick-capture parsing). Run with:

  ```
  cd source && npm test
  ```

- **End-to-end tests** — `source/e2e/*.mjs`, driven with Playwright against
  a production build (`npm run build && npm run preview`), exercising the
  full onboarding → mission creation → task completion → cinematic launch →
  mission success → undo → quick capture → command palette → history/stats →
  reload-persists flow against a real Chromium instance with console-error
  assertions. Run with:

  ```
  cd source
  npm run build
  npx vite preview --port 4173 --strictPort &
  node e2e/e2e-core-loop.mjs
  node e2e/e2e-full-flow.mjs
  ```

Both suites were run as part of this delivery; see the root `README.md`
"Test Status" section for the latest results.
