# Layout timing comparison (steady; diagnostic)

```json
{
  "sides": [
    {
      "label": "base-3623ba7",
      "ref": "3623ba72968e7e8a39e07ac10f0f677ab51c3e8d",
      "sha": "3623ba72968e7e8a39e07ac10f0f677ab51c3e8d"
    },
    {
      "label": "prev-3056403",
      "ref": "30564035c06267ce76490e174b105d0854d9e665",
      "sha": "30564035c06267ce76490e174b105d0854d9e665"
    },
    {
      "label": "cand-a135430",
      "ref": "a13543082462fe904270685139a213b8e091b6e6",
      "sha": "a13543082462fe904270685139a213b8e091b6e6"
    },
    {
      "label": "cand-a135430-aa",
      "ref": "a13543082462fe904270685139a213b8e091b6e6",
      "sha": "a13543082462fe904270685139a213b8e091b6e6"
    }
  ],
  "mode": "steady",
  "rounds": 8,
  "protocol": {
    "warmups": 0,
    "repetitions": 400,
    "order": "every case each round; side order rotated by one per round",
    "browsers": "a fresh page per series",
    "node": "one process"
  },
  "node": "v24.12.0",
  "platform": "linux 6.17.9-76061709-generic",
  "cpu": "Intel(R) Core(TM) Ultra 7 255H",
  "cpus": 16,
  "loadAverage": {
    "before": [2.03, 2.37, 3.48],
    "after": [2.5, 2.41, 3.12]
  },
  "playwright": "1.65.1",
  "build": "optimized (vite build, minified, es2022), one bundle per side",
  "browsers": {
    "firefox": {
      "version": "159.0",
      "crossOriginIsolated": true,
      "pages": 64
    }
  }
}
```

### Node

#### calls 1–5

| Case                    | Side            | Median | p95    | min   | Series spread | n   | Series medians                                         |
| ----------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | ------------------------------------------------------ |
| pater-noster.chant.json | base-3623ba7    | 2.416  | 12.332 | 1.644 | 6.580         | 40  | 8.520 2.087 1.940 2.626 2.892 2.422 2.380 2.080        |
| pater-noster.chant.json | prev-3056403    | 2.406  | 13.243 | 1.784 | 0.989         | 40  | 3.037 2.683 2.124 2.151 2.614 2.048 2.215 2.713        |
| pater-noster.chant.json | cand-a135430    | 2.516  | 19.104 | 1.676 | 5.603         | 40  | 7.711 3.347 2.151 2.357 2.108 2.273 2.995 2.376        |
| pater-noster.chant.json | cand-a135430-aa | 2.377  | 12.410 | 1.668 | 2.260         | 40  | 4.337 2.191 2.377 2.371 2.159 2.572 2.118 2.078        |
| Dies-Irae.chant.json    | base-3623ba7    | 11.481 | 26.277 | 8.281 | 6.604         | 40  | 15.718 9.114 11.481 10.668 10.996 13.103 10.935 11.464 |
| Dies-Irae.chant.json    | prev-3056403    | 12.438 | 25.940 | 8.538 | 7.042         | 40  | 16.960 9.925 11.482 9.919 14.690 12.438 11.564 10.949  |
| Dies-Irae.chant.json    | cand-a135430    | 12.657 | 42.235 | 8.066 | 10.514        | 40  | 13.682 10.045 9.903 9.843 14.266 20.357 11.873 12.372  |
| Dies-Irae.chant.json    | cand-a135430-aa | 12.915 | 24.176 | 8.034 | 10.213        | 40  | 16.982 18.976 9.454 12.077 10.627 9.961 8.762 13.045   |

| Case                    | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| ----------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json | prev-3056403 ÷ base-3623ba7    | 0.996 | -0.009     | 6.580      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ base-3623ba7    | 1.042 | 0.101      | 6.580      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.984 | -0.038     | 6.580      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ prev-3056403    | 1.046 | 0.110      | 5.603      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.988 | -0.029     | 2.260      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.945 | -0.139     | 5.603      | not distinguishable |
| Dies-Irae.chant.json    | prev-3056403 ÷ base-3623ba7    | 1.083 | 0.958      | 7.042      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ base-3623ba7    | 1.102 | 1.176      | 10.514     | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ base-3623ba7 | 1.125 | 1.434      | 10.213     | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ prev-3056403    | 1.018 | 0.219      | 10.514     | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ prev-3056403 | 1.038 | 0.476      | 10.213     | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ cand-a135430 | 1.020 | 0.258      | 10.514     | not distinguishable |

#### calls 6–35

