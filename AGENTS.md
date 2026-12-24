# AGENTS.md

## What this is

PerfLens (`perf-lens` on npm) is a Node.js CLI that runs a Lighthouse audit on a running frontend app, then uses Claude (Anthropic API only) to find the code that causes the problems and propose fixes. It has a batch scan mode and an agent mode (`--agent`) where the model reads the codebase through tools. Reports are Markdown, HTML or JSON.

## Layout

| Path                                                | What it holds                                                                             |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `src/cli.ts`                                        | CLI entry point (commander). Built to `dist/cli.js`, the `perf-lens` bin.                 |
| `src/index.ts`                                      | Library entry (`main`). Exports only `loadConfig` and the `PerflensConfig` type.          |
| `src/cli/commands/`                                 | `scan` and `config` commands.                                                             |
| `src/ai/client.ts`                                  | Anthropic client. The only place for model defaults (`DEFAULT_MODEL`).                    |
| `src/ai/schema.ts`                                  | Zod finding schema used by both modes.                                                    |
| `src/ai/agent.ts`                                   | Agent mode: tool loop, sandboxed to the target directory.                                 |
| `src/ai/cache.ts`                                   | Result cache (`.perflens-cache.json`) and `PROMPT_VERSION`.                               |
| `src/ai/cost.ts`                                    | Price table and token/cost tracking.                                                      |
| `src/prompts/templates/`                            | Prompt text files. `npm run build` copies them to `dist/prompts/`.                        |
| `src/utils/`                                        | Config loading (`config.ts`), Lighthouse (`lighthouse.ts`), code analysis, report output. |
| `src/utils/reportEvidence.ts`                       | Lighthouse summary for the HTML report and the finding-to-audit links.                    |
| `src/utils/__fixtures__/sample-report.json`         | Sample report data: a real slow-app Lighthouse summary, hand-written findings.            |
| `scripts/`                                          | Dev scripts. `render-sample-report.ts` renders the sample report. Not in the npm package. |
| `src/types/`                                        | Config and shared types.                                                                  |
| `docs/`                                             | Configuration, API and getting-started docs.                                              |
| `examples/config-examples/`, `examples/with-react/` | Usage examples.                                                                           |
| `examples/slow-app/`                                | Eval fixture with deliberate performance problems. Has its own `AGENTS.md`.               |
| `eval/`                                             | Eval harness: matcher, report script, runner. Not in the npm package.                     |
| `.github/workflows/`                                | `ci.yml` (checks), `pr-title.yml`, `release.yml` (release-please, npm stage publish).     |

## Commands

Node 22.19 or later on the 22.x line, or Node 24 or later (`engines` in `package.json`). npm is the package manager.

| Task                                        | Command                                                                                                         |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Install                                     | `npm ci`                                                                                                        |
| Build                                       | `npm run build` (clean, `tsc`, copy prompt templates)                                                           |
| Test                                        | `npm test` (vitest, all `*.test.ts` under `src/` and `eval/`)                                                   |
| Lint                                        | `npm run lint`                                                                                                  |
| Format check                                | `npm run format:check` (`npm run format` to fix)                                                                |
| Typecheck                                   | `npm run typecheck` (`src/`, then `eval/` via `eval/tsconfig.json`)                                             |
| CLI help, no key needed                     | `npm start -- --help` or `node dist/cli.js scan --help`                                                         |
| Render the sample HTML report, no API call  | `npm run report:sample [out.html]` (default `performance-report-sample.html`)                                   |
| Score saved eval results, no API call       | `npx tsx eval/report.ts examples/slow-app/expected.json eval/sample-result.json`                                |
| Lighthouse only on the fixture, no API call | serve the fixture (see `examples/slow-app/AGENTS.md`), then `npx tsx eval/lighthouse.ts`                        |
| Real scan                                   | `perf-lens scan` / `npm start -- scan`. **Owner only: paid Anthropic API call, needs a key and a running app.** |
| Full eval                                   | `bash eval/run.sh`. **Owner only: six paid Anthropic API runs.**                                                |

The API key comes from `PERF_LENS_ANTHROPIC_API_KEY`, then `ANTHROPIC_API_KEY`, then `~/.perf-lens/config.json`.

## Conventions

- TypeScript, `strict`, target ES2020. ES modules (`"type": "module"`, NodeNext resolution).
- Relative imports end in `.js` even from `.ts` files (`import { x } from './cost.js'`).
- oxfmt (`.oxfmtrc.json`): single quotes, semicolons, width 100, `trailingComma: es5`, `arrowParens: avoid`.
- camelCase files and functions, PascalCase types, UPPER_SNAKE_CASE constants.
- Tests sit next to the code as `*.test.ts` and use vitest.
- Config is validated with zod in `src/utils/config.ts`. A new config field needs the type in `src/types/config.ts` and the schema entry.
- Anthropic is the only AI provider.
- Commit messages follow Conventional Commits (`feat:`, `fix(scope):`, `refactor(scope):`, `docs(readme):`, `chore(deps):`). PR titles too: the squash commit takes the PR title, and release-please reads it to pick the next version. `fix:` releases a patch, `feat:` a minor version, and `feat!:` or a `BREAKING CHANGE:` footer a major version. Other types start no release. CI (`.github/workflows/pr-title.yml`) fails a PR whose title is not a Conventional Commit.
- The husky pre-commit hook runs `npm run lint` and `npm run format:check`.

## Rules

- Do not run `perf-lens scan` against the real API or `bash eval/run.sh`. Both make paid calls. Only the owner runs them.
- Do not edit `private_docs/`, and do not link to it or describe it. It is private and gitignored.
- Do not edit `CHANGELOG.md` or bump `version` in `package.json` or `package-lock.json`. The release PR from release-please updates them. Merging it tags the version, publishes the GitHub release and stages the version on npm with provenance. It goes live when the maintainer approves it on npm with 2FA.
- Do not publish to npm or push to `main`. Release is automated and owner-controlled.
- Do not commit secrets. `.env` files and `~/.perf-lens/config.json` hold API keys.
- Do not edit `dist/`. It is build output.
- The sample report findings are hand-written. Never present them as model output.
- Keep `FindingSchema` in `src/ai/schema.ts` stable. Both modes, the JSON report and `eval/` depend on it.
- Keep model IDs and defaults in `src/ai/client.ts`. Prices go in `src/ai/cost.ts` with a test.
- Bump `PROMPT_VERSION` in `src/ai/cache.ts` when a prompt changes in a way that should invalidate cached results.
- Do not add runtime dependencies for eval or fixture needs. `eval/` and `examples/` stay out of the package (`files` in `package.json`).
- The JSON report must never contain the config. It can hold the API key.

## Verify a change

Run these, which match CI (`.github/workflows/ci.yml`):

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

If you changed `package.json` or anything that affects the package contents, also run `npm pack --dry-run` and check that `eval/` and `examples/` are not listed.

If you changed `eval/` or `examples/slow-app/expected.json`, run the no-cost report command above and check the table.

## More docs

- `README.md`: usage, CLI reference, configuration, the Evaluation section.
- `CONTRIBUTING.md`: contribution flow and commit message rules.
- `docs/configuration/README.md`: every config option.
- `docs/api/README.md`: programmatic API.
- `docs/guides/getting-started.md`: first scan walkthrough.
- `examples/slow-app/README.md`: the planted problems.
