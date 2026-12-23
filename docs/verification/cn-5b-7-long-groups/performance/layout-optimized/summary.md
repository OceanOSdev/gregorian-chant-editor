# Layout timing

```json
{
  "baseline": {
    "ref": "3623ba7",
    "sha": "3623ba72968e7e8a39e07ac10f0f677ab51c3e8d"
  },
  "candidate": {
    "ref": "674e29f",
    "sha": "674e29fbbea7453dbaf8a42a9dc8fda2c56af7c3"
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
    "browsers": "a fresh page per series",
    "order": [
      "baseline → candidate",
      "candidate → baseline",
      "baseline → candidate",
      "candidate → baseline"
    ]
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
| Canticle-of-Simeon.chant.json              | 2.395           | 2.287            | 0.955 | 7.155 / 6.894   | 1.690 / 1.692 | 1.286 / 0.636         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 12.045          | 11.539           | 0.958 | 24.382 / 22.369 | 9.256 / 9.353 | 7.668 / 2.375         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.085           | 1.049            | 0.967 | 9.181 / 1.563   | 0.821 / 0.866 | 0.459 / 0.070         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 1.185           | 1.181            | 0.997 | 2.234 / 1.824   | 0.887 / 0.911 | 0.182 / 0.104         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 3.415           | 3.412            | 0.999 | 7.681 / 8.257   | 2.739 / 2.718 | 0.688 / 1.256         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 3.544           | 3.615            | 1.020 | 11.632 / 12.115 | 2.841 / 2.847 | 0.253 / 0.723         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 2.284           | 2.266            | 0.992 | 12.555 / 11.741 | 1.765 / 1.785 | 0.242 / 0.298         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.270           | 0.289            | 1.067 | 0.387 / 0.375   | 0.231 / 0.227 | 0.092 / 0.067         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.155           | 0.141            | 0.909 | 0.205 / 0.185   | 0.126 / 0.122 | 0.009 / 0.018         | 120 | not distinguishable |
| pater-noster.chant.json                    | 1.698           | 1.725            | 1.016 | 11.610 / 11.224 | 1.376 / 1.371 | 0.084 / 0.290         | 120 | not distinguishable |
| salva-nos.chant.json                       | 0.709           | 0.718            | 1.013 | 1.493 / 0.978   | 0.573 / 0.534 | 0.668 / 0.210         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.337            | –     | – / 0.460       | – / 0.262     | – / 0.084             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.394            | –     | – / 0.492       | – / 0.296     | – / 0.081             | 120 | candidate only      |
| one group of 128 notes                     | –               | 0.848            | –     | – / 1.607       | – / 0.629     | – / 0.757             | 120 | candidate only      |
| one group of 255 notes                     | –               | 1.423            | –     | – / 2.867       | – / 1.145     | – / 0.098             | 120 | candidate only      |

### chromium 159.0.8154.6

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.675           | 2.520            | 0.942 | 5.635 / 4.590   | 1.590 / 1.530 | 0.425 / 0.825         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 13.015          | 12.595           | 0.968 | 16.925 / 20.545 | 8.315 / 8.490 | 3.330 / 3.355         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.685           | 1.685            | 1.000 | 2.640 / 2.860   | 0.895 / 0.955 | 0.680 / 0.525         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 2.235           | 2.060            | 0.922 | 3.865 / 5.265   | 1.010 / 0.945 | 0.450 / 1.350         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 4.080           | 4.610            | 1.130 | 7.895 / 7.655   | 2.580 / 2.710 | 0.835 / 1.400         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 4.190           | 4.465            | 1.066 | 5.870 / 5.420   | 2.705 / 3.645 | 1.115 / 0.230         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 3.255           | 2.655            | 0.816 | 5.805 / 5.290   | 1.870 / 1.835 | 1.155 / 1.085         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.765           | 0.810            | 1.059 | 1.425 / 1.380   | 0.335 / 0.360 | 0.315 / 0.255         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.500           | 0.480            | 0.960 | 1.805 / 0.990   | 0.220 / 0.245 | 1.115 / 0.155         | 120 | not distinguishable |
| pater-noster.chant.json                    | 2.415           | 2.220            | 0.919 | 3.690 / 3.585   | 1.480 / 1.340 | 0.500 / 0.865         | 120 | not distinguishable |
| salva-nos.chant.json                       | 1.355           | 1.335            | 0.985 | 2.705 / 2.635   | 0.630 / 0.620 | 0.795 / 0.525         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.705            | –     | – / 2.205       | – / 0.330     | – / 0.475             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.705            | –     | – / 1.780       | – / 0.350     | – / 0.115             | 120 | candidate only      |
| one group of 128 notes                     | –               | 1.135            | –     | – / 2.030       | – / 0.700     | – / 0.190             | 120 | candidate only      |
| one group of 255 notes                     | –               | 2.020            | –     | – / 3.350       | – / 1.140     | – / 0.380             | 120 | candidate only      |

### firefox 159.0

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.720           | 2.560            | 0.941 | 5.240 / 4.240   | 1.780 / 1.540 | 0.380 / 0.540         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 14.360          | 14.460           | 1.007 | 24.540 / 24.640 | 8.400 / 9.000 | 0.840 / 0.620         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.880           | 1.900            | 1.011 | 3.580 / 4.120   | 1.040 / 0.880 | 0.540 / 0.300         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 2.520           | 2.200            | 0.873 | 4.420 / 3.640   | 1.440 / 1.220 | 0.220 / 0.400         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 6.500           | 6.560            | 1.009 | 12.340 / 11.700 | 3.160 / 3.200 | 0.900 / 2.080         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 6.120           | 6.160            | 1.007 | 12.100 / 12.040 | 3.020 / 3.340 | 3.200 / 1.460         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 3.300           | 3.240            | 0.982 | 5.620 / 5.800   | 1.780 / 2.080 | 1.300 / 0.500         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.860           | 0.860            | 1.000 | 1.760 / 1.600   | 0.400 / 0.320 | 0.300 / 0.160         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.540           | 0.560            | 1.037 | 1.280 / 1.240   | 0.320 / 0.360 | 0.040 / 0.080         | 120 | not distinguishable |
| pater-noster.chant.json                    | 2.540           | 2.200            | 0.866 | 4.900 / 4.340   | 1.420 / 1.320 | 0.820 / 0.400         | 120 | not distinguishable |
| salva-nos.chant.json                       | 1.500           | 1.480            | 0.987 | 2.720 / 2.600   | 0.820 / 0.760 | 0.360 / 0.300         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.880            | –     | – / 1.740       | – / 0.420     | – / 0.180             | 120 | candidate only      |
| one group of 64 notes                      | –               | 1.180            | –     | – / 2.980       | – / 0.620     | – / 0.200             | 120 | candidate only      |
| one group of 128 notes                     | –               | 1.660            | –     | – / 4.620       | – / 0.880     | – / 0.540             | 120 | candidate only      |
| one group of 255 notes                     | –               | 2.480            | –     | – / 6.600       | – / 1.540     | – / 0.780             | 120 | candidate only      |