| Case                    | Side            | Median | p95    | min   | Series spread | n   | Series medians                                      |
| ----------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | --------------------------------------------------- |
| pater-noster.chant.json | base-3623ba7    | 1.649  | 9.214  | 1.300 | 0.473         | 240 | 1.931 1.590 1.458 1.864 1.826 1.698 1.463 1.503     |
| pater-noster.chant.json | prev-3056403    | 1.723  | 8.762  | 1.324 | 0.523         | 240 | 1.952 2.039 1.517 1.692 1.684 1.602 1.632 1.808     |
| pater-noster.chant.json | cand-a135430    | 1.755  | 8.940  | 1.362 | 0.503         | 240 | 2.050 2.020 1.547 1.794 1.606 1.719 1.806 1.801     |
| pater-noster.chant.json | cand-a135430-aa | 1.685  | 9.622  | 1.361 | 0.695         | 240 | 2.206 1.669 1.606 1.695 1.630 1.766 1.685 1.511     |
| Dies-Irae.chant.json    | base-3623ba7    | 10.121 | 21.180 | 7.703 | 2.560         | 240 | 11.445 8.891 9.264 10.166 8.885 9.635 11.406 10.766 |
| Dies-Irae.chant.json    | prev-3056403    | 10.421 | 27.031 | 7.895 | 2.727         | 240 | 11.655 9.582 10.601 8.928 9.202 10.108 11.104 9.537 |
| Dies-Irae.chant.json    | cand-a135430    | 9.637  | 19.582 | 7.617 | 1.825         | 240 | 10.346 9.055 10.177 8.522 9.125 10.270 9.323 9.225  |
| Dies-Irae.chant.json    | cand-a135430-aa | 10.088 | 21.275 | 7.743 | 4.737         | 240 | 9.894 10.799 8.609 9.000 10.415 8.993 9.332 13.346  |

| Case                    | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| ----------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json | prev-3056403 ÷ base-3623ba7    | 1.045 | 0.075      | 0.523      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ base-3623ba7    | 1.064 | 0.106      | 0.503      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ base-3623ba7 | 1.022 | 0.036      | 0.695      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ prev-3056403    | 1.018 | 0.032      | 0.523      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.978 | -0.038     | 0.695      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.960 | -0.070     | 0.695      | not distinguishable |
| Dies-Irae.chant.json    | prev-3056403 ÷ base-3623ba7    | 1.030 | 0.301      | 2.727      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ base-3623ba7    | 0.952 | -0.483     | 2.560      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ base-3623ba7 | 0.997 | -0.033     | 4.737      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ prev-3056403    | 0.925 | -0.784     | 2.727      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ prev-3056403 | 0.968 | -0.334     | 4.737      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ cand-a135430 | 1.047 | 0.450      | 4.737      | not distinguishable |

#### calls 201–400 (steady)

| Case                    | Side            | Median | p95    | min   | Series spread | n    | Series medians                                      |
| ----------------------- | --------------- | ------ | ------ | ----- | ------------- | ---- | --------------------------------------------------- |
| pater-noster.chant.json | base-3623ba7    | 1.455  | 9.404  | 1.219 | 0.300         | 1600 | 1.464 1.375 1.379 1.546 1.333 1.632 1.332 1.563     |
| pater-noster.chant.json | prev-3056403    | 1.610  | 15.962 | 1.229 | 0.372         | 1600 | 1.797 1.662 1.596 1.649 1.425 1.460 1.459 1.757     |
| pater-noster.chant.json | cand-a135430    | 1.501  | 10.460 | 1.219 | 0.347         | 1600 | 1.663 1.414 1.384 1.376 1.317 1.647 1.544 1.617     |
| pater-noster.chant.json | cand-a135430-aa | 1.465  | 10.140 | 1.223 | 0.345         | 1600 | 1.670 1.372 1.478 1.534 1.399 1.600 1.325 1.377     |
| Dies-Irae.chant.json    | base-3623ba7    | 9.465  | 20.690 | 7.579 | 1.457         | 1600 | 8.741 9.484 9.851 8.762 9.883 10.198 8.804 8.828    |
| Dies-Irae.chant.json    | prev-3056403    | 10.114 | 26.604 | 7.647 | 1.846         | 1600 | 9.006 10.114 8.960 9.910 10.806 10.219 9.650 10.787 |
| Dies-Irae.chant.json    | cand-a135430    | 9.795  | 20.928 | 7.508 | 1.353         | 1600 | 10.009 9.850 8.739 10.071 9.729 8.812 9.957 10.093  |
| Dies-Irae.chant.json    | cand-a135430-aa | 9.717  | 20.929 | 7.600 | 1.524         | 1600 | 10.209 8.750 9.941 10.274 8.903 9.948 10.176 9.004  |

