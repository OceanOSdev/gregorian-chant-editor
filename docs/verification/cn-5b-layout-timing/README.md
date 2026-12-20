# CN-5B layout timing

Raw samples and summaries from
[`scripts/verification/layout-timing/`](../../../scripts/verification/README.md#layout-timing),
kept as the PR artifact that the
[CN-5B plan, section 5](../../plans/cn-5b-open-ended-note-groups.md) asks
for. These are generated outputs. Nothing reads them, and they are never
refreshed by a test run.

## CN-5B-3 (local)

- **Machine:** Intel Core Ultra 7 255H, Linux 6.17.9. Node v24.12.0,
  Playwright 1.65.1, Chromium 159.0.8154.6, Firefox 159.0.
- **Build:** optimized (`vite build`, minified, es2022). No dev-build
  series was taken.
- **Candidate:** `7696746`. Series 1 was measured at `d4495df`, whose
  `src/` is identical.

| Series | Baseline                    | Runners                 | Rounds × repetitions |
| ------ | --------------------------- | ----------------------- | -------------------- |
| 1      | `3056403` (preceding merge) | Node, Chromium, Firefox | 4 × 30               |
| 2      | `3623ba7` (CN-5B base)      | Node, Chromium, Firefox | 4 × 30               |
| 3, 4   | `3623ba7`                   | Node, Firefox           | 6 × 30               |
| 5      | `3056403`                   | Node, Firefox           | 6 × 30               |

Each series discards 5 warm-up calls. Each series' `summary.md` gives
the median, p95, minimum, n and spread between series medians for every
case.

## CN-5B-3, after the review of `8bcfa05` (local)

Series 6 to 9 follow the review's protocol refinements. The candidate is
`4f705ce`, the length-aware oversized-layout change. Later commits on the
branch change only comments, tests, tools and documents.

- **Machine:** as above. Node v24.12.0, Playwright 1.65.1, Chromium
  159.0.8154.6, Firefox 159.0. Every browser page was cross-origin
  isolated.
- **Fresh page per series.** As plan section 5.3 specifies, each browser
  series ran on its own fresh page, which loaded only its side's module.
  Series 1 to 5 used one page per browser. Node runs every series in one
  process.
- **Builds.** Series 6, 7 and 9 are optimized (`vite build`, minified,
  es2022). Series 8 is the development build (Vite dev server, unbundled
  source; Node through the server's SSR transform): context only.

| Series | Baseline                    | Build       | Rounds × repetitions | Warm-ups |
| ------ | --------------------------- | ----------- | -------------------- | -------- |
| 6      | `3623ba7` (CN-5B base)      | optimized   | 4 × 30               | 5        |
| 7      | `3056403` (preceding merge) | optimized   | 4 × 30               | 5        |
| 8      | `3623ba7`                   | development | 4 × 30               | 5        |
| 9      | `3623ba7`                   | optimized   | 6 × 30               | 30       |

Reading:

- **Bundled examples.** Every case in every runner and series is "not
  distinguishable": the median difference is no larger than the spread
  between series. A fresh page starts with a cold JIT, so the spreads are
  wide, often 10–40% of the median in the browsers, even with 30
  warm-ups. These series therefore neither show a regression nor
  establish that the 10% budget is met. Under plan section 5.1, that
  result is inconclusive and goes to the owner.
- **Firefox, Dies Irae.** Candidate/baseline ratios were 0.991 (series
  6), 0.944 (7) and 0.968 (9). The +14.1% of series 2 was not reproduced,
  but within these spreads that is not an equivalence result either.
- **Oversized groups** (candidate only; median / p95 in ms, series 9):
  Node 0.27 / 0.39, 0.31 / 0.40, 0.64 / 1.03 and 1.35 / 2.49 at 46, 64,
  128 and 255 notes; Chromium 0.38 / 0.77, 0.44 / 0.83, 0.84 / 1.41 and
  1.53 / 2.22; Firefox 0.56 / 1.08, 0.58 / 2.78, 1.16 / 4.92 and
  2.02 / 6.08.
- **Development build.** Its medians are close to the optimized ones,
  because layout is plain TypeScript with no development-only paths.
- **Hosted.** Not yet run. The workflow can be dispatched only from
  `master`, so it runs immediately after the CN-5B-3 merge, and CN-5B-4
  waits for its results to be recorded and reviewed. Hosted results may
  not settle the local Firefox variance.
