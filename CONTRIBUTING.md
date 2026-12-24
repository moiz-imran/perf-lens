# Contributing to PerfLens

Thanks for helping. Bug reports, fixes and docs changes are welcome. For a larger change, open an issue first so we can agree on the approach.

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems privately as described in [SECURITY.md](SECURITY.md), not in an issue.

## Prerequisites

- Node.js 22.19 or later on the 22.x line, or Node.js 24 or later
- npm
- Chrome, only to run Lighthouse

You do not need an Anthropic API key to build or test. The tests make no API calls.

## Setup

```bash
git clone https://github.com/<your-username>/perf-lens.git
cd perf-lens
npm ci
npm start -- --help
```

AI coding agents should read [AGENTS.md](AGENTS.md) first. It lists the layout and the rules.

## Checks before a PR

CI runs these on Node 22 and 24. Run them locally first:

```bash
npm run lint
npm run format:check   # npm run format to fix
npm run typecheck
npm test
npm run build
```

The Husky pre-commit hook runs `npm run lint` and `npm run format:check`.

Add or update tests next to the code you change (`*.test.ts`, vitest). If you change the HTML report, `npm run report:sample` renders it without an API call.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix(scope):`, `docs:`, `refactor:`, `test:`, `chore:`. [release-please](https://github.com/googleapis/release-please) reads them to pick the next version and write the changelog:

- `fix:` makes a patch release.
- `feat:` makes a minor release.
- `feat!:` or `BREAKING CHANGE:` in the commit body makes a major release.
- Other types make no release.

release-please keeps a release PR open with the version bump and the changelog. Merging it tags the version, publishes the GitHub release and stages the version on npm. The version goes live when the maintainer approves it on npm with two-factor authentication. Do not edit `CHANGELOG.md` or the `version` in `package.json`.

release-please opens the release PR with a one-hour token from a GitHub App, so CI runs on it like on any other PR. The app is installed only on the repositories that use release-please, with read and write access to Contents, Issues and Pull requests. Its Client ID is the `RELEASE_APP_CLIENT_ID` Actions variable, and its private key is the `RELEASE_APP_PRIVATE_KEY` Actions secret. Without the variable, release-please falls back to `GITHUB_TOKEN`, and the required checks do not run on the release PR.

## Pull requests

1. Fork the repo and branch from `main`.
2. Keep the PR to one change, and fill in the PR template.
3. CI must pass.
4. The maintainer reviews every PR and squash-merges it. The PR title becomes the commit message, so write it as a Conventional Commit.
