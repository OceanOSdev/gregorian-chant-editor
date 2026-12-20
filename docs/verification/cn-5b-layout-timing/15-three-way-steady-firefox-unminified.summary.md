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
    "before": [2.5, 2.41, 3.12],
    "after": [2.45, 2.38, 2.87]
  },
  "playwright": "1.65.1",
  "build": "unminified (vite build, minify: false, es2022), one bundle per side",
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
| pater-noster.chant.json | base-3623ba7    | 2.405  | 12.233 | 1.389 | 4.510         | 40  | 6.094 2.042 4.283 2.019 2.405 2.052 1.584 2.542        |
| pater-noster.chant.json | prev-3056403    | 2.424  | 11.192 | 1.756 | 2.062         | 40  | 2.961 4.153 2.123 2.377 2.557 2.416 2.198 2.090        |
| pater-noster.chant.json | cand-a135430    | 2.727  | 13.297 | 1.954 | 2.719         | 40  | 4.884 2.515 3.958 2.561 3.075 2.165 2.215 2.353        |
| pater-noster.chant.json | cand-a135430-aa | 2.355  | 12.252 | 1.595 | 3.738         | 40  | 5.440 2.691 2.192 2.068 1.958 1.702 2.139 3.263        |
| Dies-Irae.chant.json    | base-3623ba7    | 13.813 | 24.393 | 8.520 | 9.955         | 40  | 19.232 9.277 12.677 13.813 10.292 10.372 10.208 15.979 |
| Dies-Irae.chant.json    | prev-3056403    | 14.583 | 27.930 | 8.185 | 13.336        | 40  | 22.992 9.656 11.292 13.700 14.583 10.523 18.778 14.562 |
| Dies-Irae.chant.json    | cand-a135430    | 13.435 | 21.893 | 8.692 | 6.602         | 40  | 14.549 9.525 16.127 14.612 13.435 9.924 11.095 12.020  |
| Dies-Irae.chant.json    | cand-a135430-aa | 13.906 | 22.308 | 8.185 | 5.353         | 40  | 13.906 14.947 13.434 14.936 14.119 10.943 9.696 9.594  |

| Case                    | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| ----------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json | prev-3056403 ÷ base-3623ba7    | 1.008 | 0.019      | 4.510      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ base-3623ba7    | 1.134 | 0.322      | 4.510      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.979 | -0.051     | 4.510      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ prev-3056403    | 1.125 | 0.303      | 2.719      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.971 | -0.069     | 3.738      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.864 | -0.372     | 3.738      | not distinguishable |
| Dies-Irae.chant.json    | prev-3056403 ÷ base-3623ba7    | 1.056 | 0.770      | 13.336     | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ base-3623ba7    | 0.973 | -0.378     | 9.955      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ base-3623ba7 | 1.007 | 0.093      | 9.955      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ prev-3056403    | 0.921 | -1.148     | 13.336     | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ prev-3056403 | 0.954 | -0.677     | 13.336     | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ cand-a135430 | 1.035 | 0.471      | 6.602      | not distinguishable |

#### calls 6–35

| Case                    | Side            | Median | p95    | min   | Series spread | n   | Series medians                                       |
| ----------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | ---------------------------------------------------- |
| pater-noster.chant.json | base-3623ba7    | 1.672  | 9.682  | 1.327 | 0.410         | 240 | 1.952 1.542 1.647 1.676 1.724 1.642 1.571 1.715      |
| pater-noster.chant.json | prev-3056403    | 1.759  | 10.193 | 1.376 | 0.302         | 240 | 1.878 1.873 1.662 1.698 1.795 1.577 1.826 1.786      |
| pater-noster.chant.json | cand-a135430    | 1.763  | 10.337 | 1.378 | 2.532         | 240 | 4.062 1.910 1.578 1.840 2.369 1.530 1.597 1.627      |
| pater-noster.chant.json | cand-a135430-aa | 1.667  | 5.536  | 1.320 | 1.055         | 240 | 2.539 1.632 1.484 1.612 1.778 1.508 1.666 1.897      |
| Dies-Irae.chant.json    | base-3623ba7    | 10.135 | 20.874 | 7.796 | 3.434         | 240 | 12.141 8.781 8.707 10.135 9.357 10.291 9.237 10.602  |
| Dies-Irae.chant.json    | prev-3056403    | 10.476 | 21.017 | 7.678 | 3.793         | 240 | 12.142 8.349 10.982 8.979 10.880 8.914 10.207 10.657 |
| Dies-Irae.chant.json    | cand-a135430    | 10.052 | 20.646 | 7.869 | 2.000         | 240 | 9.916 8.867 10.280 9.768 10.817 9.221 10.867 9.308   |
| Dies-Irae.chant.json    | cand-a135430-aa | 10.167 | 21.954 | 7.805 | 2.158         | 240 | 9.942 10.809 9.097 10.297 8.871 11.029 10.110 9.040  |

