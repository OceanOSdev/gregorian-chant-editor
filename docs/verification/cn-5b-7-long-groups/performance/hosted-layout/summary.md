# Layout timing

```json
{
  "baseline": {
    "ref": "3623ba72968e7e8a39e07ac10f0f677ab51c3e8d",
    "sha": "3623ba72968e7e8a39e07ac10f0f677ab51c3e8d"
  },
  "candidate": {
    "ref": "674e29fbbea7453dbaf8a42a9dc8fda2c56af7c3",
    "sha": "674e29fbbea7453dbaf8a42a9dc8fda2c56af7c3"
  },
  "node": "v24.18.0",
  "platform": "linux 7.0.0-1021-aws",
  "cpu": "Intel(R) Xeon(R) 6975P-C",
  "cpus": 4,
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

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)     | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | --------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.236           | 2.281            | 1.020 | 4.977 / 4.323   | 1.854 / 1.837   | 1.194 / 1.016         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 12.511          | 12.238           | 0.978 | 20.070 / 19.226 | 10.375 / 10.309 | 3.066 / 2.113         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.208           | 1.206            | 0.998 | 1.796 / 1.901   | 1.066 / 1.107   | 0.347 / 0.127         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 1.342           | 1.398            | 1.042 | 2.187 / 2.278   | 1.192 / 1.223   | 0.337 / 0.469         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 4.049           | 3.916            | 0.967 | 7.111 / 6.497   | 3.287 / 3.363   | 0.963 / 1.494         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 3.726           | 3.835            | 1.029 | 7.606 / 8.574   | 3.411 / 3.531   | 0.344 / 1.343         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 2.300           | 2.270            | 0.987 | 7.564 / 7.070   | 2.135 / 2.189   | 0.051 / 0.132         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.297           | 0.296            | 0.995 | 0.348 / 0.366   | 0.269 / 0.271   | 0.042 / 0.044         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.156           | 0.154            | 0.994 | 0.268 / 0.188   | 0.147 / 0.145   | 0.027 / 0.003         | 120 | not distinguishable |
| pater-noster.chant.json                    | 1.835           | 1.854            | 1.011 | 6.136 / 5.534   | 1.654 / 1.634   | 0.223 / 0.363         | 120 | not distinguishable |
| salva-nos.chant.json                       | 0.728           | 0.747            | 1.027 | 0.883 / 1.252   | 0.670 / 0.679   | 0.017 / 0.066         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.391            | –     | – / 0.709       | – / 0.318       | – / 0.113             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.435            | –     | – / 0.570       | – / 0.383       | – / 0.015             | 120 | candidate only      |
| one group of 128 notes                     | –               | 0.904            | –     | – / 1.591       | – / 0.826       | – / 0.040             | 120 | candidate only      |
| one group of 255 notes                     | –               | 1.687            | –     | – / 2.547       | – / 1.600       | – / 0.078             | 120 | candidate only      |

### chromium 159.0.8154.6

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.375           | 2.370            | 0.998 | 3.720 / 3.600   | 1.865 / 1.835 | 0.230 / 0.165         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 12.675          | 12.250           | 0.966 | 17.235 / 15.895 | 9.210 / 9.210 | 1.795 / 1.675         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.580           | 1.570            | 0.994 | 2.755 / 2.535   | 1.080 / 1.045 | 0.015 / 0.245         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 1.775           | 1.650            | 0.930 | 3.140 / 2.790   | 1.145 / 1.135 | 0.175 / 0.090         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 4.025           | 3.850            | 0.957 | 5.885 / 5.155   | 2.945 / 2.960 | 0.385 / 0.165         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 3.805           | 3.745            | 0.984 | 5.045 / 4.340   | 3.430 / 3.395 | 0.330 / 0.160         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 2.710           | 2.700            | 0.996 | 4.000 / 3.915   | 2.110 / 2.115 | 0.345 / 0.315         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.655           | 0.700            | 1.069 | 1.290 / 1.320   | 0.350 / 0.365 | 0.095 / 0.085         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.465           | 0.505            | 1.086 | 0.855 / 0.905   | 0.240 / 0.255 | 0.065 / 0.060         | 120 | not distinguishable |
| pater-noster.chant.json                    | 2.170           | 2.130            | 0.982 | 3.295 / 3.090   | 1.650 / 1.650 | 0.220 / 0.110         | 120 | not distinguishable |
| salva-nos.chant.json                       | 1.145           | 1.155            | 1.009 | 2.245 / 2.675   | 0.750 / 0.750 | 0.110 / 0.205         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 0.690            | –     | – / 1.695       | – / 0.345     | – / 0.150             | 120 | candidate only      |
| one group of 64 notes                      | –               | 0.760            | –     | – / 1.300       | – / 0.390     | – / 0.145             | 120 | candidate only      |
| one group of 128 notes                     | –               | 1.205            | –     | – / 2.100       | – / 0.770     | – / 0.235             | 120 | candidate only      |
| one group of 255 notes                     | –               | 1.995            | –     | – / 3.090       | – / 1.340     | – / 0.285             | 120 | candidate only      |

### firefox 159.0

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)    | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | -------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.680           | 2.780            | 1.037 | 4.840 / 5.240   | 1.740 / 1.780  | 0.760 / 0.200         | 120 | not distinguishable |
| Dies-Irae.chant.json                       | 15.060          | 14.980           | 0.995 | 19.480 / 19.840 | 10.240 / 9.900 | 1.520 / 0.800         | 120 | not distinguishable |
| In-manus-tuas.chant.json                   | 1.980           | 1.960            | 0.990 | 4.180 / 3.980   | 1.040 / 1.040  | 0.160 / 0.540         | 120 | not distinguishable |
| Kyrie-XI.chant.json                        | 2.400           | 2.480            | 1.033 | 3.560 / 4.060   | 1.400 / 1.420  | 0.060 / 0.180         | 120 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 5.520           | 6.000            | 1.087 | 10.240 / 10.600 | 3.760 / 3.760  | 1.200 / 0.620         | 120 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 4.960           | 4.940            | 0.996 | 9.920 / 8.980   | 3.560 / 3.640  | 1.940 / 0.800         | 120 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 2.720           | 3.240            | 1.191 | 5.240 / 5.840   | 2.040 / 2.040  | 0.520 / 0.640         | 120 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.860           | 0.920            | 1.070 | 2.360 / 1.720   | 0.320 / 0.380  | 0.120 / 0.220         | 120 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.660           | 0.640            | 0.970 | 1.660 / 2.000   | 0.300 / 0.300  | 0.200 / 0.180         | 120 | not distinguishable |
| pater-noster.chant.json                    | 2.680           | 2.740            | 1.022 | 4.960 / 4.800   | 1.600 / 1.620  | 0.700 / 0.680         | 120 | not distinguishable |
| salva-nos.chant.json                       | 1.740           | 1.720            | 0.989 | 3.940 / 4.120   | 0.840 / 0.860  | 0.880 / 0.420         | 120 | not distinguishable |
| one group of 46 notes                      | –               | 1.020            | –     | – / 2.080       | – / 0.520      | – / 0.140             | 120 | candidate only      |
| one group of 64 notes                      | –               | 1.340            | –     | – / 3.380       | – / 0.600      | – / 0.180             | 120 | candidate only      |
| one group of 128 notes                     | –               | 1.680            | –     | – / 4.240       | – / 1.080      | – / 0.320             | 120 | candidate only      |
| one group of 255 notes                     | –               | 3.480            | –     | – / 7.840       | – / 1.780      | – / 1.420             | 120 | candidate only      |
