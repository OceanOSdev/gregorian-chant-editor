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
  "build": "development (Vite dev server, unbundled source; Node through its SSR transform)",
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
| Canticle-of-Simeon.chant.json              | 2.499           | 2.590            | 1.036 | 8.111 / 7.908   | 2.058 / 2.019 | 0.350 / 0.668         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 12.905          | 11.666           | 0.904 | 24.184 / 23.281 | 8.650 / 8.562 | 5.913 / 8.790         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 0.997           | 1.068            | 1.071 | 2.333 / 2.695   | 0.837 / 0.854 | 0.131 / 0.131         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 1.098           | 1.156            | 1.054 | 1.789 / 4.588   | 0.906 / 0.926 | 0.437 / 0.350         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 3.296           | 3.245            | 0.985 | 7.011 / 7.713   | 2.704 / 2.667 | 0.388 / 0.403         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 3.502           | 3.577            | 1.021 | 10.429 / 10.562 | 2.802 / 2.743 | 1.378 / 0.532         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 2.345           | 2.312            | 0.986 | 12.011 / 11.729 | 1.838 / 1.869 | 0.283 / 0.647         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.289           | 0.300            | 1.038 | 0.384 / 0.500   | 0.236 / 0.235 | 0.041 / 0.060         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.176           | 0.190            | 1.083 | 0.365 / 0.411   | 0.141 / 0.130 | 0.193 / 0.194         | 120 | not distinguishable |
| pater-noster.chant.json                    | 1.758           | 1.710            | 0.973 | 11.279 / 11.286 | 1.479 / 1.414 | 0.079 / 0.083         | 120 | not distinguishable |
| salva-nos.chant.json                       | 0.690           | 0.693            | 1.006 | 0.852 / 0.867   | 0.575 / 0.590 | 0.048 / 0.052         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.392            | –     | – / 0.614       | – / 0.275     | – / 0.148             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.499            | –     | – / 1.506       | – / 0.353     | – / 0.253             | 120 | candidate only      |
| one group of 128 notes                     | –               | 0.863            | –     | – / 1.126       | – / 0.659     | – / 0.111             | 120 | candidate only      |
| one group of 255 notes                     | –               | 1.444            | –     | – / 2.986       | – / 1.204     | – / 0.221             | 120 | candidate only      |

### chromium 159.0.8154.6

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.145           | 1.980            | 0.923 | 5.165 / 4.190   | 1.340 / 1.390 | 0.450 / 0.480         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 12.145          | 12.465           | 1.026 | 18.680 / 18.010 | 7.095 / 7.285 | 3.680 / 4.640         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.580           | 1.625            | 1.028 | 2.460 / 3.080   | 0.770 / 0.905 | 0.430 / 0.375         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 1.730           | 1.480            | 0.855 | 2.760 / 2.570   | 0.845 / 0.865 | 0.550 / 0.665         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 4.260           | 4.225            | 0.992 | 7.695 / 7.225   | 2.845 / 2.650 | 0.915 / 0.825         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 3.175           | 3.580            | 1.128 | 5.520 / 5.810   | 2.450 / 2.435 | 0.660 / 0.630         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 2.535           | 2.540            | 1.002 | 4.590 / 4.055   | 1.600 / 1.600 | 0.850 / 0.485         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.845           | 0.775            | 0.917 | 1.565 / 1.505   | 0.385 / 0.365 | 0.290 / 0.380         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.400           | 0.460            | 1.150 | 0.795 / 0.875   | 0.215 / 0.295 | 0.065 / 0.100         | 120 | not distinguishable |
| pater-noster.chant.json                    | 1.910           | 1.920            | 1.005 | 5.630 / 3.660   | 1.235 / 1.250 | 0.140 / 0.870         | 120 | not distinguishable |
| salva-nos.chant.json                       | 1.210           | 1.045            | 0.864 | 2.100 / 1.945   | 0.745 / 0.560 | 0.170 / 0.265         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.560            | –     | – / 1.005       | – / 0.310     | – / 0.180             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.775            | –     | – / 1.410       | – / 0.365     | – / 0.110             | 120 | candidate only      |
| one group of 128 notes                     | –               | 1.430            | –     | – / 2.650       | – / 0.670     | – / 0.650             | 120 | candidate only      |
| one group of 255 notes                     | –               | 1.985            | –     | – / 3.400       | – / 1.135     | – / 0.460             | 120 | candidate only      |

### firefox 159.0

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.580           | 2.660            | 1.031 | 4.680 / 4.360   | 1.520 / 1.440 | 0.960 / 0.840         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 13.280          | 13.240           | 0.997 | 18.580 / 20.920 | 7.760 / 7.940 | 2.840 / 2.600         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.760           | 1.880            | 1.068 | 3.040 / 3.700   | 0.860 / 0.980 | 0.300 / 0.160         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 2.080           | 2.260            | 1.087 | 3.580 / 3.660   | 1.100 / 1.200 | 0.600 / 0.500         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 5.500           | 5.360            | 0.975 | 11.360 / 10.480 | 2.800 / 2.820 | 2.920 / 2.940         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 5.320           | 5.160            | 0.970 | 9.100 / 9.700   | 2.720 / 2.740 | 3.060 / 2.320         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 3.260           | 2.960            | 0.908 | 5.340 / 4.840   | 1.860 / 1.840 | 1.120 / 0.280         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.660           | 0.640            | 0.970 | 1.080 / 1.120   | 0.280 / 0.260 | 0.120 / 0.160         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.540           | 0.580            | 1.074 | 1.360 / 1.220   | 0.240 / 0.300 | 0.120 / 0.020         | 120 | not distinguishable |
| pater-noster.chant.json                    | 2.380           | 2.160            | 0.908 | 5.240 / 3.800   | 1.320 / 1.300 | 0.780 / 0.540         | 120 | not distinguishable |
| salva-nos.chant.json                       | 1.340           | 1.320            | 0.985 | 2.480 / 2.280   | 0.720 / 0.640 | 0.400 / 0.200         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.760            | –     | – / 1.420       | – / 0.440     | – / 0.160             | 120 | candidate only      |
| one group of 64 notes                      | –               | 1.000            | –     | – / 2.380       | – / 0.420     | – / 0.200             | 120 | candidate only      |
| one group of 128 notes                     | –               | 1.600            | –     | – / 4.180       | – / 0.860     | – / 0.400             | 120 | candidate only      |
| one group of 255 notes                     | –               | 2.700            | –     | – / 6.860       | – / 1.400     | – / 1.740             | 120 | candidate only      |