| Case                    | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| ----------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json | prev-3056403 ÷ base-3623ba7    | 1.052 | 0.087      | 0.410      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ base-3623ba7    | 1.055 | 0.091      | 2.532      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.997 | -0.005     | 1.055      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ prev-3056403    | 1.002 | 0.004      | 2.532      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.948 | -0.092     | 1.055      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.946 | -0.096     | 2.532      | not distinguishable |
| Dies-Irae.chant.json    | prev-3056403 ÷ base-3623ba7    | 1.034 | 0.341      | 3.793      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ base-3623ba7    | 0.992 | -0.083     | 3.434      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ base-3623ba7 | 1.003 | 0.032      | 3.434      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ prev-3056403    | 0.959 | -0.425     | 3.793      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ prev-3056403 | 0.971 | -0.309     | 3.793      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ cand-a135430 | 1.011 | 0.116      | 2.158      | not distinguishable |

#### calls 201–400 (steady)

| Case                    | Side            | Median | p95    | min   | Series spread | n    | Series medians                                     |
| ----------------------- | --------------- | ------ | ------ | ----- | ------------- | ---- | -------------------------------------------------- |
| pater-noster.chant.json | base-3623ba7    | 1.506  | 9.380  | 1.227 | 0.279         | 1600 | 1.480 1.415 1.377 1.613 1.623 1.351 1.622 1.630    |
| pater-noster.chant.json | prev-3056403    | 1.574  | 10.052 | 1.230 | 0.346         | 1600 | 1.697 1.710 1.475 1.562 1.590 1.364 1.678 1.424    |
| pater-noster.chant.json | cand-a135430    | 1.482  | 10.064 | 1.241 | 0.673         | 1600 | 2.009 1.422 1.410 1.606 1.584 1.425 1.399 1.336    |
| pater-noster.chant.json | cand-a135430-aa | 1.455  | 10.287 | 1.225 | 0.682         | 1600 | 2.033 1.384 1.351 1.354 1.352 1.433 1.518 1.649    |
| Dies-Irae.chant.json    | base-3623ba7    | 9.797  | 20.849 | 7.653 | 1.343         | 1600 | 9.856 9.764 9.525 9.082 10.054 9.387 10.302 8.959  |
| Dies-Irae.chant.json    | prev-3056403    | 9.605  | 20.522 | 7.577 | 1.226         | 1600 | 8.880 10.087 8.961 10.028 8.872 10.098 9.237 9.446 |
| Dies-Irae.chant.json    | cand-a135430    | 9.853  | 20.637 | 7.615 | 1.799         | 1600 | 10.149 9.707 8.679 9.260 9.105 10.478 8.952 10.322 |
| Dies-Irae.chant.json    | cand-a135430-aa | 9.833  | 20.989 | 7.617 | 1.979         | 1600 | 9.951 8.895 10.043 8.618 10.596 8.776 9.701 10.262 |

| Case                    | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| ----------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json | prev-3056403 ÷ base-3623ba7    | 1.045 | 0.067      | 0.346      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ base-3623ba7    | 0.984 | -0.025     | 0.673      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.966 | -0.051     | 0.682      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ prev-3056403    | 0.942 | -0.092     | 0.673      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.925 | -0.118     | 0.682      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.982 | -0.026     | 0.682      | not distinguishable |
| Dies-Irae.chant.json    | prev-3056403 ÷ base-3623ba7    | 0.980 | -0.193     | 1.343      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ base-3623ba7    | 1.006 | 0.056      | 1.799      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ base-3623ba7 | 1.004 | 0.036      | 1.979      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ prev-3056403    | 1.026 | 0.249      | 1.799      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ prev-3056403 | 1.024 | 0.229      | 1.979      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ cand-a135430 | 0.998 | -0.020     | 1.979      | not distinguishable |

### firefox 159.0

#### calls 1–5

