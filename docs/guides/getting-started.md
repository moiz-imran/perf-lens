# Getting Started with PerfLens

## Prerequisites

- Node.js 22.19 or later on the 22.x line, or Node.js 24 or later
- Chrome, which Lighthouse uses
- A running development server
- An Anthropic API key. PerfLens supports only Anthropic.

## Installation

Install PerfLens as a dev dependency in your project:

```bash
npm install --save-dev perf-lens
# or
yarn add -D perf-lens
# or
pnpm add -D perf-lens
```

Add scripts to your `package.json`:

```json
{
  "scripts": {
    "analyze": "perf-lens scan",
    "analyze:html": "perf-lens scan --output reports/performance.html --format html",
    "analyze:md": "perf-lens scan --output reports/performance.md"
  }
}
```

Set your Anthropic API key:

```bash
# Using an environment variable
export PERF_LENS_ANTHROPIC_API_KEY=your_key_here

# Or save it with the CLI (written to ~/.perf-lens/config.json)
perf-lens config set-key YOUR_API_KEY
```

## Basic Usage

1. Go to your project:

```bash
cd your-project
```

2. Start your development server:

```bash
npm run dev
```

3. Run PerfLens:

```bash
perf-lens scan
```

PerfLens will:

1. Find your development server port (from `package.json` scripts or common ports), or ask for it
2. Run a Lighthouse performance audit
3. Send your code and the Lighthouse results to Claude
4. Write a report

## Configuration

Create a configuration file:

```bash
touch perflens.config.js
```

Add your configuration:

```javascript
export default {
  thresholds: {
    performance: 90,
    fcp: 2000,
    lcp: 2500,
  },
  analysis: {
    targetDir: 'src',
  },
};
```

See the [Configuration Reference](../configuration/README.md) for all options.

## Generating Reports

Generate a Markdown report:

```bash
perf-lens scan --output report.md
```

Generate an HTML report:

```bash
perf-lens scan --output report.html --format html
```

By default the file name gets a timestamp, for example `report-2026-12-06T10-00-00-000Z.md`. Set `output.includeTimestamp` to `false` to keep the exact name.

## Next Steps

- [Configuration Reference](../configuration/README.md)
- [API Documentation](../api/README.md)
