# AGENTS.md: examples/slow-app

This is the eval fixture. It is slow on purpose. The root `AGENTS.md` rules also apply here.

## Rules

- Do not fix the performance problems in this app. They are the test data for the PerfLens eval.
- If you change any file here, update `expected.json` in the same change. Line numbers in it must match the files exactly, after Prettier.
- `README.md` lists the problems with their lines. Keep it in step with `expected.json`.
- The 2 decoys in `expected.json` must stay cheap. Do not make them slow.
- Keep dependencies to this app's own `package.json`. Never add them to the root package.

## Commands

Run from this directory. It has its own `node_modules`. The lockfile is committed, so builds are reproducible.

| Task    | Command                                                     |
| ------- | ----------------------------------------------------------- |
| Install | `npm ci`                                                    |
| Build   | `npm run build` (Vite, output in `dist/`, with source maps) |
| Serve   | `npm run serve` (production build on http://localhost:4173) |

With the app served, `npx tsx eval/lighthouse.ts` from the repo root prints the Lighthouse score and failing audits at PerfLens's default mobile settings. It makes no API call. The score should stay between about 44 and 52, and each planted problem should appear in its audit.

## Verify a change

1. `npm run build`, then `npm run serve`.
2. From the repo root: `npx tsx eval/lighthouse.ts`. Check the score and that every audit in `expected.json` still fails.
3. From the repo root: `npm run format:check` and `npx tsx eval/report.ts examples/slow-app/expected.json eval/sample-result.json`.