| Case                    | Side            | Median | p95    | min    | Series spread | n   | Series medians                                          |
| ----------------------- | --------------- | ------ | ------ | ------ | ------------- | --- | ------------------------------------------------------- |
| pater-noster.chant.json | base-3623ba7    | 5.760  | 18.300 | 3.280  | 1.940         | 40  | 5.880 6.280 5.160 6.160 5.980 4.340 6.100 4.660         |
| pater-noster.chant.json | prev-3056403    | 5.740  | 17.340 | 3.800  | 1.200         | 40  | 4.940 5.740 5.720 5.720 5.680 5.880 6.140 5.300         |
| pater-noster.chant.json | cand-a135430    | 5.520  | 18.160 | 3.700  | 1.720         | 40  | 4.900 6.620 5.240 5.480 5.300 5.160 5.600 5.820         |
| pater-noster.chant.json | cand-a135430-aa | 5.840  | 33.500 | 3.380  | 3.840         | 40  | 4.540 6.240 4.960 8.380 5.200 5.280 5.840 6.140         |
| Dies-Irae.chant.json    | base-3623ba7    | 21.680 | 43.600 | 13.700 | 8.700         | 40  | 21.080 29.000 20.300 24.380 20.780 22.460 21.380 21.140 |
| Dies-Irae.chant.json    | prev-3056403    | 23.080 | 40.200 | 14.060 | 7.360         | 40  | 21.520 22.640 21.160 28.440 23.820 21.320 23.380 21.080 |
| Dies-Irae.chant.json    | cand-a135430    | 23.820 | 41.500 | 14.360 | 7.700         | 40  | 21.660 23.820 19.900 22.260 21.960 23.980 27.600 24.640 |
| Dies-Irae.chant.json    | cand-a135430-aa | 22.240 | 44.380 | 13.500 | 4.020         | 40  | 24.820 22.480 21.940 23.660 21.560 21.000 20.800 24.120 |

| Case                    | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| ----------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json | prev-3056403 ÷ base-3623ba7    | 0.997 | -0.020     | 1.940      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ base-3623ba7    | 0.958 | -0.240     | 1.940      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ base-3623ba7 | 1.014 | 0.080      | 3.840      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ prev-3056403    | 0.962 | -0.220     | 1.720      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ prev-3056403 | 1.017 | 0.100      | 3.840      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ cand-a135430 | 1.058 | 0.320      | 3.840      | not distinguishable |
| Dies-Irae.chant.json    | prev-3056403 ÷ base-3623ba7    | 1.065 | 1.400      | 8.700      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ base-3623ba7    | 1.099 | 2.140      | 8.700      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ base-3623ba7 | 1.026 | 0.560      | 8.700      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ prev-3056403    | 1.032 | 0.740      | 7.700      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ prev-3056403 | 0.964 | -0.840     | 7.360      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ cand-a135430 | 0.934 | -1.580     | 7.700      | not distinguishable |

#### calls 6–35

| Case                    | Side            | Median | p95    | min   | Series spread | n   | Series medians                                          |
| ----------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | ------------------------------------------------------- |
| pater-noster.chant.json | base-3623ba7    | 2.300  | 4.420  | 1.300 | 0.820         | 240 | 2.760 2.780 2.100 2.920 2.800 2.200 2.220 2.240         |
| pater-noster.chant.json | prev-3056403    | 2.400  | 4.700  | 1.280 | 0.800         | 240 | 2.260 2.560 2.080 2.260 2.600 2.340 2.880 2.880         |
| pater-noster.chant.json | cand-a135430    | 2.320  | 4.240  | 1.300 | 0.680         | 240 | 2.080 2.520 2.760 2.400 2.560 2.480 2.240 2.160         |
| pater-noster.chant.json | cand-a135430-aa | 2.240  | 4.120  | 1.260 | 1.020         | 240 | 2.340 2.980 2.360 2.460 2.620 1.960 1.980 2.140         |
| Dies-Irae.chant.json    | base-3623ba7    | 13.340 | 20.060 | 7.640 | 2.080         | 240 | 13.820 14.720 12.640 13.560 12.880 13.500 13.160 13.540 |
| Dies-Irae.chant.json    | prev-3056403    | 13.440 | 18.940 | 7.520 | 3.080         | 240 | 12.180 13.060 12.280 14.100 12.360 15.260 15.260 13.420 |
| Dies-Irae.chant.json    | cand-a135430    | 13.360 | 21.900 | 7.880 | 3.580         | 240 | 12.260 14.160 12.720 12.920 13.580 13.220 15.840 14.160 |
| Dies-Irae.chant.json    | cand-a135430-aa | 13.020 | 20.760 | 7.360 | 1.740         | 240 | 13.800 12.180 13.580 12.060 13.000 13.280 12.820 13.760 |

