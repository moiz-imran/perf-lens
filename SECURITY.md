# Security Policy

## Supported versions

Only the latest release on npm gets security fixes. Fixes land on `main` and ship in the next release.

## Report a vulnerability

Report it privately through GitHub: open the **Security** tab and click **Report a vulnerability**, or go to <https://github.com/moiz-imran/perf-lens/security/advisories/new>.

Do not open a public issue for a vulnerability.

The maintainer replies within 7 days.

## Scope

PerfLens runs on your machine, reads your source code and sends it to the Anthropic API with your API key. These count as security issues:

- the API key leaks: into a report, the result cache, logs, or any request other than to the Anthropic API;
- source code or Lighthouse data goes anywhere other than the Anthropic API;
- agent mode reads files outside the target directory;
- the HTML report runs script from finding text or makes network requests.

These are out of scope: code in your own `perflens.config.js` (PerfLens loads and runs it by design), findings or code suggestions that are wrong (report them as bugs), vulnerabilities in the app you scan, and advisories in dev-only dependencies that do not ship in the npm package.
