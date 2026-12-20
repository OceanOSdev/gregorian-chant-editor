# Layout timing

```json
{
  "baseline": {
    "ref": "3623ba7",
    "sha": "3623ba72968e7e8a39e07ac10f0f677ab51c3e8d"
  },
  "candidate": {
    "ref": "4f705ce",
    "sha": "4f705cea16ed351a2f40c034c2a47eea2ed911ad"
  },
  "node": "v24.12.0",
  "platform": "linux 6.17.9-76061709-generic",
  "cpu": "Intel(R) Core(TM) Ultra 7 255H",
  "cpus": 16,
  "playwright": "1.65.1",
  "build": "optimized (vite build, minified, es2022)",
  "protocol": {
    "rounds": 4,
    "warmups": 5,
    "repetitions": 30,
    "node": "one process, series alternating",
    "browsers": "a fresh page per series"
  },
  "browsers": {
    "chromium": {
      "version": "159.0.8154.6",
      "crossOriginIsolated": true,
      "pages": 104
    },
    "firefox": {
      "version": "159.0",
      "crossOriginIsolated": true,
      "pages": 104
    }
  }
}
```

### Node

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.693           | 2.848            | 1.058 | 7.605 / 8.262   | 2.014 / 2.257 | 0.822 / 0.637         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 9.858           | 9.520            | 0.966 | 20.187 / 18.876 | 8.152 / 8.014 | 6.302 / 0.850         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 0.936           | 0.882            | 0.943 | 1.472 / 1.219   | 0.784 / 0.757 | 0.091 / 0.117         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 1.080           | 1.079            | 1.000 | 2.185 / 4.680   | 0.834 / 0.864 | 0.209 / 0.090         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 3.976           | 4.082            | 1.027 | 8.202 / 8.269   | 2.677 / 2.669 | 0.570 / 0.735         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 4.591           | 4.543            | 0.990 | 12.901 / 14.358 | 3.592 / 3.499 | 0.229 / 0.815         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 2.180           | 1.998            | 0.916 | 11.629 / 10.940 | 1.658 / 1.654 | 0.842 / 0.675         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.257           | 0.238            | 0.927 | 0.328 / 0.309   | 0.218 / 0.217 | 0.027 / 0.035         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.130           | 0.140            | 1.085 | 0.163 / 0.180   | 0.119 / 0.119 | 0.017 / 0.035         | 120 | not distinguishable |
| pater-noster.chant.json                    | 1.444           | 1.382            | 0.957 | 10.996 / 10.451 | 1.279 / 1.252 | 0.159 / 0.099         | 120 | not distinguishable |
| salva-nos.chant.json                       | 0.545           | 0.528            | 0.970 | 1.155 / 1.660   | 0.503 / 0.503 | 0.035 / 0.027         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.291            | –     | – / 0.566       | – / 0.218     | – / 0.175             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.329            | –     | – / 0.426       | – / 0.278     | – / 0.036             | 120 | candidate only      |
| one group of 128 notes                     | –               | 0.640            | –     | – / 0.846       | – / 0.576     | – / 0.049             | 120 | candidate only      |
| one group of 255 notes                     | –               | 1.241            | –     | – / 2.858       | – / 1.074     | – / 0.150             | 120 | candidate only      |

### chromium 159.0.8154.6

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.130           | 2.475            | 1.162 | 3.860 / 4.450   | 1.365 / 1.320 | 0.805 / 1.320         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 11.475          | 11.330           | 0.987 | 18.740 / 15.175 | 7.635 / 7.010 | 1.620 / 1.910         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.525           | 1.455            | 0.954 | 2.205 / 2.200   | 0.885 / 0.810 | 0.445 / 0.520         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 1.640           | 1.595            | 0.973 | 2.890 / 3.020   | 0.805 / 0.900 | 0.630 / 0.780         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 4.075           | 4.240            | 1.040 | 6.890 / 6.275   | 2.625 / 2.200 | 1.075 / 1.680         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 3.770           | 3.620            | 0.960 | 5.855 / 4.460   | 2.505 / 2.560 | 1.225 / 0.970         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 2.655           | 2.425            | 0.913 | 3.920 / 3.770   | 1.535 / 1.545 | 0.745 / 0.500         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.865           | 0.890            | 1.029 | 1.915 / 1.625   | 0.385 / 0.400 | 0.535 / 0.355         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.480           | 0.480            | 1.000 | 0.965 / 0.835   | 0.260 / 0.320 | 0.140 / 0.050         | 120 | not distinguishable |
| pater-noster.chant.json                    | 2.470           | 1.970            | 0.798 | 3.935 / 3.310   | 1.570 / 1.190 | 0.865 / 0.515         | 120 | not distinguishable |
| salva-nos.chant.json                       | 1.055           | 1.155            | 1.095 | 2.450 / 2.140   | 0.570 / 0.550 | 0.545 / 0.330         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.500            | –     | – / 0.960       | – / 0.265     | – / 0.065             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.530            | –     | – / 1.090       | – / 0.275     | – / 0.045             | 120 | candidate only      |
| one group of 128 notes                     | –               | 1.025            | –     | – / 1.490       | – / 0.575     | – / 0.035             | 120 | candidate only      |
| one group of 255 notes                     | –               | 1.765            | –     | – / 3.295       | – / 1.020     | – / 0.745             | 120 | candidate only      |

### firefox 159.0

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.460           | 2.440            | 0.992 | 4.740 / 4.600   | 1.480 / 1.420 | 0.980 / 0.980         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 13.600          | 13.480           | 0.991 | 21.920 / 25.600 | 7.800 / 7.700 | 1.980 / 1.880         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.840           | 1.800            | 0.978 | 3.340 / 3.160   | 0.840 / 0.800 | 0.900 / 0.820         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 2.140           | 2.020            | 0.944 | 3.320 / 3.300   | 1.060 / 1.040 | 0.780 / 0.700         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 4.860           | 6.240            | 1.284 | 9.400 / 11.220  | 2.640 / 3.060 | 3.740 / 0.800         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 5.260           | 5.360            | 1.019 | 8.440 / 9.580   | 2.680 / 2.720 | 1.600 / 2.880         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 3.060           | 3.040            | 0.993 | 5.140 / 5.300   | 1.540 / 1.740 | 1.040 / 0.920         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.740           | 0.700            | 0.946 | 1.600 / 1.220   | 0.340 / 0.320 | 0.100 / 0.220         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.540           | 0.580            | 1.074 | 1.280 / 1.300   | 0.320 / 0.320 | 0.100 / 0.120         | 120 | not distinguishable |
| pater-noster.chant.json                    | 2.320           | 2.640            | 1.138 | 4.600 / 5.560   | 1.400 / 1.500 | 0.920 / 0.900         | 120 | not distinguishable |
| salva-nos.chant.json                       | 1.340           | 1.400            | 1.045 | 2.400 / 2.480   | 0.720 / 0.700 | 0.420 / 0.360         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.840            | –     | – / 1.440       | – / 0.440     | – / 0.260             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.880            | –     | – / 2.040       | – / 0.400     | – / 0.160             | 120 | candidate only      |
| one group of 128 notes                     | –               | 1.480            | –     | – / 3.840       | – / 0.800     | – / 0.300             | 120 | candidate only      |
| one group of 255 notes                     | –               | 3.300            | –     | – / 7.340       | – / 1.960     | – / 2.300             | 120 | candidate only      |
