# Layout timing

```json
{
  "baseline": {
    "ref": "3623ba72968e7e8a39e07ac10f0f677ab51c3e8d",
    "sha": "3623ba72968e7e8a39e07ac10f0f677ab51c3e8d"
  },
  "candidate": {
    "ref": "a13543082462fe904270685139a213b8e091b6e6",
    "sha": "a13543082462fe904270685139a213b8e091b6e6"
  },
  "node": "v24.18.0",
  "platform": "linux 7.0.0-1024-azure",
  "cpu": "Intel(R) Xeon(R) Platinum 8370C CPU @ 2.80GHz",
  "cpus": 4,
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

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)     | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | --------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 3.480           | 3.450            | 0.991 | 6.804 / 6.594   | 2.832 / 2.897   | 1.248 / 1.239         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 17.447          | 16.876           | 0.967 | 25.692 / 25.958 | 15.504 / 15.361 | 4.873 / 3.495         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.620           | 1.667            | 1.029 | 3.053 / 2.941   | 1.499 / 1.537   | 0.172 / 0.186         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 2.054           | 1.973            | 0.961 | 3.310 / 3.502   | 1.762 / 1.684   | 0.246 / 0.552         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 5.373           | 5.314            | 0.989 | 8.778 / 8.570   | 4.721 / 4.816   | 0.619 / 0.753         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 5.454           | 5.354            | 0.982 | 10.549 / 10.657 | 4.841 / 4.877   | 0.629 / 1.038         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 3.370           | 3.557            | 1.055 | 9.867 / 10.509  | 3.206 / 3.257   | 0.415 / 0.445         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.469           | 0.488            | 1.041 | 0.531 / 0.566   | 0.435 / 0.447   | 0.021 / 0.040         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.252           | 0.264            | 1.047 | 0.284 / 0.307   | 0.233 / 0.244   | 0.014 / 0.020         | 120 | not distinguishable |
| pater-noster.chant.json                    | 2.567           | 2.599            | 1.013 | 9.353 / 9.630   | 2.439 / 2.472   | 0.043 / 0.070         | 120 | not distinguishable |
| salva-nos.chant.json                       | 1.051           | 1.054            | 1.002 | 1.876 / 1.924   | 1.011 / 1.019   | 0.036 / 0.054         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.588            | –     | – / 0.916       | – / 0.485       | – / 0.116             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.668            | –     | – / 1.253       | – / 0.574       | – / 0.063             | 120 | candidate only      |
| one group of 128 notes                     | –               | 1.240            | –     | – / 2.108       | – / 1.165       | – / 0.059             | 120 | candidate only      |
| one group of 255 notes                     | –               | 2.264            | –     | – / 3.960       | – / 2.150       | – / 0.120             | 120 | candidate only      |

### chromium 159.0.8154.6

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)     | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | --------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 3.205           | 3.380            | 1.055 | 4.880 / 5.185   | 2.575 / 2.645   | 0.055 / 0.375         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 20.250          | 20.015           | 0.988 | 27.915 / 28.145 | 13.245 / 13.165 | 1.635 / 3.030         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 2.080           | 2.065            | 0.993 | 4.095 / 3.330   | 1.510 / 1.495   | 0.205 / 0.125         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 2.315           | 2.370            | 1.024 | 4.280 / 4.015   | 1.550 / 1.575   | 0.480 / 0.385         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 5.395           | 5.970            | 1.107 | 7.995 / 8.725   | 4.175 / 4.240   | 0.755 / 0.745         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 5.240           | 5.280            | 1.008 | 7.375 / 7.655   | 4.760 / 4.745   | 0.120 / 0.415         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 3.970           | 4.070            | 1.025 | 5.720 / 5.865   | 3.050 / 3.265   | 1.160 / 0.250         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.970           | 1.040            | 1.072 | 2.110 / 1.985   | 0.525 / 0.540   | 0.150 / 0.250         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.745           | 0.745            | 1.000 | 1.165 / 1.500   | 0.355 / 0.375   | 0.120 / 0.135         | 120 | not distinguishable |
| pater-noster.chant.json                    | 3.050           | 3.015            | 0.989 | 4.375 / 4.400   | 2.390 / 2.365   | 0.710 / 0.770         | 120 | not distinguishable |
| salva-nos.chant.json                       | 1.635           | 1.470            | 0.899 | 3.175 / 3.335   | 1.050 / 1.070   | 0.240 / 0.270         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.955            | –     | – / 1.865       | – / 0.520       | – / 0.175             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.980            | –     | – / 2.435       | – / 0.590       | – / 0.130             | 120 | candidate only      |
| one group of 128 notes                     | –               | 1.720            | –     | – / 2.980       | – / 1.095       | – / 0.260             | 120 | candidate only      |
| one group of 255 notes                     | –               | 2.575            | –     | – / 3.930       | – / 1.925       | – / 0.385             | 120 | candidate only      |

### firefox 159.0

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)     | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | --------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 4.420           | 3.780            | 0.855 | 7.520 / 6.320   | 2.640 / 2.600   | 0.800 / 0.660         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 20.420          | 21.300           | 1.043 | 27.620 / 27.900 | 15.540 / 15.660 | 1.280 / 1.980         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 2.920           | 2.940            | 1.007 | 6.480 / 5.380   | 1.560 / 1.620   | 0.440 / 0.560         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 3.440           | 3.780            | 1.099 | 5.380 / 6.460   | 2.120 / 2.180   | 0.620 / 0.720         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 8.960           | 9.400            | 1.049 | 12.860 / 14.300 | 5.340 / 5.660   | 0.780 / 1.080         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 8.480           | 8.500            | 1.002 | 12.760 / 12.200 | 5.300 / 5.280   | 0.540 / 0.340         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 4.500           | 4.620            | 1.027 | 7.440 / 6.980   | 3.040 / 3.080   | 1.400 / 0.700         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 1.360           | 1.240            | 0.912 | 2.600 / 2.540   | 0.520 / 0.540   | 0.360 / 0.440         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.860           | 0.880            | 1.023 | 2.960 / 1.880   | 0.440 / 0.500   | 0.260 / 0.420         | 120 | not distinguishable |
| pater-noster.chant.json                    | 3.980           | 4.080            | 1.025 | 7.140 / 7.660   | 2.380 / 2.440   | 0.640 / 0.720         | 120 | not distinguishable |
| salva-nos.chant.json                       | 2.120           | 2.120            | 1.000 | 3.780 / 4.240   | 1.220 / 1.200   | 0.280 / 0.600         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 1.920            | –     | – / 3.840       | – / 0.820       | – / 0.540             | 120 | candidate only      |
| one group of 64 notes                      | –               | 1.820            | –     | – / 4.000       | – / 0.840       | – / 0.240             | 120 | candidate only      |
| one group of 128 notes                     | –               | 2.580            | –     | – / 6.000       | – / 1.600       | – / 0.500             | 120 | candidate only      |
| one group of 255 notes                     | –               | 4.920            | –     | – / 9.840       | – / 2.600       | – / 1.840             | 120 | candidate only      |