| Case                    | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| ----------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json | prev-3056403 ÷ base-3623ba7    | 1.107 | 0.155      | 0.372      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ base-3623ba7    | 1.032 | 0.046      | 0.347      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ base-3623ba7 | 1.007 | 0.011      | 0.345      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ prev-3056403    | 0.932 | -0.109     | 0.372      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.910 | -0.144     | 0.372      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.977 | -0.035     | 0.347      | not distinguishable |
| Dies-Irae.chant.json    | prev-3056403 ÷ base-3623ba7    | 1.068 | 0.648      | 1.846      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ base-3623ba7    | 1.035 | 0.330      | 1.457      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ base-3623ba7 | 1.027 | 0.252      | 1.524      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ prev-3056403    | 0.968 | -0.319     | 1.846      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ prev-3056403 | 0.961 | -0.396     | 1.846      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ cand-a135430 | 0.992 | -0.078     | 1.524      | not distinguishable |

### firefox 159.0

#### calls 1–5

| Case                    | Side            | Median | p95    | min    | Series spread | n   | Series medians                                          |
| ----------------------- | --------------- | ------ | ------ | ------ | ------------- | --- | ------------------------------------------------------- |
| pater-noster.chant.json | base-3623ba7    | 6.040  | 18.700 | 3.520  | 2.860         | 40  | 5.120 5.920 7.100 6.500 6.040 6.340 6.080 4.240         |
| pater-noster.chant.json | prev-3056403    | 5.720  | 16.840 | 3.840  | 1.640         | 40  | 4.920 5.840 6.560 6.120 6.180 5.720 5.480 5.120         |
| pater-noster.chant.json | cand-a135430    | 5.400  | 16.920 | 3.480  | 1.240         | 40  | 4.600 5.400 5.060 5.840 5.500 5.140 5.720 4.720         |
| pater-noster.chant.json | cand-a135430-aa | 5.220  | 17.280 | 3.480  | 1.800         | 40  | 5.140 4.680 5.620 5.420 4.580 4.580 5.840 6.380         |
| Dies-Irae.chant.json    | base-3623ba7    | 22.500 | 41.620 | 12.180 | 8.500         | 40  | 21.320 25.520 21.520 26.560 18.180 19.040 26.680 20.580 |
| Dies-Irae.chant.json    | prev-3056403    | 21.800 | 38.860 | 13.180 | 6.720         | 40  | 24.220 22.840 21.800 25.240 21.440 19.520 19.900 18.520 |
| Dies-Irae.chant.json    | cand-a135430    | 21.160 | 44.140 | 12.220 | 7.440         | 40  | 20.460 19.520 23.300 18.700 25.320 17.880 19.780 21.420 |
| Dies-Irae.chant.json    | cand-a135430-aa | 23.480 | 41.520 | 14.120 | 4.040         | 40  | 25.840 24.160 22.820 21.800 23.480 23.080 24.260 24.880 |

| Case                    | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| ----------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json | prev-3056403 ÷ base-3623ba7    | 0.947 | -0.320     | 2.860      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ base-3623ba7    | 0.894 | -0.640     | 2.860      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.864 | -0.820     | 2.860      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ prev-3056403    | 0.944 | -0.320     | 1.640      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.913 | -0.500     | 1.800      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.967 | -0.180     | 1.800      | not distinguishable |
| Dies-Irae.chant.json    | prev-3056403 ÷ base-3623ba7    | 0.969 | -0.700     | 8.500      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ base-3623ba7    | 0.940 | -1.340     | 8.500      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ base-3623ba7 | 1.044 | 0.980      | 8.500      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ prev-3056403    | 0.971 | -0.640     | 7.440      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ prev-3056403 | 1.077 | 1.680      | 6.720      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ cand-a135430 | 1.110 | 2.320      | 7.440      | not distinguishable |

#### calls 6–35

| Case                    | Side            | Median | p95    | min   | Series spread | n   | Series medians                                          |
| ----------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | ------------------------------------------------------- |
| pater-noster.chant.json | base-3623ba7    | 2.420  | 4.520  | 1.240 | 1.020         | 240 | 2.920 2.780 2.200 2.700 2.680 2.620 1.900 1.960         |
| pater-noster.chant.json | prev-3056403    | 2.340  | 4.580  | 1.360 | 0.980         | 240 | 1.840 2.820 2.740 2.500 2.340 2.280 2.380 2.340         |
| pater-noster.chant.json | cand-a135430    | 2.160  | 4.100  | 1.260 | 0.700         | 240 | 2.000 2.040 2.300 2.100 2.280 2.620 2.220 1.920         |
| pater-noster.chant.json | cand-a135430-aa | 2.180  | 4.360  | 1.240 | 0.980         | 240 | 2.460 1.580 1.960 2.440 2.260 2.020 2.280 2.560         |
| Dies-Irae.chant.json    | base-3623ba7    | 13.440 | 21.000 | 7.480 | 2.860         | 240 | 13.640 15.120 12.260 14.700 12.480 12.260 13.940 12.280 |
| Dies-Irae.chant.json    | prev-3056403    | 12.960 | 21.500 | 7.620 | 2.200         | 240 | 12.720 14.920 13.100 12.920 12.800 14.040 12.760 12.920 |
| Dies-Irae.chant.json    | cand-a135430    | 13.300 | 18.940 | 7.500 | 2.020         | 240 | 14.320 13.120 13.260 12.540 14.560 12.620 13.500 13.520 |
| Dies-Irae.chant.json    | cand-a135430-aa | 13.380 | 23.380 | 7.580 | 3.000         | 240 | 14.420 12.780 13.160 12.060 12.420 14.400 12.560 15.060 |

