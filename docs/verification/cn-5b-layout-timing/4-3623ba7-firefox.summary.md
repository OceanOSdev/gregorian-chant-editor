# Layout timing

```json
{
  "baseline": {
    "ref": "3623ba72968e7e8a39e07ac10f0f677ab51c3e8d",
    "sha": "3623ba72968e7e8a39e07ac10f0f677ab51c3e8d"
  },
  "candidate": {
    "ref": "7696746",
    "sha": "7696746cf3f9159e8c41319253d17eb10010cd2c"
  },
  "node": "v24.12.0",
  "platform": "linux 6.17.9-76061709-generic",
  "cpu": "Intel(R) Core(TM) Ultra 7 255H",
  "cpus": 16,
  "playwright": "1.65.1",
  "build": "optimized (vite build, minified, es2022)",
  "protocol": {
    "rounds": 6,
    "warmups": 5,
    "repetitions": 30
  },
  "browsers": {
    "firefox": {
      "version": "159.0",
      "crossOriginIsolated": true
    }
  }
}
```

### Node

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 2.386           | 2.411            | 1.011 | 7.502 / 7.374   | 1.613 / 1.645 | 0.653 / 0.908         | 180 | not distinguishable |
| Dies-Irae.chant.json                       | 10.284          | 10.470           | 1.018 | 20.637 / 19.639 | 7.616 / 7.851 | 3.006 / 3.932         | 180 | not distinguishable |
| In-manus-tuas.chant.json                   | 0.967           | 0.967            | 1.001 | 2.058 / 1.356   | 0.774 / 0.776 | 0.209 / 0.177         | 180 | not distinguishable |
| Kyrie-XI.chant.json                        | 1.058           | 1.104            | 1.044 | 1.423 / 1.783   | 0.867 / 0.860 | 0.074 / 0.163         | 180 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 3.381           | 3.280            | 0.970 | 7.147 / 7.310   | 2.505 / 2.585 | 0.607 / 0.928         | 180 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 3.225           | 3.221            | 0.999 | 10.603 / 10.391 | 2.380 / 2.452 | 1.008 / 0.876         | 180 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 1.821           | 1.857            | 1.020 | 10.047 / 11.077 | 1.636 / 1.634 | 0.237 / 0.235         | 180 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.235           | 0.234            | 0.997 | 0.311 / 0.327   | 0.211 / 0.209 | 0.051 / 0.085         | 180 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.139           | 0.135            | 0.976 | 0.174 / 0.173   | 0.117 / 0.116 | 0.009 / 0.029         | 180 | not distinguishable |
| pater-noster.chant.json                    | 1.482           | 1.491            | 1.006 | 10.211 / 9.790  | 1.244 / 1.245 | 0.249 / 0.189         | 180 | not distinguishable |
| salva-nos.chant.json                       | 0.586           | 0.555            | 0.949 | 1.326 / 0.723   | 0.502 / 0.502 | 0.604 / 0.056         | 180 | not distinguishable |
| one group of 46 notes                      | –               | 0.275            | –     | – / 0.368       | – / 0.219     | – / 0.071             | 180 | candidate only      |
| one group of 64 notes                      | –               | 0.335            | –     | – / 0.520       | – / 0.271     | – / 0.072             | 180 | candidate only      |
| one group of 128 notes                     | –               | 0.681            | –     | – / 0.901       | – / 0.563     | – / 0.138             | 180 | candidate only      |
| one group of 255 notes                     | –               | 1.169            | –     | – / 1.877       | – / 1.073     | – / 0.134             | 180 | candidate only      |

### firefox 159.0

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 1.620           | 1.760            | 1.086 | 3.460 / 3.560   | 1.280 / 1.360 | 1.180 / 1.720         | 180 | not distinguishable |
| Dies-Irae.chant.json                       | 8.520           | 9.080            | 1.066 | 12.160 / 12.620 | 7.120 / 7.960 | 1.720 / 0.800         | 180 | not distinguishable |
| In-manus-tuas.chant.json                   | 0.720           | 0.760            | 1.056 | 1.000 / 1.240   | 0.640 / 0.660 | 0.120 / 0.300         | 180 | not distinguishable |
| Kyrie-XI.chant.json                        | 0.900           | 0.900            | 1.000 | 1.120 / 1.200   | 0.720 / 0.760 | 0.060 / 0.080         | 180 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 3.000           | 3.160            | 1.053 | 4.220 / 4.500   | 2.420 / 2.700 | 0.360 / 0.160         | 180 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 3.020           | 3.180            | 1.053 | 4.320 / 4.880   | 2.460 / 2.580 | 0.460 / 0.380         | 180 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 1.580           | 1.640            | 1.038 | 2.180 / 2.460   | 1.400 / 1.500 | 0.220 / 0.220         | 180 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.200           | 0.200            | 1.000 | 0.260 / 0.240   | 0.180 / 0.180 | 0.040 / 0.020         | 180 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.100           | 0.100            | 1.000 | 0.100 / 0.120   | 0.080 / 0.080 | 0.000 / 0.000         | 180 | not distinguishable |
| pater-noster.chant.json                    | 1.220           | 1.340            | 1.098 | 1.760 / 1.900   | 1.100 / 1.140 | 0.140 / 0.080         | 180 | not distinguishable |
| salva-nos.chant.json                       | 0.460           | 0.480            | 1.043 | 0.560 / 0.580   | 0.440 / 0.440 | 0.020 / 0.060         | 180 | not distinguishable |
| one group of 46 notes                      | –               | 0.240            | –     | – / 0.400       | – / 0.200     | – / 0.140             | 180 | candidate only      |
| one group of 64 notes                      | –               | 0.300            | –     | – / 0.360       | – / 0.260     | – / 0.040             | 180 | candidate only      |
| one group of 128 notes                     | –               | 0.620            | –     | – / 0.740       | – / 0.580     | – / 0.060             | 180 | candidate only      |
| one group of 255 notes                     | –               | 1.280            | –     | – / 1.640       | – / 1.140     | – / 0.220             | 180 | candidate only      |
