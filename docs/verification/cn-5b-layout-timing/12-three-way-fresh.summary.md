# Layout timing comparison (fresh; diagnostic)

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
  "mode": "fresh",
  "rounds": 10,
  "protocol": {
    "warmups": 5,
    "repetitions": 30,
    "order": "every case each round; side order rotated by one per round",
    "browsers": "a fresh page per series",
    "node": "one process"
  },
  "node": "v24.12.0",
  "platform": "linux 6.17.9-76061709-generic",
  "cpu": "Intel(R) Core(TM) Ultra 7 255H",
  "cpus": 16,
  "loadAverage": {
    "before": [1.13, 1.72, 4.36],
    "after": [3.77, 2.62, 4.24]
  },
  "playwright": "1.65.1",
  "build": "optimized (vite build, minified, es2022), one bundle per side",
  "browsers": {
    "chromium": {
      "version": "159.0.8154.6",
      "crossOriginIsolated": true,
      "pages": 200
    },
    "firefox": {
      "version": "159.0",
      "crossOriginIsolated": true,
      "pages": 200
    }
  }
}
```

### Node

#### calls 6–35 (accepted)

| Case                             | Side            | Median | p95    | min   | Series spread | n   | Series medians                                                    |
| -------------------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | ----------------------------------------------------------------- |
| pater-noster.chant.json          | base-3623ba7    | 1.649  | 10.149 | 1.283 | 1.082         | 300 | 2.419 2.119 1.589 1.337 1.752 1.542 1.519 1.764 1.521 1.557       |
| pater-noster.chant.json          | prev-3056403    | 1.571  | 9.853  | 1.263 | 1.119         | 300 | 2.484 1.860 1.538 1.461 1.649 1.556 1.414 1.753 1.365 1.462       |
| pater-noster.chant.json          | cand-a135430    | 1.632  | 10.113 | 1.268 | 1.062         | 300 | 2.424 1.930 1.998 1.362 1.597 1.601 1.378 1.805 1.378 1.443       |
| pater-noster.chant.json          | cand-a135430-aa | 1.637  | 9.936  | 1.284 | 1.292         | 300 | 2.746 1.992 1.654 1.467 1.793 1.657 1.457 1.723 1.454 1.499       |
| Dies-Irae.chant.json             | base-3623ba7    | 10.667 | 21.298 | 7.987 | 6.130         | 300 | 15.086 12.240 9.036 9.480 10.582 9.547 11.274 10.758 8.956 11.075 |
| Dies-Irae.chant.json             | prev-3056403    | 10.314 | 20.274 | 7.871 | 2.253         | 300 | 10.571 10.932 9.239 9.015 10.404 9.900 11.267 10.596 9.712 9.139  |
| Dies-Irae.chant.json             | cand-a135430    | 10.398 | 22.082 | 7.830 | 4.245         | 300 | 10.024 11.315 9.606 10.738 13.123 10.127 9.028 9.540 9.916 8.878  |
| Dies-Irae.chant.json             | cand-a135430-aa | 10.536 | 21.653 | 7.906 | 4.712         | 300 | 10.649 11.312 9.476 9.425 14.013 10.406 9.301 10.502 9.324 10.475 |
| In-manus-tuas.chant.json         | base-3623ba7    | 0.988  | 1.322  | 0.759 | 0.270         | 300 | 1.088 1.033 0.894 1.110 1.049 0.914 1.147 0.904 0.988 0.878       |
| In-manus-tuas.chant.json         | prev-3056403    | 0.977  | 1.827  | 0.771 | 0.659         | 300 | 1.051 1.490 0.832 1.102 0.992 0.981 1.123 0.904 0.847 0.913       |
| In-manus-tuas.chant.json         | cand-a135430    | 1.004  | 2.018  | 0.755 | 0.411         | 300 | 0.991 1.143 0.899 1.232 1.065 0.878 1.262 0.851 0.992 1.014       |
| In-manus-tuas.chant.json         | cand-a135430-aa | 1.004  | 1.621  | 0.744 | 0.371         | 300 | 1.122 1.114 0.861 1.185 1.043 0.920 1.161 0.843 0.814 1.022       |
| salva-nos.chant.json             | base-3623ba7    | 0.679  | 1.046  | 0.506 | 0.404         | 300 | 0.963 0.757 0.640 0.706 0.747 0.609 0.719 0.559 0.595 0.677       |
| salva-nos.chant.json             | prev-3056403    | 0.659  | 1.272  | 0.507 | 0.276         | 300 | 0.842 0.807 0.566 0.699 0.811 0.569 0.653 0.596 0.580 0.669       |
| salva-nos.chant.json             | cand-a135430    | 0.667  | 1.080  | 0.511 | 0.298         | 300 | 0.836 0.815 0.547 0.733 0.538 0.627 0.790 0.578 0.674 0.694       |
| salva-nos.chant.json             | cand-a135430-aa | 0.672  | 1.496  | 0.516 | 0.330         | 300 | 0.872 0.765 0.545 0.734 0.592 0.784 0.741 0.542 0.644 0.642       |
| de-profundis-antiphon.chant.json | base-3623ba7    | 0.150  | 0.207  | 0.115 | 0.063         | 300 | 0.179 0.185 0.122 0.165 0.157 0.130 0.156 0.133 0.135 0.148       |
| de-profundis-antiphon.chant.json | prev-3056403    | 0.151  | 0.204  | 0.117 | 0.060         | 300 | 0.178 0.183 0.123 0.163 0.153 0.131 0.161 0.131 0.127 0.159       |
| de-profundis-antiphon.chant.json | cand-a135430    | 0.154  | 0.222  | 0.113 | 0.074         | 300 | 0.193 0.179 0.119 0.163 0.149 0.143 0.175 0.131 0.126 0.165       |
| de-profundis-antiphon.chant.json | cand-a135430-aa | 0.153  | 0.213  | 0.115 | 0.070         | 300 | 0.186 0.192 0.121 0.164 0.163 0.144 0.175 0.142 0.122 0.162       |

| Case                             | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| -------------------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json          | prev-3056403 ÷ base-3623ba7    | 0.952 | -0.079     | 1.119      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ base-3623ba7    | 0.989 | -0.017     | 1.082      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ base-3623ba7 | 0.992 | -0.012     | 1.292      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ prev-3056403    | 1.039 | 0.061      | 1.119      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ prev-3056403 | 1.042 | 0.066      | 1.292      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ cand-a135430 | 1.003 | 0.005      | 1.292      | not distinguishable |
| Dies-Irae.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.967 | -0.354     | 6.130      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.975 | -0.270     | 6.130      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 0.988 | -0.131     | 6.130      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ prev-3056403    | 1.008 | 0.084      | 4.245      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.022 | 0.223      | 4.712      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.013 | 0.139      | 4.712      | not distinguishable |
| In-manus-tuas.chant.json         | prev-3056403 ÷ base-3623ba7    | 0.989 | -0.011     | 0.659      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ base-3623ba7    | 1.015 | 0.015      | 0.411      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ base-3623ba7 | 1.016 | 0.015      | 0.371      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ prev-3056403    | 1.027 | 0.027      | 0.659      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ prev-3056403 | 1.027 | 0.027      | 0.659      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ cand-a135430 | 1.000 | 0.000      | 0.411      | not distinguishable |
| salva-nos.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.971 | -0.020     | 0.404      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.982 | -0.012     | 0.404      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 0.990 | -0.007     | 0.404      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ prev-3056403    | 1.012 | 0.008      | 0.298      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.019 | 0.013      | 0.330      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.007 | 0.005      | 0.330      | not distinguishable |
| de-profundis-antiphon.chant.json | prev-3056403 ÷ base-3623ba7    | 1.005 | 0.001      | 0.063      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ base-3623ba7    | 1.025 | 0.004      | 0.074      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ base-3623ba7 | 1.017 | 0.002      | 0.070      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ prev-3056403    | 1.020 | 0.003      | 0.074      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ prev-3056403 | 1.012 | 0.002      | 0.070      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.991 | -0.001     | 0.074      | not distinguishable |

### chromium 159.0.8154.6

#### calls 6–35 (accepted)

| Case                             | Side            | Median | p95    | min   | Series spread | n   | Series medians                                                       |
| -------------------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | -------------------------------------------------------------------- |
| pater-noster.chant.json          | base-3623ba7    | 2.225  | 3.540  | 1.220 | 0.910         | 300 | 2.560 1.995 2.175 1.955 2.315 1.650 2.515 2.455 2.225 2.310          |
| pater-noster.chant.json          | prev-3056403    | 2.100  | 3.725  | 1.185 | 0.870         | 300 | 1.980 1.635 1.760 2.140 2.505 2.020 2.220 2.095 2.205 2.165          |
| pater-noster.chant.json          | cand-a135430    | 2.205  | 4.035  | 1.260 | 0.875         | 300 | 2.160 2.485 2.065 2.380 2.315 1.690 1.695 2.565 2.330 2.215          |
| pater-noster.chant.json          | cand-a135430-aa | 2.140  | 4.090  | 1.250 | 1.070         | 300 | 2.155 2.685 2.390 2.195 2.465 1.615 2.220 1.960 1.705 2.200          |
| Dies-Irae.chant.json             | base-3623ba7    | 11.395 | 17.325 | 6.860 | 4.440         | 300 | 11.075 14.325 9.905 10.405 14.345 12.440 10.130 11.390 11.720 10.110 |
| Dies-Irae.chant.json             | prev-3056403    | 11.420 | 16.325 | 7.295 | 4.075         | 300 | 11.640 13.575 11.940 11.675 12.105 10.195 9.500 10.230 12.720 10.610 |
| Dies-Irae.chant.json             | cand-a135430    | 11.115 | 16.635 | 7.065 | 4.110         | 300 | 11.625 13.735 10.050 10.485 10.485 10.695 9.625 10.055 13.330 11.580 |
| Dies-Irae.chant.json             | cand-a135430-aa | 11.295 | 17.760 | 7.100 | 4.835         | 300 | 9.960 12.730 10.400 12.425 9.725 12.380 10.270 14.560 13.520 10.050  |
| In-manus-tuas.chant.json         | base-3623ba7    | 1.405  | 2.795  | 0.765 | 0.540         | 300 | 1.690 1.265 1.750 1.290 1.220 1.760 1.245 1.760 1.635 1.385          |
| In-manus-tuas.chant.json         | prev-3056403    | 1.455  | 2.610  | 0.855 | 0.855         | 300 | 1.250 1.525 1.540 1.730 1.365 1.785 1.235 1.325 2.090 1.475          |
| In-manus-tuas.chant.json         | cand-a135430    | 1.585  | 2.865  | 0.745 | 0.765         | 300 | 1.455 1.545 2.075 1.620 1.570 1.595 1.310 1.745 1.695 1.505          |
| In-manus-tuas.chant.json         | cand-a135430-aa | 1.410  | 2.480  | 0.740 | 0.860         | 300 | 1.275 1.345 1.460 1.690 1.075 1.885 1.235 1.175 1.395 1.935          |
| salva-nos.chant.json             | base-3623ba7    | 1.145  | 1.995  | 0.555 | 0.645         | 300 | 1.340 1.095 1.535 1.255 0.890 1.195 1.355 1.145 1.060 0.960          |
| salva-nos.chant.json             | prev-3056403    | 1.145  | 2.200  | 0.535 | 0.495         | 300 | 0.845 1.070 1.230 1.170 1.125 1.160 1.250 1.155 1.115 1.340          |
| salva-nos.chant.json             | cand-a135430    | 1.160  | 3.035  | 0.515 | 1.550         | 300 | 1.420 1.875 1.120 0.945 1.240 1.020 2.435 0.885 1.015 1.170          |
| salva-nos.chant.json             | cand-a135430-aa | 1.145  | 2.540  | 0.520 | 1.055         | 300 | 1.030 1.040 1.195 1.075 0.930 1.580 1.195 1.325 1.080 1.985          |
| de-profundis-antiphon.chant.json | base-3623ba7    | 0.440  | 1.020  | 0.235 | 0.275         | 300 | 0.465 0.445 0.415 0.665 0.425 0.415 0.425 0.405 0.390 0.505          |
| de-profundis-antiphon.chant.json | prev-3056403    | 0.445  | 0.930  | 0.200 | 0.360         | 300 | 0.550 0.415 0.415 0.655 0.340 0.510 0.345 0.320 0.365 0.680          |
| de-profundis-antiphon.chant.json | cand-a135430    | 0.480  | 1.195  | 0.220 | 0.320         | 300 | 0.575 0.330 0.640 0.650 0.370 0.390 0.565 0.500 0.380 0.530          |
| de-profundis-antiphon.chant.json | cand-a135430-aa | 0.425  | 0.910  | 0.250 | 0.340         | 300 | 0.715 0.395 0.385 0.465 0.375 0.455 0.525 0.395 0.390 0.405          |

| Case                             | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| -------------------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json          | prev-3056403 ÷ base-3623ba7    | 0.944 | -0.125     | 0.910      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ base-3623ba7    | 0.991 | -0.020     | 0.910      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ base-3623ba7 | 0.962 | -0.085     | 1.070      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ prev-3056403    | 1.050 | 0.105      | 0.875      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ prev-3056403 | 1.019 | 0.040      | 1.070      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ cand-a135430 | 0.971 | -0.065     | 1.070      | not distinguishable |
| Dies-Irae.chant.json             | prev-3056403 ÷ base-3623ba7    | 1.002 | 0.025      | 4.440      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.975 | -0.280     | 4.440      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 0.991 | -0.100     | 4.835      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ prev-3056403    | 0.973 | -0.305     | 4.110      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ prev-3056403 | 0.989 | -0.125     | 4.835      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.016 | 0.180      | 4.835      | not distinguishable |
| In-manus-tuas.chant.json         | prev-3056403 ÷ base-3623ba7    | 1.036 | 0.050      | 0.855      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ base-3623ba7    | 1.128 | 0.180      | 0.765      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ base-3623ba7 | 1.004 | 0.005      | 0.860      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ prev-3056403    | 1.089 | 0.130      | 0.855      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ prev-3056403 | 0.969 | -0.045     | 0.860      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ cand-a135430 | 0.890 | -0.175     | 0.860      | not distinguishable |
| salva-nos.chant.json             | prev-3056403 ÷ base-3623ba7    | 1.000 | -0.000     | 0.645      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ base-3623ba7    | 1.013 | 0.015      | 1.550      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.000 | 0.000      | 1.055      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ prev-3056403    | 1.013 | 0.015      | 1.550      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.000 | 0.000      | 1.055      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ cand-a135430 | 0.987 | -0.015     | 1.550      | not distinguishable |
| de-profundis-antiphon.chant.json | prev-3056403 ÷ base-3623ba7    | 1.011 | 0.005      | 0.360      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ base-3623ba7    | 1.091 | 0.040      | 0.320      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.966 | -0.015     | 0.340      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ prev-3056403    | 1.079 | 0.035      | 0.360      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.955 | -0.020     | 0.360      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.885 | -0.055     | 0.340      | not distinguishable |

### firefox 159.0

#### calls 6–35 (accepted)

| Case                             | Side            | Median | p95    | min   | Series spread | n   | Series medians                                                        |
| -------------------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | --------------------------------------------------------------------- |
| pater-noster.chant.json          | base-3623ba7    | 2.580  | 4.880  | 1.340 | 1.220         | 300 | 2.780 2.720 3.200 1.980 2.820 2.740 2.440 2.380 2.460 2.620           |
| pater-noster.chant.json          | prev-3056403    | 2.320  | 4.400  | 1.260 | 0.800         | 300 | 2.480 2.060 2.460 2.260 2.660 2.100 2.500 1.860 2.620 2.340           |
| pater-noster.chant.json          | cand-a135430    | 2.380  | 4.440  | 1.340 | 1.000         | 300 | 2.700 1.980 2.700 2.200 2.940 2.380 2.380 1.940 2.680 2.260           |
| pater-noster.chant.json          | cand-a135430-aa | 2.420  | 4.580  | 1.340 | 0.960         | 300 | 2.220 2.060 2.600 2.480 3.020 2.380 2.720 2.400 2.760 2.160           |
| Dies-Irae.chant.json             | base-3623ba7    | 13.460 | 19.900 | 7.640 | 3.560         | 300 | 13.140 12.860 13.220 13.860 12.560 15.340 11.780 12.900 14.760 14.080 |
| Dies-Irae.chant.json             | prev-3056403    | 13.500 | 21.940 | 7.560 | 3.740         | 300 | 12.920 14.460 12.220 14.380 12.260 14.080 13.260 15.960 14.040 13.760 |
| Dies-Irae.chant.json             | cand-a135430    | 13.420 | 21.600 | 7.580 | 3.400         | 300 | 12.260 14.160 12.960 15.060 13.240 12.380 15.200 15.660 12.560 13.660 |
| Dies-Irae.chant.json             | cand-a135430-aa | 13.520 | 19.180 | 7.660 | 3.560         | 300 | 14.780 13.800 12.540 13.200 13.040 14.420 14.040 12.780 12.500 16.060 |
| In-manus-tuas.chant.json         | base-3623ba7    | 1.780  | 3.360  | 0.900 | 0.640         | 300 | 2.080 1.840 1.860 1.580 2.120 2.060 1.800 1.720 1.740 1.480           |
| In-manus-tuas.chant.json         | prev-3056403    | 1.700  | 3.220  | 0.820 | 0.580         | 300 | 1.740 1.600 1.840 1.540 1.800 1.640 1.680 2.120 1.800 1.800           |
| In-manus-tuas.chant.json         | cand-a135430    | 1.820  | 3.380  | 0.940 | 0.440         | 300 | 1.960 1.660 1.980 1.800 1.920 1.960 1.800 1.840 1.880 1.540           |
| In-manus-tuas.chant.json         | cand-a135430-aa | 1.800  | 3.040  | 0.920 | 0.480         | 300 | 1.960 1.840 1.620 1.600 1.880 1.800 1.740 2.080 1.780 1.740           |
| salva-nos.chant.json             | base-3623ba7    | 1.360  | 2.400  | 0.700 | 0.500         | 300 | 1.400 1.580 1.560 1.380 1.600 1.100 1.500 1.320 1.560 1.100           |
| salva-nos.chant.json             | prev-3056403    | 1.300  | 2.580  | 0.640 | 0.560         | 300 | 1.280 1.360 1.440 1.080 1.220 1.080 1.460 1.280 1.640 1.480           |
| salva-nos.chant.json             | cand-a135430    | 1.360  | 2.660  | 0.740 | 0.460         | 300 | 1.280 1.380 1.380 1.200 1.580 1.180 1.560 1.380 1.640 1.320           |
| salva-nos.chant.json             | cand-a135430-aa | 1.320  | 2.420  | 0.720 | 0.640         | 300 | 1.420 1.340 1.520 1.280 1.620 1.500 1.640 1.340 1.160 1.000           |
| de-profundis-antiphon.chant.json | base-3623ba7    | 0.480  | 1.260  | 0.220 | 0.320         | 300 | 0.520 0.700 0.460 0.380 0.540 0.480 0.580 0.480 0.540 0.540           |
| de-profundis-antiphon.chant.json | prev-3056403    | 0.500  | 1.140  | 0.240 | 0.200         | 300 | 0.640 0.520 0.500 0.500 0.440 0.440 0.520 0.480 0.560 0.440           |
| de-profundis-antiphon.chant.json | cand-a135430    | 0.520  | 1.160  | 0.220 | 0.200         | 300 | 0.460 0.560 0.520 0.640 0.580 0.480 0.540 0.440 0.560 0.460           |
| de-profundis-antiphon.chant.json | cand-a135430-aa | 0.500  | 1.200  | 0.220 | 0.180         | 300 | 0.540 0.600 0.500 0.560 0.480 0.480 0.580 0.420 0.540 0.560           |

| Case                             | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| -------------------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json          | prev-3056403 ÷ base-3623ba7    | 0.899 | -0.260     | 1.220      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ base-3623ba7    | 0.922 | -0.200     | 1.220      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ base-3623ba7 | 0.938 | -0.160     | 1.220      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ prev-3056403    | 1.026 | 0.060      | 1.000      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ prev-3056403 | 1.043 | 0.100      | 0.960      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ cand-a135430 | 1.017 | 0.040      | 1.000      | not distinguishable |
| Dies-Irae.chant.json             | prev-3056403 ÷ base-3623ba7    | 1.003 | 0.040      | 3.740      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.997 | -0.040     | 3.560      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.004 | 0.060      | 3.560      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ prev-3056403    | 0.994 | -0.080     | 3.740      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.001 | 0.020      | 3.740      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.007 | 0.100      | 3.560      | not distinguishable |
| In-manus-tuas.chant.json         | prev-3056403 ÷ base-3623ba7    | 0.955 | -0.080     | 0.640      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ base-3623ba7    | 1.022 | 0.040      | 0.640      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ base-3623ba7 | 1.011 | 0.020      | 0.640      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ prev-3056403    | 1.071 | 0.120      | 0.580      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ prev-3056403 | 1.059 | 0.100      | 0.580      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ cand-a135430 | 0.989 | -0.020     | 0.480      | not distinguishable |
| salva-nos.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.956 | -0.060     | 0.560      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ base-3623ba7    | 1.000 | 0.000      | 0.500      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 0.971 | -0.040     | 0.640      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ prev-3056403    | 1.046 | 0.060      | 0.560      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.015 | 0.020      | 0.640      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ cand-a135430 | 0.971 | -0.040     | 0.640      | not distinguishable |
| de-profundis-antiphon.chant.json | prev-3056403 ÷ base-3623ba7    | 1.042 | 0.020      | 0.320      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ base-3623ba7    | 1.083 | 0.040      | 0.320      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ base-3623ba7 | 1.042 | 0.020      | 0.320      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ prev-3056403    | 1.040 | 0.020      | 0.200      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ prev-3056403 | 1.000 | 0.000      | 0.200      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.962 | -0.020     | 0.200      | not distinguishable |