| Case                    | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| ----------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json | prev-3056403 ÷ base-3623ba7    | 0.967 | -0.080     | 1.020      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ base-3623ba7    | 0.893 | -0.260     | 1.020      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.901 | -0.240     | 1.020      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ prev-3056403    | 0.923 | -0.180     | 0.980      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.932 | -0.160     | 0.980      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ cand-a135430 | 1.009 | 0.020      | 0.980      | not distinguishable |
| Dies-Irae.chant.json    | prev-3056403 ÷ base-3623ba7    | 0.964 | -0.480     | 2.860      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ base-3623ba7    | 0.990 | -0.140     | 2.860      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ base-3623ba7 | 0.996 | -0.060     | 3.000      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ prev-3056403    | 1.026 | 0.340      | 2.200      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ prev-3056403 | 1.032 | 0.420      | 3.000      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ cand-a135430 | 1.006 | 0.080      | 3.000      | not distinguishable |

#### calls 201–400 (steady)

| Case                    | Side            | Median | p95    | min   | Series spread | n    | Series medians                                   |
| ----------------------- | --------------- | ------ | ------ | ----- | ------------- | ---- | ------------------------------------------------ |
| pater-noster.chant.json | base-3623ba7    | 1.340  | 2.040  | 1.120 | 0.200         | 1600 | 1.240 1.440 1.420 1.440 1.440 1.240 1.240 1.260  |
| pater-noster.chant.json | prev-3056403    | 1.320  | 2.040  | 1.100 | 0.240         | 1600 | 1.280 1.280 1.420 1.460 1.320 1.300 1.220 1.300  |
| pater-noster.chant.json | cand-a135430    | 1.260  | 2.020  | 1.080 | 0.280         | 1600 | 1.240 1.180 1.200 1.220 1.300 1.240 1.240 1.460  |
| pater-noster.chant.json | cand-a135430-aa | 1.320  | 1.960  | 1.100 | 0.240         | 1600 | 1.340 1.280 1.360 1.480 1.320 1.260 1.280 1.240  |
| Dies-Irae.chant.json    | base-3623ba7    | 9.180  | 13.000 | 7.120 | 1.460         | 1600 | 8.500 9.080 9.440 8.920 9.620 9.480 8.160 9.380  |
| Dies-Irae.chant.json    | prev-3056403    | 8.960  | 12.880 | 7.100 | 1.500         | 1600 | 9.460 8.340 8.460 9.680 8.180 9.020 9.260 8.540  |
| Dies-Irae.chant.json    | cand-a135430    | 9.240  | 13.180 | 7.120 | 1.700         | 1600 | 8.340 10.040 9.540 9.040 9.600 9.080 8.840 8.820 |
| Dies-Irae.chant.json    | cand-a135430-aa | 9.060  | 12.900 | 7.180 | 1.540         | 1600 | 8.820 9.720 8.260 9.640 9.340 8.180 9.220 8.700  |

| Case                    | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| ----------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json | prev-3056403 ÷ base-3623ba7    | 0.985 | -0.020     | 0.240      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ base-3623ba7    | 0.940 | -0.080     | 0.280      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.985 | -0.020     | 0.240      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ prev-3056403    | 0.955 | -0.060     | 0.280      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ prev-3056403 | 1.000 | 0.000      | 0.240      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ cand-a135430 | 1.048 | 0.060      | 0.280      | not distinguishable |
| Dies-Irae.chant.json    | prev-3056403 ÷ base-3623ba7    | 0.976 | -0.220     | 1.500      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ base-3623ba7    | 1.007 | 0.060      | 1.700      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ base-3623ba7 | 0.987 | -0.120     | 1.540      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ prev-3056403    | 1.031 | 0.280      | 1.700      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ prev-3056403 | 1.011 | 0.100      | 1.540      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ cand-a135430 | 0.981 | -0.180     | 1.700      | not distinguishable |
