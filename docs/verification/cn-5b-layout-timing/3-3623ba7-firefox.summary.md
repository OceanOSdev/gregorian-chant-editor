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
| Canticle-of-Simeon.chant.json              | 2.011           | 2.056            | 1.023 | 6.915 / 7.339   | 1.530 / 1.594 | 0.296 / 1.085         | 180 | not distinguishable |
| Dies-Irae.chant.json                       | 10.174          | 10.204           | 1.003 | 20.440 / 20.351 | 7.796 / 7.611 | 6.577 / 2.988         | 180 | not distinguishable |
| In-manus-tuas.chant.json                   | 0.930           | 0.991            | 1.066 | 2.336 / 2.243   | 0.777 / 0.783 | 0.686 / 0.622         | 180 | not distinguishable |
| Kyrie-XI.chant.json                        | 1.056           | 1.161            | 1.099 | 1.858 / 2.465   | 0.823 / 0.887 | 0.278 / 0.793         | 180 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 3.768           | 3.924            | 1.041 | 7.692 / 7.798   | 2.780 / 2.719 | 0.951 / 0.684         | 180 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 3.367           | 3.239            | 0.962 | 10.143 / 10.723 | 2.429 / 2.445 | 1.793 / 1.786         | 180 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 1.854           | 1.875            | 1.011 | 11.059 / 11.091 | 1.640 / 1.659 | 0.168 / 0.178         | 180 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.236           | 0.241            | 1.023 | 0.293 / 0.321   | 0.214 / 0.215 | 0.041 / 0.039         | 180 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.142           | 0.141            | 0.997 | 0.178 / 0.175   | 0.118 / 0.115 | 0.030 / 0.036         | 180 | not distinguishable |
| pater-noster.chant.json                    | 1.443           | 1.417            | 0.982 | 10.238 / 11.178 | 1.257 / 1.248 | 0.155 / 0.222         | 180 | not distinguishable |
| salva-nos.chant.json                       | 0.592           | 0.586            | 0.991 | 0.940 / 1.352   | 0.504 / 0.503 | 0.177 / 0.103         | 180 | not distinguishable |
| one group of 46 notes                      | –               | 0.281            | –     | – / 0.482       | – / 0.216     | – / 0.180             | 180 | candidate only      |
| one group of 64 notes                      | –               | 0.332            | –     | – / 0.411       | – / 0.271     | – / 0.077             | 180 | candidate only      |
| one group of 128 notes                     | –               | 0.676            | –     | – / 0.956       | – / 0.568     | – / 0.156             | 180 | candidate only      |
| one group of 255 notes                     | –               | 1.283            | –     | – / 2.550       | – / 1.082     | – / 0.216             | 180 | candidate only      |

### firefox 159.0

Milliseconds per `layoutChant` call.

| Case                                       | Baseline median | Candidate median | Ratio | p95 (b / c)     | min (b / c)   | Series spread (b / c) | n   | Verdict             |
| ------------------------------------------ | --------------- | ---------------- | ----- | --------------- | ------------- | --------------------- | --- | ------------------- |
| Canticle-of-Simeon.chant.json              | 1.720           | 1.740            | 1.012 | 4.000 / 3.160   | 1.380 / 1.380 | 1.660 / 0.960         | 180 | not distinguishable |
| Dies-Irae.chant.json                       | 9.080           | 9.040            | 0.996 | 13.380 / 12.680 | 7.520 / 7.900 | 1.620 / 0.720         | 180 | not distinguishable |
| In-manus-tuas.chant.json                   | 0.780           | 0.780            | 1.000 | 1.020 / 0.960   | 0.660 / 0.680 | 0.140 / 0.120         | 180 | not distinguishable |
| Kyrie-XI.chant.json                        | 0.960           | 0.960            | 1.000 | 1.320 / 1.340   | 0.760 / 0.760 | 0.220 / 0.240         | 180 | not distinguishable |
| Requiem-Aeternam-Graduale.chant.json       | 3.080           | 3.160            | 1.026 | 4.400 / 4.460   | 2.560 / 2.660 | 0.320 / 0.260         | 180 | not distinguishable |
| Salve-Regina-Dominican.chant.json          | 3.000           | 3.060            | 1.020 | 4.340 / 4.380   | 2.360 / 2.460 | 0.720 / 0.580         | 180 | not distinguishable |
| Te-lucis-ante-terminum.chant.json          | 1.600           | 1.620            | 1.013 | 2.360 / 2.420   | 1.460 / 1.500 | 0.360 / 0.320         | 180 | not distinguishable |
| blessing-at-the-end-of-Compline.chant.json | 0.220           | 0.220            | 1.000 | 0.260 / 0.280   | 0.180 / 0.180 | 0.020 / 0.040         | 180 | not distinguishable |
| de-profundis-antiphon.chant.json           | 0.100           | 0.100            | 1.000 | 0.120 / 0.120   | 0.080 / 0.080 | 0.000 / 0.000         | 180 | not distinguishable |
| pater-noster.chant.json                    | 1.220           | 1.280            | 1.049 | 1.700 / 1.740   | 1.120 / 1.140 | 0.200 / 0.200         | 180 | not distinguishable |
| salva-nos.chant.json                       | 0.480           | 0.480            | 1.000 | 0.600 / 0.580   | 0.440 / 0.440 | 0.040 / 0.100         | 180 | not distinguishable |
| one group of 46 notes                      | –               | 0.240            | –     | – / 0.380       | – / 0.200     | – / 0.100             | 180 | candidate only      |
| one group of 64 notes                      | –               | 0.300            | –     | – / 0.380       | – / 0.260     | – / 0.020             | 180 | candidate only      |
| one group of 128 notes                     | –               | 0.680            | –     | – / 0.820       | – / 0.580     | – / 0.080             | 180 | candidate only      |
| one group of 255 notes                     | –               | 1.220            | –     | – / 1.800       | – / 1.120     | – / 0.080             | 180 | candidate only      |
