# slow-app

A small React + Vite shop page with planted performance problems. PerfLens's eval scans it and compares the findings with [`expected.json`](expected.json). See "Evaluation" in the [main README](../../README.md).

Do not fix the problems. They are the test.

```bash
npm ci
npm run build
npm run serve   # http://localhost:4173
```

With PerfLens's default mobile settings, Lighthouse scored the production build between 44 and 52 across runs.

## Planted problems

| id                       | Where                                  | Lighthouse shows it as                                       |
| ------------------------ | -------------------------------------- | ------------------------------------------------------------ |
| `hero-lazy-oversized`    | `src/App.tsx` 22–29                    | LCP 4.8 s, `lcp-discovery-insight`, `image-delivery-insight` |
| `render-blocking-css`    | `index.html` 7                         | `render-blocking-insight`, `unused-css-rules`                |
| `render-blocking-script` | `index.html` 8                         | `render-blocking-insight`                                    |
| `lodash-full-import`     | `src/App.tsx` 2 and 35                 | `unused-javascript` (lodash, via source maps)                |
| `unsized-late-promo`     | `src/App.tsx` 11–20                    | CLS 0.21, `unsized-images`, `cls-culprits-insight`           |
| `startup-long-task`      | `src/main.tsx` 7, `src/search.ts` 8–19 | TBT about 2,000 ms, `bootup-time`                            |
| `font-no-display`        | `src/styles.css` 1–4                   | `font-display-insight`                                       |

Decoys, which look slow but are not: `src/config.ts` line 8 (a JSON deep clone of 3 keys) and `src/Nav.tsx` lines 6–10 (a nested loop over 10 pairs).

If you edit a file, update the line numbers in `expected.json`.

The font file comes from `@fontsource/inter` (Inter, SIL Open Font License 1.1). The images in `public/` are generated noise.
