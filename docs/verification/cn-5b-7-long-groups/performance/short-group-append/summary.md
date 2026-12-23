# Short-group append diagnostic

```json
{
  "baseline": {
    "ref": "cd50087",
    "sha": "cd50087a91f5e1a04b8768153c0adac8ac739dfe"
  },
  "candidate": {
    "ref": "674e29f",
    "sha": "674e29fbbea7453dbaf8a42a9dc8fda2c56af7c3"
  },
  "node": "v24.12.0",
  "platform": "linux 6.17.9-76061709-generic",
  "cpu": "Intel(R) Core(TM) Ultra 7 255H",
  "cpus": 16,
  "build": "optimized (vite build, minified), open groups enabled and the preview counter added by this script, both sides",
  "document": "Dies-Irae.chant.json with filler climacus groups after group 228; levels [{\"length\":8,\"filler\":0},{\"length\":64,\"filler\":45},{\"length\":128,\"filler\":111},{\"length\":255,\"filler\":237}]; notes before the series {\"8\":613,\"64\":658,\"128\":724,\"255\":850}",
  "interaction": "select the anchor note, Note entry, then climacus groups: Shift+Enter, Enter, Enter",
  "protocol": {
    "rounds": 4,
    "warmups": 6,
    "repetitions": 30,
    "order": [
      "baseline → candidate",
      "candidate → baseline",
      "baseline → candidate",
      "candidate → baseline"
    ],
    "series": "a fresh browser context per series; every round runs each side once per level, the side order alternating between rounds"
  },
  "long": "docs/verification/cn-5b-7-long-groups/performance/long-group-optimized/samples.json"
}
```

### chromium 159.0.8154.6: append to the next painted frame

Milliseconds from the Enter key event. Short: three-note climacus groups (lengths 1 to 3 after the append), pooled; document notes are those after each append. Long: the candidate long-group samples at that length (measure.mjs), for comparison.

| Level            | Document notes (short) | Baseline median | p95    | min    | n   | spread | Candidate median | p95    | min    | n   | spread | Ratio | Verdict             | Long-group median | p95    | min    | n   | spread |
| ---------------- | ---------------------- | --------------- | ------ | ------ | --- | ------ | ---------------- | ------ | ------ | --- | ------ | ----- | ------------------- | ----------------- | ------ | ------ | --- | ------ |
| 8 (filler 0)     | 620–649 (long: 621)    | 53.390          | 77.565 | 43.845 | 120 | 2.100  | 54.230           | 87.365 | 44.355 | 120 | 8.280  | 1.016 | not distinguishable | 77.285            | 86.450 | 56.070 | 32  | 10.960 |
| 64 (filler 45)   | 665–694 (long: 677)    | 55.535          | 81.225 | 45.010 | 120 | 2.545  | 54.850           | 79.195 | 45.250 | 120 | 4.415  | 0.988 | not distinguishable | 74.985            | 84.835 | 54.260 | 32  | 2.720  |
| 128 (filler 111) | 731–760 (long: 741)    | 57.015          | 85.760 | 47.610 | 120 | 8.305  | 59.495           | 81.930 | 48.330 | 120 | 6.210  | 1.043 | not distinguishable | 76.200            | 84.265 | 56.100 | 32  | 14.215 |
| 255 (filler 237) | 857–886 (long: 868)    | 64.985          | 90.300 | 50.390 | 120 | 6.825  | 63.890           | 85.185 | 49.755 | 120 | 8.655  | 0.983 | not distinguishable | 82.295            | 99.960 | 67.855 | 32  | 12.305 |

#### chromium: by group length after the append, all levels pooled

| Group length | Baseline median | p95    | n   | Candidate median | p95    | n   |
| ------------ | --------------- | ------ | --- | ---------------- | ------ | --- |
| 1            | 58.670          | 78.770 | 160 | 59.830           | 84.780 | 160 |
| 2            | 63.210          | 93.455 | 160 | 64.505           | 85.885 | 160 |
| 3            | 53.540          | 78.150 | 160 | 54.945           | 73.845 | 160 |

### firefox 159.0: append to the next painted frame

Milliseconds from the Enter key event. Short: three-note climacus groups (lengths 1 to 3 after the append), pooled; document notes are those after each append. Long: the candidate long-group samples at that length (measure.mjs), for comparison.

| Level            | Document notes (short) | Baseline median | p95     | min    | n   | spread | Candidate median | p95     | min    | n   | spread | Ratio | Verdict             | Long-group median | p95     | min    | n   | spread |
| ---------------- | ---------------------- | --------------- | ------- | ------ | --- | ------ | ---------------- | ------- | ------ | --- | ------ | ----- | ------------------- | ----------------- | ------- | ------ | --- | ------ |
| 8 (filler 0)     | 620–649 (long: 621)    | 83.380          | 109.920 | 67.320 | 120 | 10.840 | 82.000           | 113.100 | 63.700 | 120 | 3.300  | 0.983 | not distinguishable | 100.340           | 122.640 | 66.440 | 32  | 13.580 |
| 64 (filler 45)   | 665–694 (long: 677)    | 84.460          | 115.900 | 68.880 | 120 | 4.300  | 83.700           | 120.020 | 68.160 | 120 | 7.580  | 0.991 | not distinguishable | 109.740           | 147.680 | 69.920 | 32  | 17.420 |
| 128 (filler 111) | 731–760 (long: 741)    | 85.980          | 131.300 | 71.740 | 120 | 6.520  | 85.060           | 126.080 | 68.400 | 120 | 7.940  | 0.989 | not distinguishable | 105.780           | 130.420 | 74.500 | 32  | 30.200 |
| 255 (filler 237) | 857–886 (long: 868)    | 92.820          | 136.760 | 69.340 | 120 | 21.640 | 90.280           | 125.920 | 76.040 | 120 | 10.420 | 0.973 | not distinguishable | 126.220           | 160.200 | 84.760 | 32  | 18.720 |

#### firefox: by group length after the append, all levels pooled

| Group length | Baseline median | p95     | n   | Candidate median | p95     | n   |
| ------------ | --------------- | ------- | --- | ---------------- | ------- | --- |
| 1            | 80.080          | 105.240 | 160 | 82.460           | 105.860 | 160 |
| 2            | 97.780          | 134.980 | 160 | 96.460           | 126.840 | 160 |
| 3            | 83.160          | 111.220 | 160 | 82.360           | 119.880 | 160 |
