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
