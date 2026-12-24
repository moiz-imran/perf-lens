# [3.1.0](https://github.com/moiz-imran/perf-lens/compare/v3.0.0...v3.1.0) (2026-12-06)


### Features

* **deps:** move to @anthropic-ai/sdk 1.x and publish measured eval results ([#28](https://github.com/moiz-imran/perf-lens/issues/28)) ([16f2184](https://github.com/moiz-imran/perf-lens/commit/16f2184b60ee29c8aab3d07d298d5a6384c89687))

# [3.0.0](https://github.com/moiz-imran/perf-lens/compare/v2.1.1...v3.0.0) (2026-12-06)


### Features

* require Node 22.19 or later ([#26](https://github.com/moiz-imran/perf-lens/issues/26)) ([73adaa9](https://github.com/moiz-imran/perf-lens/commit/73adaa9babbbb67bb7a9662f80589fc446f43997))


### BREAKING CHANGES

* perf-lens now requires Node ^22.19 or >=24.

## [3.1.1](https://github.com/moiz-imran/perf-lens/compare/v3.1.0...v3.1.1) (2026-12-24)


### Bug Fixes

* **deps:** bump the minor-and-patch group across 1 directory with 6 updates ([#38](https://github.com/moiz-imran/perf-lens/issues/38)) ([4363962](https://github.com/moiz-imran/perf-lens/commit/436396226c57382ff4d576b9518f3d045cf2cf2a))

## [2.1.1](https://github.com/moiz-imran/perf-lens/compare/v2.1.0...v2.1.1) (2026-12-06)


### Bug Fixes

* **deps:** update dependencies to close Dependabot alerts ([#19](https://github.com/moiz-imran/perf-lens/issues/19)) ([657a0af](https://github.com/moiz-imran/perf-lens/commit/657a0af6fd555058d9a0edbbb524d017bcd0edef))

# [2.1.0](https://github.com/moiz-imran/perf-lens/compare/v2.0.2...v2.1.0) (2026-12-06)


### Features

* add eval harness, --model flag and a redesigned HTML report ([#17](https://github.com/moiz-imran/perf-lens/issues/17)) ([f637512](https://github.com/moiz-imran/perf-lens/commit/f637512dbca2ecb811ab27c254338f40b6590003))

## [2.0.2](https://github.com/moiz-imran/perf-lens/compare/v2.0.1...v2.0.2) (2026-07-03)


### Bug Fixes

* **security:** resolve transitive dependency vulnerabilities via overrides ([f773a71](https://github.com/moiz-imran/perf-lens/commit/f773a713aac5420440381c6005421aeec4718fcc))

## [2.0.1](https://github.com/moiz-imran/perf-lens/compare/v2.0.0...v2.0.1) (2026-07-03)


### Bug Fixes

* **deps:** bump axios to 1.18.1 ([134bf48](https://github.com/moiz-imran/perf-lens/commit/134bf4880e26f187411eb9890ca3d41cc964bf86)), closes [#14-16](https://github.com/moiz-imran/perf-lens/issues/14-16)
* **deps:** bump lighthouse to 13.4.0 ([20f69f3](https://github.com/moiz-imran/perf-lens/commit/20f69f3f1d4da7c3091fcf2f8611ae86283a953f))
* **security:** scope transitive dep overrides and harden agent tool sandboxing ([f33a168](https://github.com/moiz-imran/perf-lens/commit/f33a168ce1e411f6b9982a6da1a7796e601abd90))

# [2.0.0](https://github.com/moiz-imran/perf-lens/compare/v1.5.2...v2.0.0) (2026-07-03)


* feat!: rebuild AI core on Anthropic SDK with structured outputs and agent mode ([d3ffc1a](https://github.com/moiz-imran/perf-lens/commit/d3ffc1a6416b02285bed97d6534604d6c08ac8d9))


### Bug Fixes

* **release:** align trusted publishing workflow ([0888747](https://github.com/moiz-imran/perf-lens/commit/08887472108b9d6248331fdf2bcf875e2a1cdfcf))
* **release:** avoid token auth for trusted publish ([805085b](https://github.com/moiz-imran/perf-lens/commit/805085bbcc1585834287ce22675352ce35f9a41a))
* **release:** publish with npm trusted publishing ([c168f46](https://github.com/moiz-imran/perf-lens/commit/c168f46b9f2147f9629078dafa6c454cdaf3bd4a))
* **release:** use updated semantic-release plugins ([9db5e7d](https://github.com/moiz-imran/perf-lens/commit/9db5e7d8e079c70a3476fdd98839a076a27b4542))


### BREAKING CHANGES

* OpenAI and Gemini providers are removed — perf-lens is now
Anthropic-only. `config set-key` no longer takes --provider; the `ai.provider`
and `ai.temperature` config options are gone; the default model is
claude-opus-4-8.

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>

## [1.5.2](https://github.com/moiz-imran/perf-lens/compare/v1.5.1...v1.5.2) (2025-08-24)


### Bug Fixes

* upgrade axios from 1.8.3 to 1.8.4 ([#4](https://github.com/moiz-imran/perf-lens/issues/4)) ([30c92c3](https://github.com/moiz-imran/perf-lens/commit/30c92c3f335f60e86e76c8c1f5dbc70c9ea6a1ad))
* upgrade dotenv from 16.4.7 to 16.5.0 ([#6](https://github.com/moiz-imran/perf-lens/issues/6)) ([1b5a0bd](https://github.com/moiz-imran/perf-lens/commit/1b5a0bdd0caf4d918ba1e3ef613dd4d8086550e0))
* upgrade inquirer from 12.5.0 to 12.5.2 ([#5](https://github.com/moiz-imran/perf-lens/issues/5)) ([9a0cbee](https://github.com/moiz-imran/perf-lens/commit/9a0cbee93638213f02fd22d7737c3350c6db7c93))
* upgrade lighthouse from 12.4.0 to 12.5.1 ([#3](https://github.com/moiz-imran/perf-lens/issues/3)) ([a96b879](https://github.com/moiz-imran/perf-lens/commit/a96b879de45b59310b36ce06be2fed359841eeeb))
* upgrade openai from 4.87.3 to 4.87.4 ([ae9bdb9](https://github.com/moiz-imran/perf-lens/commit/ae9bdb9b00bd1cc86817987528438a466c37c223))

## [1.5.1](https://github.com/moiz-imran/perf-lens/compare/v1.5.0...v1.5.1) (2025-03-19)


### Bug Fixes

* **config:** potential fix for code scanning alert no. 3: Incomplete string escaping or encoding ([049e967](https://github.com/moiz-imran/perf-lens/commit/049e967c1cf246e74db1fa0d70d4915ad0480ead))
* improve file pattern matching for Windows paths ([354446c](https://github.com/moiz-imran/perf-lens/commit/354446c0d0371805a0bd00ffab791b1f8ee8b020))

# [1.5.0](https://github.com/moiz-imran/perf-lens/compare/v1.4.0...v1.5.0) (2025-03-19)


### Bug Fixes

* **ui:** improve nested accordions in HTML report ([b800a16](https://github.com/moiz-imran/perf-lens/commit/b800a168463d09013e6a87507824266c26905ca8))
* update husky pre-commit hook format [skip release] ([0e41a2f](https://github.com/moiz-imran/perf-lens/commit/0e41a2f12b45c0504b0d085a931994c7f2332f10))


### Features

* implement tabbed interface for performance report ([175b0e4](https://github.com/moiz-imran/perf-lens/commit/175b0e48e965bc63db2ecdce4dd0f53664bbd076))
* **ui:** add Lighthouse branding and attribution ([5124306](https://github.com/moiz-imran/perf-lens/commit/5124306718dfc9b536d416771b146bdeb2d13be4))

# [1.4.0](https://github.com/moiz-imran/perf-lens/compare/v1.3.1...v1.4.0) (2025-03-13)

### Bug Fixes

- add explicit npm registry configuration ([268182f](https://github.com/moiz-imran/perf-lens/commit/268182fadd8c41b32231f6336db5ac8fd5a99ebd))
- add package-lock.json and update release workflow ([5acc273](https://github.com/moiz-imran/perf-lens/commit/5acc2734bde84c601c2ff42ca735c912684e443c))

### Features

- add multi-provider AI support (v1.4.0) ([23de309](https://github.com/moiz-imran/perf-lens/commit/23de309ec900013f97ac4337d779bc5100180df1))
- add semantic versioning note to README ([c7753e3](https://github.com/moiz-imran/perf-lens/commit/c7753e34c917c7da9b4b42a866fe834673716673))
- enhance report formatting and styling ([1c91e40](https://github.com/moiz-imran/perf-lens/commit/1c91e407ab41838fd2e1ffc69fd9cd3107505436))
- implement streaming analysis output and improve error handling ([03aa28a](https://github.com/moiz-imran/perf-lens/commit/03aa28aff38db4b70aba9ad335ab7e4b2b04f321))
- implement streaming responses for all LLM providers ([b7b3bea](https://github.com/moiz-imran/perf-lens/commit/b7b3beab1c0b1ad337e72479aa1662eac46d8cfc))