| Case                    | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| ----------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json | prev-3056403 ÷ base-3623ba7    | 1.043 | 0.100      | 0.820      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ base-3623ba7    | 1.009 | 0.020      | 0.820      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.974 | -0.060     | 1.020      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ prev-3056403    | 0.967 | -0.080     | 0.800      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.933 | -0.160     | 1.020      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.966 | -0.080     | 1.020      | not distinguishable |
| Dies-Irae.chant.json    | prev-3056403 ÷ base-3623ba7    | 1.007 | 0.100      | 3.080      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ base-3623ba7    | 1.001 | 0.020      | 3.580      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ base-3623ba7 | 0.976 | -0.320     | 2.080      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ prev-3056403    | 0.994 | -0.080     | 3.580      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ prev-3056403 | 0.969 | -0.420     | 3.080      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ cand-a135430 | 0.975 | -0.340     | 3.580      | not distinguishable |

#### calls 201–400 (steady)

| Case                    | Side            | Median | p95    | min   | Series spread | n    | Series medians                                    |
| ----------------------- | --------------- | ------ | ------ | ----- | ------------- | ---- | ------------------------------------------------- |
| pater-noster.chant.json | base-3623ba7    | 1.340  | 1.980  | 1.120 | 0.220         | 1600 | 1.300 1.420 1.400 1.440 1.400 1.220 1.240 1.240   |
| pater-noster.chant.json | prev-3056403    | 1.300  | 1.980  | 1.080 | 0.200         | 1600 | 1.280 1.280 1.240 1.220 1.300 1.260 1.420 1.420   |
| pater-noster.chant.json | cand-a135430    | 1.300  | 2.020  | 1.080 | 0.220         | 1600 | 1.280 1.280 1.420 1.300 1.260 1.200 1.240 1.400   |
| pater-noster.chant.json | cand-a135430-aa | 1.360  | 2.040  | 1.120 | 0.220         | 1600 | 1.420 1.460 1.400 1.440 1.260 1.260 1.240 1.240   |
| Dies-Irae.chant.json    | base-3623ba7    | 8.860  | 12.560 | 7.080 | 1.300         | 1600 | 8.120 8.980 9.420 8.360 9.200 8.940 8.600 8.860   |
| Dies-Irae.chant.json    | prev-3056403    | 9.080  | 12.940 | 7.120 | 1.780         | 1600 | 9.540 8.240 8.720 8.580 8.780 9.040 8.780 10.020  |
| Dies-Irae.chant.json    | cand-a135430    | 9.300  | 13.380 | 7.120 | 2.160         | 1600 | 8.680 9.500 9.880 10.100 7.940 9.480 8.760 8.060  |
| Dies-Irae.chant.json    | cand-a135430-aa | 9.380  | 13.620 | 7.240 | 2.120         | 1600 | 8.380 10.300 8.260 9.560 10.380 8.300 9.400 8.440 |

| Case                    | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| ----------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json | prev-3056403 ÷ base-3623ba7    | 0.970 | -0.040     | 0.220      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ base-3623ba7    | 0.970 | -0.040     | 0.220      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ base-3623ba7 | 1.015 | 0.020      | 0.220      | not distinguishable |
| pater-noster.chant.json | cand-a135430 ÷ prev-3056403    | 1.000 | 0.000      | 0.220      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ prev-3056403 | 1.046 | 0.060      | 0.220      | not distinguishable |
| pater-noster.chant.json | cand-a135430-aa ÷ cand-a135430 | 1.046 | 0.060      | 0.220      | not distinguishable |
| Dies-Irae.chant.json    | prev-3056403 ÷ base-3623ba7    | 1.025 | 0.220      | 1.780      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ base-3623ba7    | 1.050 | 0.440      | 2.160      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ base-3623ba7 | 1.059 | 0.520      | 2.120      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430 ÷ prev-3056403    | 1.024 | 0.220      | 2.160      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ prev-3056403 | 1.033 | 0.300      | 2.120      | not distinguishable |
| Dies-Irae.chant.json    | cand-a135430-aa ÷ cand-a135430 | 1.009 | 0.080      | 2.160      | not distinguishable |
