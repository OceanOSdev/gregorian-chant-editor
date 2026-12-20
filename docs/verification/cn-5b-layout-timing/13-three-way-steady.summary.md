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
  "rounds": 4,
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
    "before": [3.77, 2.62, 4.24],
    "after": [2.99, 2.72, 3.79]
  },
  "playwright": "1.65.1",
  "build": "optimized (vite build, minified, es2022), one bundle per side",
  "browsers": {
    "chromium": {
      "version": "159.0.8154.6",
      "crossOriginIsolated": true,
      "pages": 80
    },
    "firefox": {
      "version": "159.0",
      "crossOriginIsolated": true,
      "pages": 80
    }
  }
}
```

### Node

#### calls 1–5

| Case                             | Side            | Median | p95    | min   | Series spread | n   | Series medians              |
| -------------------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | --------------------------- |
| pater-noster.chant.json          | base-3623ba7    | 1.868  | 13.359 | 1.284 | 5.439         | 20  | 6.838 2.170 1.612 1.399     |
| pater-noster.chant.json          | prev-3056403    | 2.861  | 15.617 | 1.446 | 6.037         | 20  | 7.735 1.920 3.836 1.698     |
| pater-noster.chant.json          | cand-a135430    | 1.897  | 15.095 | 1.325 | 3.588         | 20  | 4.968 1.776 1.380 1.897     |
| pater-noster.chant.json          | cand-a135430-aa | 1.614  | 8.210  | 1.367 | 2.128         | 20  | 3.574 1.447 1.516 1.764     |
| Dies-Irae.chant.json             | base-3623ba7    | 11.865 | 24.258 | 7.978 | 8.985         | 20  | 17.781 8.796 11.865 10.027  |
| Dies-Irae.chant.json             | prev-3056403    | 11.906 | 26.538 | 8.329 | 4.952         | 20  | 14.221 13.643 9.677 9.269   |
| Dies-Irae.chant.json             | cand-a135430    | 12.462 | 33.189 | 8.494 | 6.653         | 20  | 16.645 11.546 11.117 9.991  |
| Dies-Irae.chant.json             | cand-a135430-aa | 12.911 | 28.390 | 9.228 | 3.952         | 20  | 14.345 10.393 10.840 11.403 |
| In-manus-tuas.chant.json         | base-3623ba7    | 1.431  | 12.018 | 0.970 | 0.542         | 20  | 1.545 1.003 1.405 1.468     |
| In-manus-tuas.chant.json         | prev-3056403    | 1.360  | 2.081  | 1.005 | 0.438         | 20  | 1.360 1.280 1.112 1.550     |
| In-manus-tuas.chant.json         | cand-a135430    | 1.379  | 2.487  | 1.121 | 0.564         | 20  | 1.436 1.248 1.800 1.235     |
| In-manus-tuas.chant.json         | cand-a135430-aa | 1.557  | 9.188  | 1.175 | 0.524         | 20  | 1.232 1.281 1.648 1.756     |
| salva-nos.chant.json             | base-3623ba7    | 0.947  | 2.027  | 0.524 | 1.008         | 20  | 1.570 1.080 0.562 0.576     |
| salva-nos.chant.json             | prev-3056403    | 0.836  | 9.964  | 0.514 | 0.360         | 20  | 0.781 0.818 0.904 0.545     |
| salva-nos.chant.json             | cand-a135430    | 0.556  | 1.828  | 0.519 | 0.549         | 20  | 1.078 0.538 0.529 0.548     |
| salva-nos.chant.json             | cand-a135430-aa | 0.877  | 3.299  | 0.540 | 0.540         | 20  | 1.104 0.925 0.564 0.681     |
| de-profundis-antiphon.chant.json | base-3623ba7    | 0.231  | 0.592  | 0.119 | 0.209         | 20  | 0.330 0.121 0.168 0.254     |
| de-profundis-antiphon.chant.json | prev-3056403    | 0.234  | 0.435  | 0.139 | 0.137         | 20  | 0.231 0.242 0.140 0.277     |
| de-profundis-antiphon.chant.json | cand-a135430    | 0.234  | 0.351  | 0.151 | 0.142         | 20  | 0.162 0.167 0.304 0.258     |
| de-profundis-antiphon.chant.json | cand-a135430-aa | 0.264  | 11.522 | 0.117 | 0.319         | 20  | 0.444 0.136 0.266 0.125     |

| Case                             | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| -------------------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json          | prev-3056403 ÷ base-3623ba7    | 1.532 | 0.993      | 6.037      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ base-3623ba7    | 1.016 | 0.029      | 5.439      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ base-3623ba7 | 0.864 | -0.254     | 5.439      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ prev-3056403    | 0.663 | -0.964     | 6.037      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ prev-3056403 | 0.564 | -1.247     | 6.037      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ cand-a135430 | 0.851 | -0.284     | 3.588      | not distinguishable |
| Dies-Irae.chant.json             | prev-3056403 ÷ base-3623ba7    | 1.003 | 0.040      | 8.985      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ base-3623ba7    | 1.050 | 0.597      | 8.985      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.088 | 1.046      | 8.985      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ prev-3056403    | 1.047 | 0.557      | 6.653      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.084 | 1.005      | 4.952      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.036 | 0.449      | 6.653      | not distinguishable |
| In-manus-tuas.chant.json         | prev-3056403 ÷ base-3623ba7    | 0.950 | -0.071     | 0.542      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ base-3623ba7    | 0.964 | -0.052     | 0.564      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ base-3623ba7 | 1.088 | 0.126      | 0.542      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ prev-3056403    | 1.015 | 0.020      | 0.564      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ prev-3056403 | 1.145 | 0.197      | 0.524      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ cand-a135430 | 1.128 | 0.177      | 0.564      | not distinguishable |
| salva-nos.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.883 | -0.111     | 1.008      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.588 | -0.391     | 1.008      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 0.926 | -0.070     | 1.008      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ prev-3056403    | 0.665 | -0.280     | 0.549      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.049 | 0.041      | 0.540      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.577 | 0.321      | 0.549      | not distinguishable |
| de-profundis-antiphon.chant.json | prev-3056403 ÷ base-3623ba7    | 1.013 | 0.003      | 0.209      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ base-3623ba7    | 1.012 | 0.003      | 0.209      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ base-3623ba7 | 1.139 | 0.032      | 0.319      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ prev-3056403    | 0.999 | -0.000     | 0.142      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ prev-3056403 | 1.124 | 0.029      | 0.319      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ cand-a135430 | 1.125 | 0.029      | 0.319      | not distinguishable |

#### calls 6–35

| Case                             | Side            | Median | p95    | min   | Series spread | n   | Series medians              |
| -------------------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | --------------------------- |
| pater-noster.chant.json          | base-3623ba7    | 1.607  | 9.444  | 1.269 | 1.304         | 120 | 2.744 1.607 1.529 1.440     |
| pater-noster.chant.json          | prev-3056403    | 1.911  | 11.191 | 1.357 | 1.170         | 120 | 2.772 1.719 1.911 1.603     |
| pater-noster.chant.json          | cand-a135430    | 1.726  | 11.569 | 1.269 | 1.384         | 120 | 2.921 1.537 1.582 1.766     |
| pater-noster.chant.json          | cand-a135430-aa | 1.576  | 11.455 | 1.295 | 0.756         | 120 | 2.184 1.535 1.626 1.427     |
| Dies-Irae.chant.json             | base-3623ba7    | 9.993  | 20.479 | 7.781 | 1.817         | 120 | 9.232 9.187 8.995 10.812    |
| Dies-Irae.chant.json             | prev-3056403    | 9.481  | 19.325 | 7.884 | 0.711         | 120 | 9.856 9.567 9.233 9.144     |
| Dies-Irae.chant.json             | cand-a135430    | 10.538 | 21.137 | 7.758 | 1.882         | 120 | 11.275 10.327 9.393 9.540   |
| Dies-Irae.chant.json             | cand-a135430-aa | 10.791 | 22.004 | 8.116 | 1.124         | 120 | 10.333 11.184 10.474 11.457 |
| In-manus-tuas.chant.json         | base-3623ba7    | 1.008  | 2.445  | 0.842 | 0.334         | 120 | 1.078 0.939 0.964 1.272     |
| In-manus-tuas.chant.json         | prev-3056403    | 1.016  | 1.511  | 0.790 | 0.227         | 120 | 1.073 0.888 0.989 1.116     |
| In-manus-tuas.chant.json         | cand-a135430    | 1.103  | 1.493  | 0.822 | 0.174         | 120 | 1.148 0.989 1.162 1.150     |
| In-manus-tuas.chant.json         | cand-a135430-aa | 1.063  | 8.886  | 0.793 | 0.219         | 120 | 0.980 0.938 1.156 1.152     |
| salva-nos.chant.json             | base-3623ba7    | 0.641  | 1.350  | 0.515 | 0.667         | 120 | 0.614 0.710 1.242 0.576     |
| salva-nos.chant.json             | prev-3056403    | 0.590  | 0.828  | 0.501 | 0.153         | 120 | 0.584 0.542 0.695 0.585     |
| salva-nos.chant.json             | cand-a135430    | 0.598  | 1.385  | 0.502 | 0.198         | 120 | 0.751 0.559 0.598 0.552     |
| salva-nos.chant.json             | cand-a135430-aa | 0.600  | 1.078  | 0.501 | 0.414         | 120 | 0.937 0.629 0.594 0.523     |
| de-profundis-antiphon.chant.json | base-3623ba7    | 0.175  | 0.283  | 0.112 | 0.138         | 120 | 0.256 0.118 0.145 0.192     |
| de-profundis-antiphon.chant.json | prev-3056403    | 0.185  | 0.241  | 0.114 | 0.106         | 120 | 0.164 0.198 0.122 0.228     |
| de-profundis-antiphon.chant.json | cand-a135430    | 0.188  | 0.248  | 0.137 | 0.069         | 120 | 0.175 0.152 0.221 0.199     |
| de-profundis-antiphon.chant.json | cand-a135430-aa | 0.173  | 0.342  | 0.113 | 0.179         | 120 | 0.295 0.139 0.209 0.117     |

| Case                             | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| -------------------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json          | prev-3056403 ÷ base-3623ba7    | 1.189 | 0.304      | 1.304      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ base-3623ba7    | 1.074 | 0.118      | 1.384      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ base-3623ba7 | 0.981 | -0.031     | 1.304      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ prev-3056403    | 0.903 | -0.185     | 1.384      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ prev-3056403 | 0.825 | -0.335     | 1.170      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ cand-a135430 | 0.914 | -0.149     | 1.384      | not distinguishable |
| Dies-Irae.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.949 | -0.511     | 1.817      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ base-3623ba7    | 1.055 | 0.546      | 1.882      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.080 | 0.798      | 1.817      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ prev-3056403    | 1.112 | 1.057      | 1.882      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.138 | 1.310      | 1.124      | over +10%           |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.024 | 0.253      | 1.882      | not distinguishable |
| In-manus-tuas.chant.json         | prev-3056403 ÷ base-3623ba7    | 1.008 | 0.008      | 0.334      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ base-3623ba7    | 1.095 | 0.095      | 0.334      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ base-3623ba7 | 1.054 | 0.055      | 0.334      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ prev-3056403    | 1.086 | 0.088      | 0.227      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ prev-3056403 | 1.046 | 0.047      | 0.227      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ cand-a135430 | 0.963 | -0.041     | 0.219      | not distinguishable |
| salva-nos.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.920 | -0.051     | 0.667      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.932 | -0.044     | 0.667      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 0.935 | -0.042     | 0.667      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ prev-3056403    | 1.013 | 0.007      | 0.198      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.016 | 0.009      | 0.414      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.004 | 0.002      | 0.414      | not distinguishable |
| de-profundis-antiphon.chant.json | prev-3056403 ÷ base-3623ba7    | 1.063 | 0.011      | 0.138      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ base-3623ba7    | 1.077 | 0.013      | 0.138      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.988 | -0.002     | 0.179      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ prev-3056403    | 1.013 | 0.002      | 0.106      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.930 | -0.013     | 0.179      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.918 | -0.015     | 0.179      | not distinguishable |

#### calls 201–400 (steady)

| Case                             | Side            | Median | p95    | min   | Series spread | n   | Series medians             |
| -------------------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | -------------------------- |
| pater-noster.chant.json          | base-3623ba7    | 1.633  | 8.382  | 1.250 | 0.706         | 800 | 2.080 1.373 1.703 1.538    |
| pater-noster.chant.json          | prev-3056403    | 1.606  | 7.183  | 1.238 | 0.337         | 800 | 1.748 1.620 1.410 1.615    |
| pater-noster.chant.json          | cand-a135430    | 1.588  | 10.291 | 1.257 | 0.157         | 800 | 1.490 1.540 1.636 1.647    |
| pater-noster.chant.json          | cand-a135430-aa | 1.479  | 10.137 | 1.238 | 0.136         | 800 | 1.541 1.436 1.518 1.404    |
| Dies-Irae.chant.json             | base-3623ba7    | 9.969  | 21.104 | 7.589 | 1.289         | 800 | 10.309 10.196 9.931 9.020  |
| Dies-Irae.chant.json             | prev-3056403    | 10.106 | 21.617 | 7.614 | 0.223         | 800 | 9.980 10.203 10.041 10.202 |
| Dies-Irae.chant.json             | cand-a135430    | 9.432  | 20.184 | 7.555 | 0.986         | 800 | 8.879 9.330 9.761 9.866    |
| Dies-Irae.chant.json             | cand-a135430-aa | 8.954  | 19.507 | 7.593 | 0.998         | 800 | 9.523 8.782 8.525 8.943    |
| In-manus-tuas.chant.json         | base-3623ba7    | 0.844  | 1.957  | 0.715 | 0.160         | 800 | 0.850 0.785 0.786 0.946    |
| In-manus-tuas.chant.json         | prev-3056403    | 0.837  | 1.520  | 0.715 | 0.134         | 800 | 0.807 0.787 0.834 0.920    |
| In-manus-tuas.chant.json         | cand-a135430    | 0.853  | 1.243  | 0.720 | 0.164         | 800 | 0.843 0.789 0.953 0.853    |
| In-manus-tuas.chant.json         | cand-a135430-aa | 0.863  | 2.045  | 0.717 | 0.117         | 800 | 0.827 0.795 0.903 0.912    |
| salva-nos.chant.json             | base-3623ba7    | 0.558  | 0.777  | 0.499 | 0.046         | 800 | 0.574 0.579 0.564 0.532    |
| salva-nos.chant.json             | prev-3056403    | 0.579  | 1.275  | 0.494 | 0.086         | 800 | 0.641 0.561 0.556 0.556    |
| salva-nos.chant.json             | cand-a135430    | 0.595  | 1.203  | 0.491 | 0.138         | 800 | 0.694 0.590 0.564 0.556    |
| salva-nos.chant.json             | cand-a135430-aa | 0.572  | 0.901  | 0.491 | 0.173         | 800 | 0.712 0.563 0.542 0.539    |
| de-profundis-antiphon.chant.json | base-3623ba7    | 0.136  | 0.221  | 0.112 | 0.065         | 800 | 0.186 0.127 0.121 0.142    |
| de-profundis-antiphon.chant.json | prev-3056403    | 0.141  | 0.197  | 0.113 | 0.034         | 800 | 0.162 0.139 0.140 0.127    |
| de-profundis-antiphon.chant.json | cand-a135430    | 0.152  | 0.322  | 0.113 | 0.024         | 800 | 0.149 0.137 0.161 0.160    |
| de-profundis-antiphon.chant.json | cand-a135430-aa | 0.139  | 0.244  | 0.109 | 0.042         | 800 | 0.161 0.118 0.142 0.142    |

| Case                             | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| -------------------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json          | prev-3056403 ÷ base-3623ba7    | 0.983 | -0.027     | 0.706      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ base-3623ba7    | 0.972 | -0.045     | 0.706      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ base-3623ba7 | 0.905 | -0.154     | 0.706      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ prev-3056403    | 0.989 | -0.018     | 0.337      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ prev-3056403 | 0.921 | -0.127     | 0.337      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ cand-a135430 | 0.931 | -0.109     | 0.157      | not distinguishable |
| Dies-Irae.chant.json             | prev-3056403 ÷ base-3623ba7    | 1.014 | 0.136      | 1.289      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.946 | -0.537     | 1.289      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 0.898 | -1.015     | 1.289      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ prev-3056403    | 0.933 | -0.673     | 0.986      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ prev-3056403 | 0.886 | -1.151     | 0.998      | within +10%         |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ cand-a135430 | 0.949 | -0.478     | 0.998      | not distinguishable |
| In-manus-tuas.chant.json         | prev-3056403 ÷ base-3623ba7    | 0.992 | -0.006     | 0.160      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ base-3623ba7    | 1.011 | 0.009      | 0.164      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ base-3623ba7 | 1.023 | 0.020      | 0.160      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ prev-3056403    | 1.019 | 0.016      | 0.164      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ prev-3056403 | 1.031 | 0.026      | 0.134      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ cand-a135430 | 1.012 | 0.010      | 0.164      | not distinguishable |
| salva-nos.chant.json             | prev-3056403 ÷ base-3623ba7    | 1.037 | 0.021      | 0.086      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ base-3623ba7    | 1.065 | 0.036      | 0.138      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.025 | 0.014      | 0.173      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ prev-3056403    | 1.027 | 0.016      | 0.138      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ prev-3056403 | 0.988 | -0.007     | 0.173      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ cand-a135430 | 0.962 | -0.023     | 0.173      | not distinguishable |
| de-profundis-antiphon.chant.json | prev-3056403 ÷ base-3623ba7    | 1.034 | 0.005      | 0.065      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ base-3623ba7    | 1.116 | 0.016      | 0.065      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ base-3623ba7 | 1.024 | 0.003      | 0.065      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ prev-3056403    | 1.080 | 0.011      | 0.034      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.991 | -0.001     | 0.042      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.917 | -0.013     | 0.042      | not distinguishable |

### chromium 159.0.8154.6

#### calls 1–5

| Case                             | Side            | Median | p95    | min    | Series spread | n   | Series medians              |
| -------------------------------- | --------------- | ------ | ------ | ------ | ------------- | --- | --------------------------- |
| pater-noster.chant.json          | base-3623ba7    | 4.340  | 14.920 | 2.425  | 0.950         | 20  | 5.120 4.170 4.340 5.055     |
| pater-noster.chant.json          | prev-3056403    | 5.360  | 18.390 | 2.345  | 2.250         | 20  | 7.085 5.865 4.835 5.310     |
| pater-noster.chant.json          | cand-a135430    | 5.780  | 16.215 | 3.590  | 2.255         | 20  | 5.020 7.275 6.475 5.460     |
| pater-noster.chant.json          | cand-a135430-aa | 6.175  | 32.565 | 2.680  | 11.785        | 20  | 15.560 3.775 5.990 4.625    |
| Dies-Irae.chant.json             | base-3623ba7    | 17.940 | 38.625 | 12.520 | 9.255         | 20  | 17.940 18.985 17.205 26.460 |
| Dies-Irae.chant.json             | prev-3056403    | 17.215 | 55.915 | 10.910 | 4.640         | 20  | 19.265 16.110 14.625 18.905 |
| Dies-Irae.chant.json             | cand-a135430    | 21.355 | 45.320 | 11.795 | 6.685         | 20  | 22.910 21.310 16.225 22.705 |
| Dies-Irae.chant.json             | cand-a135430-aa | 16.155 | 31.845 | 11.470 | 5.130         | 20  | 16.155 13.875 17.740 19.005 |
| In-manus-tuas.chant.json         | base-3623ba7    | 3.170  | 11.630 | 1.970  | 0.660         | 20  | 2.890 3.495 2.835 3.435     |
| In-manus-tuas.chant.json         | prev-3056403    | 3.085  | 12.590 | 1.870  | 2.080         | 20  | 3.460 4.275 2.745 2.195     |
| In-manus-tuas.chant.json         | cand-a135430    | 3.160  | 10.325 | 2.220  | 0.980         | 20  | 3.095 2.750 2.550 3.530     |
| In-manus-tuas.chant.json         | cand-a135430-aa | 3.400  | 19.680 | 2.215  | 1.155         | 20  | 4.405 3.355 3.255 3.250     |
| salva-nos.chant.json             | base-3623ba7    | 2.100  | 11.125 | 1.345  | 0.655         | 20  | 2.470 1.925 2.050 2.580     |
| salva-nos.chant.json             | prev-3056403    | 2.190  | 10.720 | 1.325  | 0.490         | 20  | 2.080 2.220 2.020 2.510     |
| salva-nos.chant.json             | cand-a135430    | 2.770  | 17.045 | 1.750  | 0.780         | 20  | 2.515 2.995 3.260 2.480     |
| salva-nos.chant.json             | cand-a135430-aa | 2.120  | 9.740  | 1.460  | 1.060         | 20  | 2.075 3.135 2.075 2.120     |
| de-profundis-antiphon.chant.json | base-3623ba7    | 1.045  | 6.955  | 0.395  | 0.505         | 20  | 1.180 1.245 0.805 0.740     |
| de-profundis-antiphon.chant.json | prev-3056403    | 1.085  | 7.565  | 0.565  | 0.480         | 20  | 1.490 1.010 1.025 1.085     |
| de-profundis-antiphon.chant.json | cand-a135430    | 1.085  | 6.960  | 0.415  | 0.205         | 20  | 1.075 0.930 1.090 1.135     |
| de-profundis-antiphon.chant.json | cand-a135430-aa | 0.965  | 8.680  | 0.540  | 0.525         | 20  | 1.465 0.945 0.940 0.965     |

| Case                             | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| -------------------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json          | prev-3056403 ÷ base-3623ba7    | 1.235 | 1.020      | 2.250      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ base-3623ba7    | 1.332 | 1.440      | 2.255      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ base-3623ba7 | 1.423 | 1.835      | 11.785     | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ prev-3056403    | 1.078 | 0.420      | 2.255      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ prev-3056403 | 1.152 | 0.815      | 11.785     | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ cand-a135430 | 1.068 | 0.395      | 11.785     | not distinguishable |
| Dies-Irae.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.960 | -0.725     | 9.255      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ base-3623ba7    | 1.190 | 3.415      | 9.255      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 0.901 | -1.785     | 9.255      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ prev-3056403    | 1.240 | 4.140      | 6.685      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ prev-3056403 | 0.938 | -1.060     | 5.130      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ cand-a135430 | 0.756 | -5.200     | 6.685      | not distinguishable |
| In-manus-tuas.chant.json         | prev-3056403 ÷ base-3623ba7    | 0.973 | -0.085     | 2.080      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ base-3623ba7    | 0.997 | -0.010     | 0.980      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ base-3623ba7 | 1.073 | 0.230      | 1.155      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ prev-3056403    | 1.024 | 0.075      | 2.080      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ prev-3056403 | 1.102 | 0.315      | 2.080      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ cand-a135430 | 1.076 | 0.240      | 1.155      | not distinguishable |
| salva-nos.chant.json             | prev-3056403 ÷ base-3623ba7    | 1.043 | 0.090      | 0.655      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ base-3623ba7    | 1.319 | 0.670      | 0.780      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.010 | 0.020      | 1.060      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ prev-3056403    | 1.265 | 0.580      | 0.780      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ prev-3056403 | 0.968 | -0.070     | 1.060      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ cand-a135430 | 0.765 | -0.650     | 1.060      | not distinguishable |
| de-profundis-antiphon.chant.json | prev-3056403 ÷ base-3623ba7    | 1.038 | 0.040      | 0.505      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ base-3623ba7    | 1.038 | 0.040      | 0.505      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.923 | -0.080     | 0.525      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ prev-3056403    | 1.000 | 0.000      | 0.480      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.889 | -0.120     | 0.525      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.889 | -0.120     | 0.525      | not distinguishable |

#### calls 6–35

| Case                             | Side            | Median | p95    | min   | Series spread | n   | Series medians              |
| -------------------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | --------------------------- |
| pater-noster.chant.json          | base-3623ba7    | 1.990  | 3.235  | 1.215 | 0.385         | 120 | 2.130 1.745 1.825 2.075     |
| pater-noster.chant.json          | prev-3056403    | 2.270  | 4.045  | 1.125 | 0.945         | 120 | 1.815 2.720 1.880 2.760     |
| pater-noster.chant.json          | cand-a135430    | 2.350  | 4.610  | 1.305 | 0.930         | 120 | 2.360 2.185 1.685 2.615     |
| pater-noster.chant.json          | cand-a135430-aa | 1.880  | 8.805  | 1.240 | 1.685         | 120 | 3.320 1.690 1.635 1.960     |
| Dies-Irae.chant.json             | base-3623ba7    | 11.735 | 17.215 | 7.720 | 1.775         | 120 | 11.795 13.300 11.525 11.760 |
| Dies-Irae.chant.json             | prev-3056403    | 10.445 | 15.105 | 7.570 | 2.095         | 120 | 9.700 10.305 10.055 11.795  |
| Dies-Irae.chant.json             | cand-a135430    | 12.775 | 18.855 | 8.530 | 2.795         | 120 | 13.135 11.795 11.600 14.395 |
| Dies-Irae.chant.json             | cand-a135430-aa | 11.065 | 16.470 | 7.400 | 1.360         | 120 | 10.365 10.795 11.725 10.810 |
| In-manus-tuas.chant.json         | base-3623ba7    | 1.490  | 2.320  | 0.760 | 0.360         | 120 | 1.515 1.570 1.210 1.555     |
| In-manus-tuas.chant.json         | prev-3056403    | 1.305  | 2.290  | 0.735 | 0.510         | 120 | 1.170 1.225 1.625 1.115     |
| In-manus-tuas.chant.json         | cand-a135430    | 1.720  | 3.115  | 0.965 | 0.975         | 120 | 2.430 1.455 1.685 1.865     |
| In-manus-tuas.chant.json         | cand-a135430-aa | 1.520  | 2.185  | 0.765 | 0.510         | 120 | 1.245 1.755 1.505 1.565     |
| salva-nos.chant.json             | base-3623ba7    | 1.125  | 2.400  | 0.550 | 0.195         | 120 | 1.095 1.285 1.290 1.125     |
| salva-nos.chant.json             | prev-3056403    | 1.130  | 2.210  | 0.545 | 0.535         | 120 | 1.230 0.970 1.130 1.505     |
| salva-nos.chant.json             | cand-a135430    | 1.215  | 2.275  | 0.580 | 0.605         | 120 | 1.110 1.115 1.090 1.695     |
| salva-nos.chant.json             | cand-a135430-aa | 1.205  | 2.265  | 0.745 | 0.495         | 120 | 1.005 1.500 1.165 1.145     |
| de-profundis-antiphon.chant.json | base-3623ba7    | 0.390  | 0.770  | 0.205 | 0.240         | 120 | 0.385 0.405 0.560 0.320     |
| de-profundis-antiphon.chant.json | prev-3056403    | 0.435  | 0.935  | 0.170 | 0.290         | 120 | 0.545 0.365 0.595 0.305     |
| de-profundis-antiphon.chant.json | cand-a135430    | 0.380  | 0.730  | 0.230 | 0.105         | 120 | 0.445 0.340 0.340 0.410     |
| de-profundis-antiphon.chant.json | cand-a135430-aa | 0.415  | 0.860  | 0.220 | 0.275         | 120 | 0.630 0.400 0.355 0.365     |

| Case                             | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| -------------------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json          | prev-3056403 ÷ base-3623ba7    | 1.141 | 0.280      | 0.945      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ base-3623ba7    | 1.181 | 0.360      | 0.930      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ base-3623ba7 | 0.945 | -0.110     | 1.685      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ prev-3056403    | 1.035 | 0.080      | 0.945      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ prev-3056403 | 0.828 | -0.390     | 1.685      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ cand-a135430 | 0.800 | -0.470     | 1.685      | not distinguishable |
| Dies-Irae.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.890 | -1.290     | 2.095      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ base-3623ba7    | 1.089 | 1.040      | 2.795      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 0.943 | -0.670     | 1.775      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ prev-3056403    | 1.223 | 2.330      | 2.795      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.059 | 0.620      | 2.095      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ cand-a135430 | 0.866 | -1.710     | 2.795      | not distinguishable |
| In-manus-tuas.chant.json         | prev-3056403 ÷ base-3623ba7    | 0.876 | -0.185     | 0.510      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ base-3623ba7    | 1.154 | 0.230      | 0.975      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ base-3623ba7 | 1.020 | 0.030      | 0.510      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ prev-3056403    | 1.318 | 0.415      | 0.975      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ prev-3056403 | 1.165 | 0.215      | 0.510      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ cand-a135430 | 0.884 | -0.200     | 0.975      | not distinguishable |
| salva-nos.chant.json             | prev-3056403 ÷ base-3623ba7    | 1.004 | 0.005      | 0.535      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ base-3623ba7    | 1.080 | 0.090      | 0.605      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.071 | 0.080      | 0.495      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ prev-3056403    | 1.075 | 0.085      | 0.605      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.066 | 0.075      | 0.535      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ cand-a135430 | 0.992 | -0.010     | 0.605      | not distinguishable |
| de-profundis-antiphon.chant.json | prev-3056403 ÷ base-3623ba7    | 1.115 | 0.045      | 0.290      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ base-3623ba7    | 0.974 | -0.010     | 0.240      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ base-3623ba7 | 1.064 | 0.025      | 0.275      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ prev-3056403    | 0.874 | -0.055     | 0.290      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.954 | -0.020     | 0.290      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ cand-a135430 | 1.092 | 0.035      | 0.275      | not distinguishable |

#### calls 201–400 (steady)

| Case                             | Side            | Median | p95    | min   | Series spread | n   | Series medians           |
| -------------------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | ------------------------ |
| pater-noster.chant.json          | base-3623ba7    | 1.445  | 2.425  | 1.060 | 0.195         | 800 | 1.390 1.430 1.375 1.570  |
| pater-noster.chant.json          | prev-3056403    | 1.585  | 2.515  | 1.065 | 0.345         | 800 | 1.350 1.610 1.695 1.660  |
| pater-noster.chant.json          | cand-a135430    | 1.480  | 2.215  | 1.100 | 0.275         | 800 | 1.640 1.545 1.365 1.365  |
| pater-noster.chant.json          | cand-a135430-aa | 1.510  | 2.680  | 1.085 | 0.340         | 800 | 1.665 1.325 1.420 1.620  |
| Dies-Irae.chant.json             | base-3623ba7    | 8.175  | 11.910 | 6.070 | 0.225         | 800 | 8.185 8.235 8.050 8.275  |
| Dies-Irae.chant.json             | prev-3056403    | 9.140  | 12.045 | 6.365 | 0.450         | 800 | 9.280 8.965 9.370 8.920  |
| Dies-Irae.chant.json             | cand-a135430    | 8.240  | 11.960 | 6.220 | 0.560         | 800 | 7.960 8.260 8.310 8.520  |
| Dies-Irae.chant.json             | cand-a135430-aa | 9.205  | 13.790 | 6.195 | 3.015         | 800 | 9.115 9.330 11.140 8.125 |
| In-manus-tuas.chant.json         | base-3623ba7    | 1.085  | 1.745  | 0.640 | 0.350         | 800 | 1.005 1.250 0.900 1.065  |
| In-manus-tuas.chant.json         | prev-3056403    | 0.975  | 1.820  | 0.650 | 0.350         | 800 | 0.875 0.850 1.060 1.200  |
| In-manus-tuas.chant.json         | cand-a135430    | 1.095  | 1.770  | 0.640 | 0.375         | 800 | 0.860 1.235 0.980 1.215  |
| In-manus-tuas.chant.json         | cand-a135430-aa | 1.150  | 1.700  | 0.825 | 0.215         | 800 | 1.165 1.245 1.130 1.030  |
| salva-nos.chant.json             | base-3623ba7    | 0.720  | 1.135  | 0.455 | 0.290         | 800 | 0.760 0.610 0.600 0.890  |
| salva-nos.chant.json             | prev-3056403    | 0.705  | 1.420  | 0.455 | 0.205         | 800 | 0.635 0.840 0.665 0.725  |
| salva-nos.chant.json             | cand-a135430    | 0.655  | 1.045  | 0.450 | 0.110         | 800 | 0.610 0.715 0.605 0.690  |
| salva-nos.chant.json             | cand-a135430-aa | 0.835  | 1.290  | 0.605 | 0.150         | 800 | 0.880 0.810 0.730 0.860  |
| de-profundis-antiphon.chant.json | base-3623ba7    | 0.150  | 0.245  | 0.105 | 0.050         | 800 | 0.175 0.125 0.130 0.165  |
| de-profundis-antiphon.chant.json | prev-3056403    | 0.165  | 0.260  | 0.105 | 0.025         | 800 | 0.155 0.180 0.165 0.155  |
| de-profundis-antiphon.chant.json | cand-a135430    | 0.175  | 0.275  | 0.110 | 0.065         | 800 | 0.210 0.145 0.150 0.190  |
| de-profundis-antiphon.chant.json | cand-a135430-aa | 0.165  | 0.320  | 0.105 | 0.055         | 800 | 0.195 0.180 0.145 0.140  |

| Case                             | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| -------------------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json          | prev-3056403 ÷ base-3623ba7    | 1.097 | 0.140      | 0.345      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ base-3623ba7    | 1.024 | 0.035      | 0.275      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ base-3623ba7 | 1.045 | 0.065      | 0.340      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ prev-3056403    | 0.934 | -0.105     | 0.345      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ prev-3056403 | 0.953 | -0.075     | 0.345      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ cand-a135430 | 1.020 | 0.030      | 0.340      | not distinguishable |
| Dies-Irae.chant.json             | prev-3056403 ÷ base-3623ba7    | 1.118 | 0.965      | 0.450      | over +10%           |
| Dies-Irae.chant.json             | cand-a135430 ÷ base-3623ba7    | 1.008 | 0.065      | 0.560      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.126 | 1.030      | 3.015      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ prev-3056403    | 0.902 | -0.900     | 0.560      | within +10%         |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.007 | 0.065      | 3.015      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.117 | 0.965      | 3.015      | not distinguishable |
| In-manus-tuas.chant.json         | prev-3056403 ÷ base-3623ba7    | 0.899 | -0.110     | 0.350      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ base-3623ba7    | 1.009 | 0.010      | 0.375      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ base-3623ba7 | 1.060 | 0.065      | 0.350      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ prev-3056403    | 1.123 | 0.120      | 0.375      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ prev-3056403 | 1.179 | 0.175      | 0.350      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ cand-a135430 | 1.050 | 0.055      | 0.375      | not distinguishable |
| salva-nos.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.979 | -0.015     | 0.290      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.910 | -0.065     | 0.290      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.160 | 0.115      | 0.290      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ prev-3056403    | 0.929 | -0.050     | 0.205      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.184 | 0.130      | 0.205      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.275 | 0.180      | 0.150      | over +10%           |
| de-profundis-antiphon.chant.json | prev-3056403 ÷ base-3623ba7    | 1.100 | 0.015      | 0.050      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ base-3623ba7    | 1.167 | 0.025      | 0.065      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ base-3623ba7 | 1.100 | 0.015      | 0.055      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ prev-3056403    | 1.061 | 0.010      | 0.065      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ prev-3056403 | 1.000 | 0.000      | 0.055      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ cand-a135430 | 0.943 | -0.010     | 0.065      | not distinguishable |

### firefox 159.0

#### calls 1–5

| Case                             | Side            | Median | p95    | min    | Series spread | n   | Series medians              |
| -------------------------------- | --------------- | ------ | ------ | ------ | ------------- | --- | --------------------------- |
| pater-noster.chant.json          | base-3623ba7    | 5.940  | 20.720 | 3.940  | 1.120         | 20  | 6.420 5.940 6.460 5.340     |
| pater-noster.chant.json          | prev-3056403    | 6.140  | 18.520 | 3.500  | 2.020         | 20  | 4.460 6.300 5.200 6.480     |
| pater-noster.chant.json          | cand-a135430    | 5.580  | 17.300 | 4.020  | 1.000         | 20  | 5.480 5.220 6.220 5.580     |
| pater-noster.chant.json          | cand-a135430-aa | 6.100  | 18.380 | 3.740  | 0.980         | 20  | 6.280 6.100 6.180 5.300     |
| Dies-Irae.chant.json             | base-3623ba7    | 23.440 | 41.400 | 13.280 | 4.040         | 20  | 23.440 20.140 22.180 24.180 |
| Dies-Irae.chant.json             | prev-3056403    | 19.840 | 38.600 | 12.740 | 6.460         | 20  | 19.800 16.880 22.480 23.340 |
| Dies-Irae.chant.json             | cand-a135430    | 20.200 | 48.700 | 14.380 | 1.300         | 20  | 20.200 19.800 21.020 19.720 |
| Dies-Irae.chant.json             | cand-a135430-aa | 23.900 | 45.040 | 12.080 | 7.400         | 20  | 25.360 17.960 23.900 23.760 |
| In-manus-tuas.chant.json         | base-3623ba7    | 3.840  | 15.540 | 2.720  | 1.020         | 20  | 3.760 3.840 4.780 3.840     |
| In-manus-tuas.chant.json         | prev-3056403    | 3.860  | 16.000 | 2.800  | 1.520         | 20  | 3.680 3.620 3.860 5.140     |
| In-manus-tuas.chant.json         | cand-a135430    | 4.540  | 15.100 | 2.520  | 1.420         | 20  | 4.580 4.680 4.460 3.260     |
| In-manus-tuas.chant.json         | cand-a135430-aa | 4.080  | 15.120 | 2.620  | 1.420         | 20  | 4.500 4.040 4.080 3.080     |
| salva-nos.chant.json             | base-3623ba7    | 3.320  | 15.040 | 1.380  | 1.560         | 20  | 3.780 2.220 2.780 3.460     |
| salva-nos.chant.json             | prev-3056403    | 3.900  | 33.520 | 1.600  | 9.740         | 20  | 3.600 2.780 3.400 12.520    |
| salva-nos.chant.json             | cand-a135430    | 2.840  | 15.980 | 1.340  | 0.960         | 20  | 2.840 2.400 2.440 3.360     |
| salva-nos.chant.json             | cand-a135430-aa | 3.360  | 8.900  | 1.840  | 0.280         | 20  | 3.220 3.500 3.360 3.320     |
| de-profundis-antiphon.chant.json | base-3623ba7    | 1.880  | 17.500 | 0.880  | 3.500         | 20  | 1.880 4.980 1.480 1.620     |
| de-profundis-antiphon.chant.json | prev-3056403    | 2.740  | 21.180 | 0.840  | 3.220         | 20  | 1.140 2.560 2.300 4.360     |
| de-profundis-antiphon.chant.json | cand-a135430    | 1.500  | 6.820  | 0.840  | 0.120         | 20  | 1.480 1.380 1.500 1.500     |
| de-profundis-antiphon.chant.json | cand-a135430-aa | 1.520  | 7.860  | 0.860  | 0.520         | 20  | 1.340 1.280 1.800 1.560     |

| Case                             | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| -------------------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json          | prev-3056403 ÷ base-3623ba7    | 1.034 | 0.200      | 2.020      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ base-3623ba7    | 0.939 | -0.360     | 1.120      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ base-3623ba7 | 1.027 | 0.160      | 1.120      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ prev-3056403    | 0.909 | -0.560     | 2.020      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ prev-3056403 | 0.993 | -0.040     | 2.020      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ cand-a135430 | 1.093 | 0.520      | 1.000      | not distinguishable |
| Dies-Irae.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.846 | -3.600     | 6.460      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.862 | -3.240     | 4.040      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.020 | 0.460      | 7.400      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ prev-3056403    | 1.018 | 0.360      | 6.460      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.205 | 4.060      | 7.400      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.183 | 3.700      | 7.400      | not distinguishable |
| In-manus-tuas.chant.json         | prev-3056403 ÷ base-3623ba7    | 1.005 | 0.020      | 1.520      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ base-3623ba7    | 1.182 | 0.700      | 1.420      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ base-3623ba7 | 1.063 | 0.240      | 1.420      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ prev-3056403    | 1.176 | 0.680      | 1.520      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ prev-3056403 | 1.057 | 0.220      | 1.520      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ cand-a135430 | 0.899 | -0.460     | 1.420      | not distinguishable |
| salva-nos.chant.json             | prev-3056403 ÷ base-3623ba7    | 1.175 | 0.580      | 9.740      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.855 | -0.480     | 1.560      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.012 | 0.040      | 1.560      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ prev-3056403    | 0.728 | -1.060     | 9.740      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ prev-3056403 | 0.862 | -0.540     | 9.740      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.183 | 0.520      | 0.960      | not distinguishable |
| de-profundis-antiphon.chant.json | prev-3056403 ÷ base-3623ba7    | 1.457 | 0.860      | 3.500      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ base-3623ba7    | 0.798 | -0.380     | 3.500      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.809 | -0.360     | 3.500      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ prev-3056403    | 0.547 | -1.240     | 3.220      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ prev-3056403 | 0.555 | -1.220     | 3.220      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ cand-a135430 | 1.013 | 0.020      | 0.520      | not distinguishable |

#### calls 6–35

| Case                             | Side            | Median | p95    | min   | Series spread | n   | Series medians              |
| -------------------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | --------------------------- |
| pater-noster.chant.json          | base-3623ba7    | 2.340  | 4.560  | 1.340 | 0.740         | 120 | 2.760 2.620 2.260 2.020     |
| pater-noster.chant.json          | prev-3056403    | 2.080  | 4.560  | 1.260 | 0.920         | 120 | 1.720 2.180 2.140 2.640     |
| pater-noster.chant.json          | cand-a135430    | 2.500  | 4.400  | 1.540 | 0.600         | 120 | 2.360 2.220 2.540 2.820     |
| pater-noster.chant.json          | cand-a135430-aa | 2.440  | 5.040  | 1.340 | 0.180         | 120 | 2.440 2.560 2.600 2.420     |
| Dies-Irae.chant.json             | base-3623ba7    | 13.500 | 20.900 | 7.540 | 2.980         | 120 | 14.760 12.580 14.140 11.780 |
| Dies-Irae.chant.json             | prev-3056403    | 12.980 | 17.740 | 7.560 | 2.380         | 120 | 12.480 12.660 13.100 14.860 |
| Dies-Irae.chant.json             | cand-a135430    | 12.960 | 22.440 | 7.940 | 1.640         | 120 | 12.700 14.340 12.940 12.920 |
| Dies-Irae.chant.json             | cand-a135430-aa | 13.640 | 20.780 | 7.580 | 2.480         | 120 | 15.060 12.580 14.580 13.040 |
| In-manus-tuas.chant.json         | base-3623ba7    | 1.680  | 2.980  | 0.940 | 0.280         | 120 | 1.680 1.740 1.460 1.680     |
| In-manus-tuas.chant.json         | prev-3056403    | 1.740  | 3.260  | 0.900 | 0.160         | 120 | 1.660 1.780 1.820 1.800     |
| In-manus-tuas.chant.json         | cand-a135430    | 1.960  | 3.660  | 0.900 | 0.860         | 120 | 1.840 2.360 2.040 1.500     |
| In-manus-tuas.chant.json         | cand-a135430-aa | 1.920  | 3.440  | 1.060 | 0.520         | 120 | 1.980 1.800 2.240 1.720     |
| salva-nos.chant.json             | base-3623ba7    | 1.220  | 2.280  | 0.620 | 0.380         | 120 | 1.460 1.140 1.080 1.380     |
| salva-nos.chant.json             | prev-3056403    | 1.360  | 3.160  | 0.760 | 1.020         | 120 | 1.340 1.120 1.280 2.140     |
| salva-nos.chant.json             | cand-a135430    | 1.180  | 2.100  | 0.560 | 0.100         | 120 | 1.200 1.100 1.180 1.200     |
| salva-nos.chant.json             | cand-a135430-aa | 1.420  | 2.500  | 0.780 | 0.160         | 120 | 1.440 1.320 1.480 1.480     |
| de-profundis-antiphon.chant.json | base-3623ba7    | 0.540  | 1.420  | 0.200 | 0.680         | 120 | 0.360 1.040 0.540 0.520     |
| de-profundis-antiphon.chant.json | prev-3056403    | 0.480  | 1.880  | 0.260 | 0.180         | 120 | 0.440 0.400 0.580 0.500     |
| de-profundis-antiphon.chant.json | cand-a135430    | 0.440  | 1.080  | 0.240 | 0.200         | 120 | 0.380 0.500 0.580 0.440     |
| de-profundis-antiphon.chant.json | cand-a135430-aa | 0.520  | 1.220  | 0.300 | 0.200         | 120 | 0.500 0.460 0.560 0.660     |

| Case                             | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| -------------------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json          | prev-3056403 ÷ base-3623ba7    | 0.889 | -0.260     | 0.920      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ base-3623ba7    | 1.068 | 0.160      | 0.740      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ base-3623ba7 | 1.043 | 0.100      | 0.740      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ prev-3056403    | 1.202 | 0.420      | 0.920      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ prev-3056403 | 1.173 | 0.360      | 0.920      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ cand-a135430 | 0.976 | -0.060     | 0.600      | not distinguishable |
| Dies-Irae.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.961 | -0.520     | 2.980      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.960 | -0.540     | 2.980      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.010 | 0.140      | 2.980      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ prev-3056403    | 0.998 | -0.020     | 2.380      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.051 | 0.660      | 2.480      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.052 | 0.680      | 2.480      | not distinguishable |
| In-manus-tuas.chant.json         | prev-3056403 ÷ base-3623ba7    | 1.036 | 0.060      | 0.280      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ base-3623ba7    | 1.167 | 0.280      | 0.860      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ base-3623ba7 | 1.143 | 0.240      | 0.520      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ prev-3056403    | 1.126 | 0.220      | 0.860      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ prev-3056403 | 1.103 | 0.180      | 0.520      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ cand-a135430 | 0.980 | -0.040     | 0.860      | not distinguishable |
| salva-nos.chant.json             | prev-3056403 ÷ base-3623ba7    | 1.115 | 0.140      | 1.020      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.967 | -0.040     | 0.380      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.164 | 0.200      | 0.380      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ prev-3056403    | 0.868 | -0.180     | 1.020      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.044 | 0.060      | 1.020      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ cand-a135430 | 1.203 | 0.240      | 0.160      | over +10%           |
| de-profundis-antiphon.chant.json | prev-3056403 ÷ base-3623ba7    | 0.889 | -0.060     | 0.680      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ base-3623ba7    | 0.815 | -0.100     | 0.680      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ base-3623ba7 | 0.963 | -0.020     | 0.680      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ prev-3056403    | 0.917 | -0.040     | 0.200      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ prev-3056403 | 1.083 | 0.040      | 0.200      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ cand-a135430 | 1.182 | 0.080      | 0.200      | not distinguishable |

#### calls 201–400 (steady)

| Case                             | Side            | Median | p95    | min   | Series spread | n   | Series medians            |
| -------------------------------- | --------------- | ------ | ------ | ----- | ------------- | --- | ------------------------- |
| pater-noster.chant.json          | base-3623ba7    | 1.280  | 1.980  | 1.100 | 0.060         | 800 | 1.280 1.320 1.260 1.280   |
| pater-noster.chant.json          | prev-3056403    | 1.300  | 2.020  | 1.100 | 0.160         | 800 | 1.240 1.380 1.340 1.220   |
| pater-noster.chant.json          | cand-a135430    | 1.420  | 2.180  | 1.120 | 0.280         | 800 | 1.440 1.560 1.380 1.280   |
| pater-noster.chant.json          | cand-a135430-aa | 1.460  | 2.080  | 1.160 | 0.120         | 800 | 1.460 1.420 1.420 1.540   |
| Dies-Irae.chant.json             | base-3623ba7    | 8.900  | 12.540 | 7.100 | 1.280         | 800 | 8.860 8.160 9.440 9.060   |
| Dies-Irae.chant.json             | prev-3056403    | 8.880  | 12.520 | 7.200 | 1.000         | 800 | 9.020 8.700 9.180 8.180   |
| Dies-Irae.chant.json             | cand-a135430    | 9.680  | 14.060 | 7.200 | 2.080         | 800 | 9.360 8.240 10.320 10.020 |
| Dies-Irae.chant.json             | cand-a135430-aa | 9.320  | 13.060 | 7.600 | 0.960         | 800 | 8.880 9.340 8.900 9.840   |
| In-manus-tuas.chant.json         | base-3623ba7    | 0.780  | 1.380  | 0.640 | 0.140         | 800 | 0.740 0.880 0.740 0.740   |
| In-manus-tuas.chant.json         | prev-3056403    | 0.800  | 1.100  | 0.660 | 0.120         | 800 | 0.860 0.840 0.740 0.760   |
| In-manus-tuas.chant.json         | cand-a135430    | 0.840  | 1.160  | 0.660 | 0.080         | 800 | 0.860 0.840 0.840 0.780   |
| In-manus-tuas.chant.json         | cand-a135430-aa | 0.800  | 1.120  | 0.660 | 0.140         | 800 | 0.860 0.880 0.760 0.740   |
| salva-nos.chant.json             | base-3623ba7    | 0.580  | 1.120  | 0.440 | 0.140         | 800 | 0.640 0.560 0.500 0.620   |
| salva-nos.chant.json             | prev-3056403    | 0.560  | 1.080  | 0.440 | 0.120         | 800 | 0.540 0.500 0.580 0.620   |
| salva-nos.chant.json             | cand-a135430    | 0.540  | 1.100  | 0.440 | 0.100         | 800 | 0.560 0.500 0.520 0.600   |
| salva-nos.chant.json             | cand-a135430-aa | 0.520  | 0.840  | 0.440 | 0.020         | 800 | 0.500 0.520 0.500 0.520   |
| de-profundis-antiphon.chant.json | base-3623ba7    | 0.160  | 0.320  | 0.080 | 0.060         | 800 | 0.120 0.160 0.180 0.160   |
| de-profundis-antiphon.chant.json | prev-3056403    | 0.140  | 0.300  | 0.080 | 0.060         | 800 | 0.140 0.100 0.120 0.160   |
| de-profundis-antiphon.chant.json | cand-a135430    | 0.140  | 0.280  | 0.080 | 0.040         | 800 | 0.120 0.160 0.160 0.140   |
| de-profundis-antiphon.chant.json | cand-a135430-aa | 0.160  | 0.320  | 0.100 | 0.020         | 800 | 0.160 0.140 0.140 0.160   |

| Case                             | Comparison                     | Ratio | Difference | Max spread | Verdict             |
| -------------------------------- | ------------------------------ | ----- | ---------- | ---------- | ------------------- |
| pater-noster.chant.json          | prev-3056403 ÷ base-3623ba7    | 1.016 | 0.020      | 0.160      | not distinguishable |
| pater-noster.chant.json          | cand-a135430 ÷ base-3623ba7    | 1.109 | 0.140      | 0.280      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ base-3623ba7 | 1.141 | 0.180      | 0.120      | over +10%           |
| pater-noster.chant.json          | cand-a135430 ÷ prev-3056403    | 1.092 | 0.120      | 0.280      | not distinguishable |
| pater-noster.chant.json          | cand-a135430-aa ÷ prev-3056403 | 1.123 | 0.160      | 0.160      | over +10%           |
| pater-noster.chant.json          | cand-a135430-aa ÷ cand-a135430 | 1.028 | 0.040      | 0.280      | not distinguishable |
| Dies-Irae.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.998 | -0.020     | 1.280      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ base-3623ba7    | 1.088 | 0.780      | 2.080      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 1.047 | 0.420      | 1.280      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430 ÷ prev-3056403    | 1.090 | 0.800      | 2.080      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ prev-3056403 | 1.050 | 0.440      | 1.000      | not distinguishable |
| Dies-Irae.chant.json             | cand-a135430-aa ÷ cand-a135430 | 0.963 | -0.360     | 2.080      | not distinguishable |
| In-manus-tuas.chant.json         | prev-3056403 ÷ base-3623ba7    | 1.026 | 0.020      | 0.140      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ base-3623ba7    | 1.077 | 0.060      | 0.140      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ base-3623ba7 | 1.026 | 0.020      | 0.140      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430 ÷ prev-3056403    | 1.050 | 0.040      | 0.120      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ prev-3056403 | 1.000 | 0.000      | 0.140      | not distinguishable |
| In-manus-tuas.chant.json         | cand-a135430-aa ÷ cand-a135430 | 0.952 | -0.040     | 0.140      | not distinguishable |
| salva-nos.chant.json             | prev-3056403 ÷ base-3623ba7    | 0.966 | -0.020     | 0.140      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ base-3623ba7    | 0.931 | -0.040     | 0.140      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ base-3623ba7 | 0.897 | -0.060     | 0.140      | not distinguishable |
| salva-nos.chant.json             | cand-a135430 ÷ prev-3056403    | 0.964 | -0.020     | 0.120      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ prev-3056403 | 0.929 | -0.040     | 0.120      | not distinguishable |
| salva-nos.chant.json             | cand-a135430-aa ÷ cand-a135430 | 0.963 | -0.020     | 0.100      | not distinguishable |
| de-profundis-antiphon.chant.json | prev-3056403 ÷ base-3623ba7    | 0.875 | -0.020     | 0.060      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ base-3623ba7    | 0.875 | -0.020     | 0.060      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ base-3623ba7 | 1.000 | -0.000     | 0.060      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430 ÷ prev-3056403    | 1.000 | 0.000      | 0.060      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ prev-3056403 | 1.143 | 0.020      | 0.060      | not distinguishable |
| de-profundis-antiphon.chant.json | cand-a135430-aa ÷ cand-a135430 | 1.143 | 0.020      | 0.040      | not distinguishable |
