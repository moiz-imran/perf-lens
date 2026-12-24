# PerfLens 🔍

PerfLens is a Node.js CLI that runs Lighthouse on your running frontend app, then uses Claude to find the source code behind each problem and propose a fix.

**Lighthouse finds the slow pages. PerfLens finds the slow code.**

[![CI](https://github.com/moiz-imran/perf-lens/actions/workflows/ci.yml/badge.svg)](https://github.com/moiz-imran/perf-lens/actions/workflows/ci.yml)
[![npm version](https://badge.fury.io/js/perf-lens.svg)](https://badge.fury.io/js/perf-lens)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node Version](https://img.shields.io/node/v/perf-lens)](https://nodejs.org)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/moiz-imran/perf-lens/badge)](https://scorecard.dev/viewer/?uri=github.com/moiz-imran/perf-lens)

![perf-lens HTML report](https://raw.githubusercontent.com/moiz-imran/perf-lens/main/docs/report.png)

PerfLens runs Lighthouse against your dev server, then puts Claude to work on your _source code_ with those results as evidence. The report reads like a code review: "this `useEffect` in `ProductGrid.tsx:47` refetches on every render," with severity, impact, and corrected code for each finding. Every file/line location is checked against the actual file before it reaches the report, and `--fail-on critical` turns the scan into a CI gate.

## Installation

```bash
npm install --save-dev perf-lens
# or globally
npm install -g perf-lens
```

Requires Node.js 22.19 or later on the 22.x line, or Node.js 24 or later, and Chrome (for Lighthouse).

## Quick start

1. Set your Anthropic API key (one of):

```bash
perf-lens config set-key YOUR_API_KEY
# or
export ANTHROPIC_API_KEY=YOUR_API_KEY
```

2. Start your dev server, then run a scan from your project root:

```bash
perf-lens scan
```

PerfLens auto-detects the dev server port (from `package.json` scripts or common ports), runs Lighthouse, analyzes your code, and writes `performance-report-<timestamp>.md` in the current directory.

3. Try agent mode:

```bash
perf-lens scan --agent
```

### CI gate

Fail the pipeline when serious issues appear:

```bash
perf-lens scan --fail-on critical   # exit 1 if any critical finding
perf-lens scan --fail-on warning    # exit 1 on critical or warning
```

## CLI reference

```
perf-lens scan [options]

  -c, --config <path>          Path to config file
  -p, --port <number>          Development server port
  -t, --target <directory>     Directory to scan (default: current directory)
  -f, --max-files <number>     Maximum number of files to analyze
  -b, --batch-size <number>    Files per batch
  -s, --max-size <number>      Maximum file size in KB
  -d, --batch-delay <number>   Delay between batches (ms)
  -o, --output <path>          Report output path
  --format <type>              Output format: md, html or json
  -m, --model <id>             Anthropic model ID for this run (overrides ai.model)
  --agent                      Agentic analysis (model investigates via tools)
  --fail-on <severity>         Exit 1 if findings at/above severity exist (CI gate)
  --no-cache                   Skip the analysis result cache
  --mobile                     Mobile emulation for Lighthouse
  --cpu-throttle <number>      CPU throttle multiplier
  --network-throttle <type>    slow3G | fast3G | 4G | none
  --timeout <number>           Lighthouse timeout (ms)
  --retries <number>           Lighthouse attempts in total (default 3, 0 also means 3)
  --verbose                    Verbose output

perf-lens config set-key <key>   Save your Anthropic API key
perf-lens config get-key         Show the configured key (masked)
```

## Configuration

PerfLens loads config via [cosmiconfig](https://github.com/cosmiconfig/cosmiconfig): `.perflensrc`, `.perflensrc.json|yaml|js`, `perflens.config.js`, or a `perflens` field in `package.json`.

```js
// perflens.config.js
export default {
  ai: {
    model: 'claude-opus-5-5', // default; use 'claude-haiku-5-5' for cheaper scans
    maxTokens: 16000,
  },
  thresholds: {
    performance: 90,
    lcp: 2500,
    cls: 0.1,
  },
  analysis: {
    targetDir: '.',
    maxFiles: 200,
    batchSize: 20,
    ignore: ['**/generated/**'],
  },
  lighthouse: {
    mobileEmulation: true,
    throttling: { cpu: 4, network: 'fast3G' },
  },
  output: {
    format: 'html',
    directory: './reports',
  },
};
```

A `.perflensignore` file next to the config file is also read: one glob pattern per line, `#` for comments. Entries in `analysis.ignore` and `.perflensignore` add to the default ignore list (`node_modules`, `dist`, tests, config files and more). They do not replace it.

### Model selection

The default model is `claude-opus-5-5` (deepest analysis, $4 / $20 per million input/output tokens). For faster and much cheaper scans set `ai.model` to `claude-haiku-5-5` ($0.10 / $0.50, or $0.50 / $2.50 for a prompt above 100K tokens), or pass `--model claude-haiku-5-5` for one run. `claude-sonnet-5-5` ($2 / $10) sits in between. Cost is printed after every scan so you can decide with real numbers.

### API key resolution

`ai.apiKey` in the config file, if set, wins over everything else. Without it: `PERF_LENS_ANTHROPIC_API_KEY` → `ANTHROPIC_API_KEY` → `~/.perf-lens/config.json` (written by `config set-key`).

## Reports

- **Markdown** — metrics summary, Lighthouse insights, and findings grouped by severity (🚨 critical / ⚠️ warning / 💡 suggestion), each with description, impact, solution, and a corrected code example.
- **HTML** — one self-contained file with no network requests. It shows the score and core metrics with their thresholds, a fix-first list, and each finding with the Lighthouse audits that name its files (or a source-only label). Findings filter by severity and file. It has light and dark themes and a print style. Run `npm run report:sample` in a clone to render a sample.
- **JSON** (`--format json`) — findings, mode, model and token usage with cost, for scripts and the eval harness. The config is left out because it can hold the API key.

## How it works

Two analysis modes share the same finding schema and report pipeline:

**Scan mode (default)** — files are prioritized, batched, and sent to Claude with the Lighthouse context. Findings come back through [structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) (a zod schema enforced by the API), so results are typed and validated rather than scraped out of prose. Every reported file/line location is verified against the actual file before it reaches the report.

**Agent mode (`--agent`)** — instead of being handed files, the model investigates the codebase itself through a hand-rolled tool-use loop (`list_files`, `read_file`, `grep`), forms hypotheses from the Lighthouse data, reads the relevant code, and submits findings via a final `report_findings` tool call. Tool access is sandboxed to the target directory.

Under the hood:

- **Structured outputs** via `messages.parse()` + zod — schema-guaranteed JSON findings
- **Agentic tool use** — multi-turn investigation loop with strict tool schemas, ending in a `report_findings` call
- **Prompt caching** — the stable system prefix (expert prompt + Lighthouse context) is cached across batch calls
- **Result caching** — unchanged file batches are never re-analyzed (`.perflens-cache.json`, content-hash keyed)
- **Cost tracking** — every scan ends with a token + estimated cost summary

### Known limits

- Lighthouse audits one page: `http://localhost:<port>/`. Other routes are not measured.
- It needs a running dev or preview server, Chrome, and an Anthropic API key. Every scan is a paid API call.
- Anthropic is the only AI provider.
- Results change between runs, more so in agent mode (see [Evaluation](#evaluation)). Findings are suggestions to review, not verified fixes.
- Scan mode skips files over 100KB by default (`--max-size`). Agent mode stops after 25 turns.
- In agent mode, ignore patterns filter `list_files` and `grep`, but `read_file` can still open an ignored file if the model names its path.

## Evaluation

PerfLens is measured against [`examples/slow-app`](examples/slow-app), a small React + Vite shop page with known problems.

**Method**

1. The fixture is served as a production build. With PerfLens's default mobile settings (4x CPU, fast 3G, simulated throttling) Lighthouse scored it between 44 and 52 out of 100 across runs.
2. It has 7 planted problems that Lighthouse reports: a lazy, oversized LCP image, a render-blocking stylesheet, a render-blocking script, a full lodash import, a late promo image without dimensions, a long startup task and a `@font-face` without `font-display`. It also has 2 decoys: code that looks slow but costs microseconds.
3. [`expected.json`](examples/slow-app/expected.json) lists each problem's file, line range and Lighthouse audits.
4. Each run scans the fixture with `--format json`. A finding counts for a problem when its file is the same and its line range overlaps. A finding that overlaps several problems counts only for the one it overlaps most (a tie goes to the problem listed first), even when that problem is already found. Several findings on one problem count once. Findings on a decoy and findings that match nothing are counted separately.
5. Both modes (batch scan, `--agent`) run on Haiku 5.5, Sonnet 5.5 and Opus 5.5, so six runs in total.
6. Each model runs at its default effort: `medium` for Haiku 5.5 and Opus 5.5, `high` for Sonnet 5.5. PerfLens sets no effort. So a difference between models is partly a difference in effort.

**Results**

Measured on 2026-12-06 with PerfLens 3.0.0 and `@anthropic-ai/sdk` 1.17. Each row is one run.

| Mode  | Model             | Found | Missed                                         | Decoy hits | Unmatched | Cost  |
| ----- | ----------------- | ----- | ---------------------------------------------- | ---------- | --------- | ----- |
| scan  | claude-haiku-5-5  | 7 / 7 | –                                              | 0          | 1         | $0.02 |
| scan  | claude-sonnet-5-5 | 7 / 7 | –                                              | 0          | 1         | $0.37 |
| scan  | claude-opus-5-5   | 7 / 7 | –                                              | 0          | 3         | $0.99 |
| agent | claude-haiku-5-5  | 6 / 7 | `font-no-display`                              | 0          | 0         | $0.02 |
| agent | claude-sonnet-5-5 | 6 / 7 | `render-blocking-script`                       | 1          | 0         | $0.40 |
| agent | claude-opus-5-5   | 5 / 7 | `render-blocking-script`, `lodash-full-import` | 0          | 0         | $0.91 |

Every batch scan found all 7 problems. The agent runs missed 1 or 2, and one agent run flagged a decoy. Results change between runs: an earlier Haiku agent run on the same day found 5 of 7, not 6. Treat one run per row as a sample, not an average.

**Run it yourself.** `bash eval/run.sh` builds and serves the fixture, makes the six billed runs and prints the scored table. Results go to `eval/results/`. To score saved results without any API call, run `npx tsx eval/report.ts examples/slow-app/expected.json <result.json>...`. To see the fixture's Lighthouse result alone, serve it and run `npx tsx eval/lighthouse.ts`.

**Measured cost: $2.71 for all six runs.** Each run made 6 or 7 calls and returned 22K to 38K output tokens. Batch scans sent about 21K uncached input tokens and agent runs 71K to 81K, with prompt caching on the rest. The worst case is an Opus agent run that uses all 25 turns at the 16K output limit, which costs about $8 in output tokens alone.

## FAQ

**Why not just hand my Lighthouse report to Claude Code or Cursor?**
For a one-off investigation, do exactly that. It works, and it's the same idea this tool is built on. PerfLens exists for the runs after the first one. A fresh agent explores differently every time and produces different findings in different formats, which makes it a flaky CI check. PerfLens pins that down: schema-enforced structured output, every reported file/line verified before it hits the report, content-hash caching so unchanged code produces identical results instead of a re-roll, severity-based exit codes for gating, and per-scan cost you can see. Build that layer around your own agent pipeline and you also own the glue code, the prompt drift, and the pager.

**How is this different from Lighthouse alone?**
Lighthouse measures and points at _resources_ (bundles, requests, images). PerfLens continues the investigation into the _code_ that produced them, and proposes the fix.

**What does a scan cost?**
You bring your own Anthropic API key and pay per scan; there's no service in the middle. Exact token usage and estimated cost are printed after every scan. In scan mode, result caching means re-scans only pay for changed files, and you can set `ai.model` to `claude-haiku-5-5` for cheap scans.

**Where does my code go?**
Directly to the Anthropic API, nowhere else. In agent mode, the model's file access is sandboxed to the target directory. Use `.perflensignore` to exclude anything you don't want analyzed. In agent mode this is not a hard boundary (see [Known limits](#known-limits)).

## Development

AI coding agents should read [`AGENTS.md`](AGENTS.md) first.

```bash
npm ci
npm run lint
npm run format:check
npm run typecheck
npm test               # vitest
npm run build          # tsc + prompt templates
npm run report:sample  # render a sample HTML report, no API call
```

Releases are automated with release-please. Merging its release PR tags the version and stages it on npm with provenance. It goes live after the maintainer approves it on npm.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) to send a change. Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

MIT © Moiz Imran
