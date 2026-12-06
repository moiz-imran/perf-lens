# API Reference

PerfLens is a command-line tool. Run it with `perf-lens scan`, and read the [Configuration Reference](../configuration/README.md) for its options.

The package exports only two things, for working with config files: `loadConfig` and the `PerflensConfig` type. There is no programmatic API for running a scan.

## `loadConfig`

`loadConfig(path?)` loads a PerfLens config file and returns it merged with the defaults. Without a path, it searches the current directory the way the CLI does. A config that fails the schema prints its errors and returns the defaults.

```typescript
import { loadConfig } from 'perf-lens';

const config = await loadConfig('./perflens.config.json');
console.log(config.analysis?.targetDir);
```

## Types

The `PerflensConfig` type lets an editor check a JavaScript config file:

```javascript
// perflens.config.js
/** @type {import('perf-lens').PerflensConfig} */
export default {
  analysis: { targetDir: 'src' },
};
```

## Scripts and CI

To use the results in a script, write a JSON report and read it:

```bash
perf-lens scan --format json --output reports/perf.json
```

The file name gets a timestamp unless `output.includeTimestamp` is `false`.

The JSON report holds `timestamp`, `duration`, `mode` (`scan` or `agent`), `model`, `usage` (tokens and estimated cost) and `findings`. It does not hold the configuration, because the configuration can hold the API key. Each finding has this shape:

```typescript
interface Finding {
  severity: 'critical' | 'warning' | 'suggestion';
  title: string;
  file: string;
  startLine: number;
  endLine: number;
  description: string;
  impact: string;
  solution: string;
  codeExample?: string;
}
```

To fail a CI job on findings, use `--fail-on`:

```bash
perf-lens scan --fail-on critical   # exit 1 if any critical finding
```
