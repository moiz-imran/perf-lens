# PerfLens Configuration Examples

This directory holds a sample configuration and two TypeScript files that show the `PerflensConfig` type:

1. **`config.json`**: a complete configuration file. Every field passes the strict config schema.
2. **`basic-usage.ts`**: loads `config.json` with `loadConfig` and overrides a few settings.
3. **`advanced-usage.ts`**: merges environment-based overrides into the loaded configuration.

For a project that runs PerfLens through npm scripts, see [`../with-react`](../with-react).

## Using the configuration

```bash
perf-lens scan --config examples/config-examples/config.json
```

See the [Configuration Reference](../../docs/configuration/README.md) for every option.
