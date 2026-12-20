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
- **Hosted.** Run after the CN-5B-3 merge: series 10 and 11 below.
  Hosted results may not settle the local Firefox variance.

## CN-5B-3, after the merge (hosted)

Series 10 and 11 are the accepted protocol on hosted runners, dispatched
by hand through `.github/workflows/layout-timing.yml` from `master`
immediately after PR #198 merged. The files are the workflow artifacts,
byte for byte, except that Prettier aligned the summary tables.

| Series | Run                                                                                          | Artifact    | Baseline                                                     | Candidate                                                  | Runner CPU                |
| ------ | -------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------ | ---------------------------------------------------------- | ------------------------- |
| 10     | [50597838783](https://github.com/OceanOSdev/gregorian-chant-editor/actions/runs/50597838783) | 17354452938 | `3623ba72968e7e8a39e07ac10f0f677ab51c3e8d` (CN-5B base)      | `a13543082462fe904270685139a213b8e091b6e6` (CN-5B-3 merge) | Intel Xeon Platinum 8370C |
| 11     | [50597847578](https://github.com/OceanOSdev/gregorian-chant-editor/actions/runs/50597847578) | 17355015016 | `30564035c06267ce76490e174b105d0854d9e665` (preceding merge) | `a13543082462fe904270685139a213b8e091b6e6` (CN-5B-3 merge) | AMD EPYC 7763             |

- **Environment:** GitHub-hosted `ubuntu-latest`, Linux
  7.0.0-1024-azure, 4 vCPUs. Node v24.18.0, Playwright 1.65.1, Chromium
  159.0.8154.6, Firefox 159.0, every page cross-origin isolated.
- **Protocol:** the accepted one. Optimized build, 4 rounds × 30
  repetitions, 5 warm-ups, a fresh page per browser series, baseline and
  candidate alternating, n = 120 per case.
- **The two runs had different CPU models**, so only the ratios within
  each run can be compared. Absolute hosted times are about 1.6–1.8× the
  local ones.

Results:

- **Exceeded budget.** Firefox `pater-noster.chant.json` against
  `3056403` (series 11). The median is 4.180 ms against 3.260 ms, a ratio
  of 1.282. The difference of 0.92 ms exceeds both series spreads (0.600
  and 0.200 ms). The minimum differs by 0.08 ms (2.300 / 2.380), and the
  p95 is lower for the candidate (7.560 / 7.160). All four candidate
  series medians lie above all four baseline ones.
- **Inconclusive.** Every other bundled-example comparison in both runs
  and all three runners, including Firefox `pater-noster` against
  `3623ba7` (1.025), is "not distinguishable". That neither shows a
  regression nor establishes that the 10% budget is met.
- **Oversized groups** (candidate only; median / p95 in ms, series 10;
  series 11 in its summary): Node 0.59 / 0.92, 0.67 / 1.25, 1.24 / 2.11
  and 2.26 / 3.96 at 46, 64, 128 and 255 notes; Chromium 0.96 / 1.87,
  0.98 / 2.44, 1.72 / 2.98 and 2.58 / 3.93; Firefox 1.92 / 3.84,
  1.82 / 4.00, 2.58 / 6.00 and 4.92 / 9.84.

## Firefox `pater-noster` investigation (local; diagnostic)

The breach in series 11, and local Firefox ratios of 1.138, 1.158 and
1.163 for the same case (series 6, 7, 9), led to a bounded investigation.
Series 12 to 16 are diagnostic evidence only. The budgets are judged by
the accepted protocol above, which they do not replace.

- **Machine:** as for series 6 to 9. Node v24.12.0, Playwright 1.65.1,
  Chromium 159.0.8154.6, Firefox 159.0, every page cross-origin isolated.
  The load average before and after each run is in its summary.
- **Tool:** [`compare.mjs`](../../../scripts/verification/README.md#layout-timing).
  Four sides were built from their own worktrees and measured in one
  session: `3623ba7`, `3056403`, `a135430`, and `a135430` built a second
  time as an A/A control. Every round covers every case. The side order
  rotates by one each round, so that no revision always runs first.
- **Cases:** `pater-noster` (primary). Dies Irae, In manus tuas, Salva nos
  and De profundis are controls; series 14 and 15 keep only `pater-noster`
  and Dies Irae.

| Series | Mode   | Build      | Rounds | Runners                 | What it reads                                       |
| ------ | ------ | ---------- | ------ | ----------------------- | --------------------------------------------------- |
| 12     | fresh  | optimized  | 10     | Node, Chromium, Firefox | The accepted series: 5 warm-ups, then calls 6–35    |
| 13     | steady | optimized  | 4      | Node, Chromium, Firefox | 400 calls per page, every one timed                 |
| 14     | steady | optimized  | 8      | Firefox                 | Series 13 repeated, as declared before it was run   |
| 15     | steady | unminified | 8      | Firefox                 | Series 14 with names kept (as the profile is built) |
| 16     | —      | unminified | —      | Firefox, Gecko profiler | Instrumented: samples per function (not a timing)   |

Steady summaries read calls 1–5, calls 6–35 (the accepted window) and
calls 201–400 (sustained cost after JIT warm-up) separately.

Firefox `pater-noster` (medians in ms, and their ratios):

| Series | Window        | `3623ba7` | `3056403` | `a135430` | `a135430` (A/A) | `a135430` ÷ `3056403` | A/A ÷ `a135430` | A/A ÷ `3056403` |
| ------ | ------------- | --------- | --------- | --------- | --------------- | --------------------- | --------------- | --------------- |
| 12     | calls 6–35    | 2.580     | 2.320     | 2.380     | 2.420           | 1.026                 | 1.017           | 1.043           |
| 13     | calls 6–35    | 2.340     | 2.080     | 2.500     | 2.440           | 1.202                 | 0.976           | 1.173           |
| 13     | calls 201–400 | 1.280     | 1.300     | 1.420     | 1.460           | 1.092                 | 1.028           | 1.123           |
| 14     | calls 201–400 | 1.340     | 1.320     | 1.260     | 1.320           | 0.955                 | 1.048           | 1.000           |
| 15     | calls 201–400 | 1.340     | 1.300     | 1.300     | 1.360           | 1.000                 | 1.046           | 1.046           |

Findings:

- **Fresh pages, rotated order (series 12).** Every comparison of every
  case, in every runner, is "not distinguishable", A/A included. The
  Firefox `pater-noster` ratio is 1.026 against `3056403` and 0.922
  against `3623ba7`.
- **Steady state.** Series 13 showed both candidate builds about 10%
  slower in Firefox after warm-up (1.42 and 1.46 against 1.30 ms). Series
  14, declared beforehand as its replication with twice the rounds, did
  not reproduce it (0.955 and 1.000), nor did the unminified series 15.
- **Bimodal Firefox pages.** In series 13 to 15, each Firefox page settles
  at about 1.24 or about 1.44 ms per `pater-noster` call after warm-up,
  for every revision, including both builds of the same commit. Series 13
  happened to put 7 of the 8 candidate pages in the slower mode, against
  1 of 4 for `3056403`; series 14 put 3 of 16 there, against 2 of 8.
  With 4 to 8 pages per side, which mode the pages fall into can move a
  median by 10–15% without any difference in code.
- **Instrumented profile (series 16).** 3,000 calls after 400 warm-ups,
  unminified, Gecko profiler at 0.2 ms. Under the profiler,
  `a135430` took 2.22 ms per call and `3056403` 2.34. The self time that
  CN-5B-3 adds is about 0.5% of the candidate's samples:
  `containedInkRight` 0.2%, the `resolveGroupEngraving` wrapper 0.2%,
  `measureCanvas` 0.1% more (0.4% against 0.3%), and `figureOrNull`,
  `groupGeometryInput`, `engravingRequest`, `signRefinement` and
  `isContainedOversize` under 0.05% each. That is about 0.01 ms per call,
  far below the 0.92 ms hosted difference and the 0.12 ms of series 13.
  The raw profile (30 MB) is not committed; the tool regenerates it.
- **Order.** The accepted protocol always opens the baseline page before
  the candidate page. In series 12, Firefox `pater-noster` series in the
  fourth position of a round had a median of 2.62 ms against 2.44–2.48 in
  the others. That is a possible contributor, not an established one:
  series 10 has the same fixed order and a ratio of 1.025.

Conclusion: the cause of the series 11 breach is **not established**.
The rotated three-way comparison with an A/A control does not reproduce
it. Its one steady-state signal did not survive replication. The profile
shows no added work of the size measured. No production change is
justified by this evidence, and none was made. These results do not
establish performance equivalence, and they do not withdraw the series 11
breach. That result still stands under the accepted protocol.
