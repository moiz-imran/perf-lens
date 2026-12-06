# Configuration Reference

PerfLens is configured in three ways:

1. A configuration file
2. Environment variables (API key only)
3. CLI options, which override the file for one run

## Configuration File

PerfLens finds the file with [cosmiconfig](https://github.com/cosmiconfig/cosmiconfig). It searches the current directory for a `perflens` field in `package.json`, `.perflensrc`, `.perflensrc.json`, `.perflensrc.yaml`, `.perflensrc.yml`, `.perflensrc.js` or `perflens.config.js`. Use `-c <path>` to load a file by path.

The schema is strict. An unknown field or a wrong type makes PerfLens print the errors and use the default configuration instead.

Every field is optional. This example shows all of them:

```javascript
// perflens.config.js
/** @type {import('perf-lens').PerflensConfig} */
export default {
  verbose: true,

  // Performance thresholds
  thresholds: {
    performance: 90, // Lighthouse score, 0-100
    fcp: 2000, // First Contentful Paint (ms)
    lcp: 2500, // Largest Contentful Paint (ms)
    fid: 100, // First Input Delay (ms)
    tbt: 200, // Total Blocking Time (ms)
    cls: 0.1, // Cumulative Layout Shift, 0-1
    speedIndex: 3000,
    tti: 3800, // Time to Interactive (ms)
  },

  // Bundle size thresholds. Sizes are strings with a kb, mb or gb unit.
  bundleThresholds: {
    maxInitialSize: '250kb',
    maxChunkSize: '50kb',
    maxAsyncChunks: 5,
    maxTotalSize: '1mb',
  },

  // Analysis configuration
  analysis: {
    targetDir: '.',
    maxFiles: 200,
    batchSize: 20,
    maxFileSize: 102400, // bytes (100KB)
    batchDelay: 1000, // ms
    include: ['**/*.{js,jsx,ts,tsx,vue,svelte,astro,css,scss,less,sass,html}'],
    ignore: ['**/generated/**'], // added to the default ignore list, not a replacement
  },

  // Lighthouse configuration
  lighthouse: {
    port: 3000, // omit to auto-detect
    mobileEmulation: true,
    throttling: {
      cpu: 4, // CPU slowdown multiplier
      network: 'fast3G', // slow3G | fast3G | 4G | none
    },
    timeout: 30000, // ms
    retries: 3, // Lighthouse attempts in total, 0-5 (0 means 3)
  },

  // Output configuration
  output: {
    format: 'html', // md | html | json
    directory: './reports',
    filename: 'performance-report',
    includeTimestamp: true,
  },

  // AI configuration. Anthropic is the only provider.
  ai: {
    provider: 'anthropic',
    model: 'claude-opus-5-5', // the default
    maxTokens: 16000, // output limit per API call
  },
};
```

The default ignore list covers `node_modules`, build output (`dist`, `build`, `.next` and others), minified and generated files, tests, `docs`, `examples`, config and lock files, editor folders and temporary folders. Entries in `analysis.ignore` add to it.

A `.perflensignore` file in the same directory as the config file also adds to it. Write one glob pattern per line. Lines that start with `#` are comments.

## Environment Variables

Only the Anthropic API key comes from the environment. If the config file sets `ai.apiKey`, PerfLens uses it and ignores the sources below. Otherwise PerfLens reads the first one that is set:

1. `PERF_LENS_ANTHROPIC_API_KEY`
2. `ANTHROPIC_API_KEY`
3. `~/.perf-lens/config.json`, which `perf-lens config set-key <key>` writes

```bash
export PERF_LENS_ANTHROPIC_API_KEY=your_key_here
```

PerfLens also loads a `.env` file from the current directory.

## CLI Options

| Option               | Description                              | Default                   |
| -------------------- | ---------------------------------------- | ------------------------- |
| `-c, --config`       | Path to config file                      | search                    |
| `-p, --port`         | Development server port                  | auto-detect               |
| `-t, --target`       | Target directory to scan                 | current directory         |
| `-f, --max-files`    | Maximum files to analyze                 | 200                       |
| `-b, --batch-size`   | Files per batch                          | 20                        |
| `-s, --max-size`     | Maximum file size (KB)                   | 100                       |
| `-d, --batch-delay`  | Delay between batches (ms)               | 1000                      |
| `-o, --output`       | Report output path                       | current directory         |
| `--format`           | Output format (md/html/json)             | md                        |
| `-m, --model`        | Model ID for this run                    | `ai.model`                |
| `--agent`            | Agent mode: the model reads the code     | off                       |
| `--fail-on`          | Exit 1 at or above this severity         | off                       |
| `--no-cache`         | Skip the analysis result cache           | cache on                  |
| `--mobile`           | Enable mobile emulation                  | on (`lighthouse` default) |
| `--cpu-throttle`     | CPU slowdown multiplier                  | 4                         |
| `--network-throttle` | Network throttle type                    | fast3G                    |
| `--timeout`          | Lighthouse timeout (ms)                  | 30000                     |
| `--retries`          | Lighthouse attempts in total (0 means 3) | 3                         |
| `--verbose`          | Verbose output                           | on (`verbose` default)    |
