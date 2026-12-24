# Layout timing

```json
{
  "baseline": {
    "ref": "3623ba7",
    "sha": "3623ba72968e7e8a39e07ac10f0f677ab51c3e8d"
  },
  "candidate": {
    "ref": "2da4945",
    "sha": "2da4945f685b980628c6e0e90b679f42c0419f71"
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
| Canticle-of-Simeon.chant.json              | 2.784           | 2.375            | 0.853 | 7.552 / 7.403   | 1.724 / 1.663 | 2.168 / 0.682         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 12.757          | 12.176           | 0.954 | 23.217 / 24.981 | 9.281 / 9.286 | 3.368 / 1.843         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.081           | 1.125            | 1.041 | 8.189 / 1.643   | 0.885 / 0.834 | 0.085 / 0.213         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 1.328           | 1.211            | 0.912 | 2.918 / 2.015   | 0.884 / 0.870 | 0.244 / 0.307         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 4.016           | 4.162            | 1.037 | 7.594 / 8.249   | 2.866 / 2.798 | 0.868 / 0.357         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 4.843           | 4.774            | 0.986 | 14.128 / 13.695 | 3.651 / 3.736 | 0.593 / 0.398         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 2.854           | 3.039            | 1.065 | 13.827 / 15.861 | 2.021 / 1.816 | 1.035 / 0.863         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.293           | 0.295            | 1.008 | 0.405 / 0.419   | 0.225 / 0.230 | 0.102 / 0.069         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.170           | 0.180            | 1.063 | 0.227 / 0.219   | 0.132 / 0.144 | 0.040 / 0.008         | 120 | not distinguishable |
| pater-noster.chant.json                    | 1.872           | 1.729            | 0.924 | 4.224 / 11.070  | 1.469 / 1.401 | 0.460 / 0.062         | 120 | not distinguishable |
| salva-nos.chant.json                       | 0.702           | 0.718            | 1.023 | 0.876 / 1.494   | 0.554 / 0.554 | 0.068 / 0.320         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.366            | –     | – / 0.761       | – / 0.243     | – / 0.240             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.427            | –     | – / 0.883       | – / 0.309     | – / 0.108             | 120 | candidate only      |
| one group of 128 notes                     | –               | 0.809            | –     | – / 1.074       | – / 0.606     | – / 0.145             | 120 | candidate only      |
| one group of 255 notes                     | –               | 1.602            | –     | – / 3.821       | – / 1.247     | – / 0.517             | 120 | candidate only      |

### chromium 159.0.8154.6

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.355           | 2.500            | 1.062 | 4.035 / 3.960   | 1.395 / 1.610 | 0.645 / 0.510         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 13.785          | 14.005           | 1.016 | 18.910 / 20.585 | 8.885 / 8.350 | 4.210 / 2.405         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.815           | 1.765            | 0.972 | 3.235 / 2.470   | 0.955 / 0.965 | 0.575 / 0.410         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 1.745           | 1.760            | 1.009 | 3.415 / 3.305   | 0.950 / 0.960 | 0.500 / 0.455         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 4.590           | 3.845            | 0.838 | 7.415 / 8.920   | 2.760 / 2.580 | 0.820 / 0.470         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 4.195           | 4.440            | 1.058 | 6.560 / 6.655   | 3.045 / 2.715 | 0.820 / 0.900         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 3.010           | 2.645            | 0.879 | 5.075 / 4.185   | 1.855 / 1.715 | 0.855 / 1.030         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.755           | 0.845            | 1.119 | 1.490 / 2.990   | 0.410 / 0.350 | 0.235 / 1.285         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.500           | 0.450            | 0.900 | 0.935 / 0.925   | 0.260 / 0.245 | 0.235 / 0.130         | 120 | not distinguishable |
| pater-noster.chant.json                    | 2.430           | 2.340            | 0.963 | 3.540 / 3.480   | 1.500 / 1.380 | 0.525 / 0.575         | 120 | not distinguishable |
| salva-nos.chant.json                       | 1.215           | 1.140            | 0.938 | 2.370 / 2.225   | 0.635 / 0.625 | 0.615 / 0.245         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.680            | –     | – / 1.420       | – / 0.325     | – / 0.225             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.855            | –     | – / 1.490       | – / 0.340     | – / 0.535             | 120 | candidate only      |
| one group of 128 notes                     | –               | 1.225            | –     | – / 2.195       | – / 0.615     | – / 0.455             | 120 | candidate only      |
| one group of 255 notes                     | –               | 1.960            | –     | – / 3.635       | – / 1.065     | – / 0.225             | 120 | candidate only      |

### firefox 159.0

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.660           | 2.880            | 1.083 | 4.860 / 4.880   | 1.600 / 2.020 | 0.380 / 0.620         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 15.200          | 14.340           | 0.943 | 19.040 / 21.240 | 8.380 / 8.200 | 0.940 / 1.460         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.880           | 1.980            | 1.053 | 4.020 / 4.800   | 0.860 / 1.000 | 0.300 / 0.280         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 2.580           | 2.700            | 1.047 | 3.980 / 3.880   | 1.620 / 1.440 | 0.280 / 0.260         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 6.320           | 6.580            | 1.041 | 11.740 / 11.100 | 3.160 / 3.140 | 2.400 / 1.300         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 6.400           | 5.680            | 0.888 | 10.480 / 9.360  | 3.120 / 3.060 | 2.200 / 3.940         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 3.020           | 3.240            | 1.073 | 5.440 / 5.480   | 1.720 / 1.820 | 0.540 / 0.660         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.840           | 0.820            | 0.976 | 1.360 / 1.360   | 0.420 / 0.380 | 0.060 / 0.080         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.560           | 0.580            | 1.036 | 1.340 / 1.300   | 0.240 / 0.340 | 0.020 / 0.080         | 120 | not distinguishable |
| pater-noster.chant.json                    | 2.760           | 2.740            | 0.993 | 5.060 / 4.940   | 1.720 / 1.420 | 0.440 / 1.080         | 120 | not distinguishable |
| salva-nos.chant.json                       | 1.420           | 1.620            | 1.141 | 2.580 / 2.580   | 0.780 / 0.920 | 0.340 / 0.220         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.960            | –     | – / 1.880       | – / 0.440     | – / 0.200             | 120 | candidate only      |
| one group of 64 notes                      | –               | 1.240            | –     | – / 3.480       | – / 0.520     | – / 0.280             | 120 | candidate only      |
| one group of 128 notes                     | –               | 1.680            | –     | – / 4.520       | – / 0.860     | – / 0.200             | 120 | candidate only      |
| one group of 255 notes                     | –               | 2.380            | –     | – / 6.300       | – / 1.480     | – / 0.340             | 120 | candidate only      |
