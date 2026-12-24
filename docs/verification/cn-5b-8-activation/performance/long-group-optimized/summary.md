# Long-group timing

```json
{
  "ref": "2da4945",
  "sha": "2da4945f685b980628c6e0e90b679f42c0419f71",
  "node": "v24.12.0",
  "platform": "linux 6.17.9-76061709-generic",
  "cpu": "Intel(R) Core(TM) Ultra 7 255H",
  "cpus": 16,
  "playwright": "1.65.1",
  "build": "optimized (vite build, minified)",
  "openGroups": "active in the measured revision (CN-5B-8 and later)",
  "resumed": null,
  "document": "Dies-Irae.chant.json with one group after group 228, notes at long-group.mjs pitchAt",
  "protocol": {
    "rounds": 4,
    "warmups": 5,
    "repetitions": 30,
    "sessions": 32,
    "warmupSessions": 1,
    "library": "candidate only; every case once per round; Node in one process, browsers a fresh page per series",
    "application": "a fresh browser context per session; each session enters 255 notes; pointer series of warm-ups + repetitions in the first session of each series"
  },
  "browsers": {
    "chromium": {
      "version": "159.0.8154.6",
      "crossOriginIsolated": true
    },
    "firefox": {
      "version": "159.0",
      "crossOriginIsolated": true
    }
  }
}
```

### Library: Node

Milliseconds per call.

| Case            | Median | p95    | Min    | n   | Series | Spread | Budget                   |
| --------------- | ------ | ------ | ------ | --- | ------ | ------ | ------------------------ |
| layout 0        | 11.830 | 23.248 | 8.550  | 120 | 4      | 5.722  |                          |
| layout 8        | 11.416 | 24.027 | 8.849  | 120 | 4      | 1.710  |                          |
| layout 32       | 11.741 | 23.160 | 9.634  | 120 | 4      | 1.696  |                          |
| layout 46       | 11.735 | 21.841 | 9.443  | 120 | 4      | 1.054  |                          |
| layout 64       | 11.564 | 21.901 | 9.179  | 120 | 4      | 0.779  |                          |
| layout 128      | 12.541 | 23.030 | 9.739  | 120 | 4      | 1.960  |                          |
| layout 255      | 13.712 | 24.493 | 10.812 | 120 | 4      | 0.790  |                          |
| preview 8       | 2.311  | 5.400  | 1.820  | 120 | 4      | 1.048  | median ≤ 16 ms           |
| preview 32      | 2.487  | 5.253  | 1.801  | 120 | 4      | 0.801  | median ≤ 16 ms           |
| preview 46      | 2.295  | 3.941  | 1.859  | 120 | 4      | 0.268  | median ≤ 16 ms           |
| preview 64      | 2.385  | 4.582  | 1.919  | 120 | 4      | 0.199  | median ≤ 16 ms           |
| preview 128     | 2.556  | 6.314  | 2.109  | 120 | 4      | 0.306  | no budget at this length |
| preview 255     | 3.068  | 6.455  | 2.553  | 120 | 4      | 1.139  | median ≤ 50 ms           |
| resolution 255  | 0.018  | 0.025  | 0.013  | 120 | 4      | 0.007  |                          |
| resolution 500  | 0.033  | 0.065  | 0.026  | 120 | 4      | 0.014  |                          |
| resolution 1000 | 0.064  | 0.080  | 0.047  | 120 | 4      | 0.020  |                          |

Resolution, median per note: 0.000 ms at 255, 0.000 ms at 1,000; ratio of medians 1,000 / 255 = 3.59 (linear: 3.92).

### Library: chromium 159.0.8154.6

Milliseconds per call.

| Case            | Median | p95    | Min    | n   | Series | Spread | Budget                   |
| --------------- | ------ | ------ | ------ | --- | ------ | ------ | ------------------------ |
| layout 0        | 12.775 | 16.145 | 8.875  | 120 | 4      | 1.475  |                          |
| layout 8        | 13.470 | 20.780 | 9.015  | 120 | 4      | 3.270  |                          |
| layout 32       | 13.040 | 23.150 | 9.050  | 120 | 4      | 0.750  |                          |
| layout 46       | 14.010 | 18.765 | 9.565  | 120 | 4      | 3.630  |                          |
| layout 64       | 14.575 | 20.220 | 9.010  | 120 | 4      | 2.985  |                          |
| layout 128      | 14.120 | 23.470 | 10.210 | 120 | 4      | 2.110  |                          |
| layout 255      | 15.770 | 23.070 | 10.160 | 120 | 4      | 3.665  |                          |
| preview 8       | 2.910  | 4.430  | 2.060  | 120 | 4      | 0.195  | median ≤ 16 ms           |
| preview 32      | 2.820  | 4.410  | 1.690  | 120 | 4      | 0.745  | median ≤ 16 ms           |
| preview 46      | 2.920  | 4.870  | 1.755  | 120 | 4      | 1.345  | median ≤ 16 ms           |
| preview 64      | 2.950  | 4.420  | 1.870  | 120 | 4      | 0.720  | median ≤ 16 ms           |
| preview 128     | 3.195  | 6.095  | 1.990  | 120 | 4      | 0.725  | no budget at this length |
| preview 255     | 3.670  | 5.600  | 2.195  | 120 | 4      | 1.170  | median ≤ 50 ms           |
| resolution 255  | 0.085  | 0.445  | 0.020  | 120 | 4      | 0.030  |                          |
| resolution 500  | 0.105  | 0.560  | 0.030  | 120 | 4      | 0.040  |                          |
| resolution 1000 | 0.145  | 0.365  | 0.070  | 120 | 4      | 0.060  |                          |

Resolution, median per note: 0.000 ms at 255, 0.000 ms at 1,000; ratio of medians 1,000 / 255 = 1.71 (linear: 3.92).

### Library: firefox 159.0

Milliseconds per call.

| Case            | Median | p95    | Min    | n   | Series | Spread | Budget                   |
| --------------- | ------ | ------ | ------ | --- | ------ | ------ | ------------------------ |
| layout 0        | 15.120 | 26.580 | 8.640  | 120 | 4      | 1.940  |                          |
| layout 8        | 14.580 | 24.260 | 9.740  | 120 | 4      | 1.780  |                          |
| layout 32       | 14.980 | 23.240 | 9.200  | 120 | 4      | 2.040  |                          |
| layout 46       | 15.200 | 23.500 | 9.120  | 120 | 4      | 1.600  |                          |
| layout 64       | 16.400 | 22.140 | 10.260 | 120 | 4      | 2.960  |                          |
| layout 128      | 16.280 | 28.460 | 9.880  | 120 | 4      | 1.220  |                          |
| layout 255      | 17.660 | 29.340 | 14.280 | 120 | 4      | 1.460  |                          |
| preview 8       | 4.040  | 6.160  | 3.020  | 120 | 4      | 0.600  | median ≤ 16 ms           |
| preview 32      | 4.320  | 8.460  | 3.200  | 120 | 4      | 0.820  | median ≤ 16 ms           |
| preview 46      | 4.660  | 9.100  | 3.320  | 120 | 4      | 0.640  | median ≤ 16 ms           |
| preview 64      | 4.620  | 8.180  | 3.260  | 120 | 4      | 1.060  | median ≤ 16 ms           |
| preview 128     | 5.600  | 9.380  | 3.760  | 120 | 4      | 1.120  | no budget at this length |
| preview 255     | 5.400  | 7.540  | 4.040  | 120 | 4      | 0.600  | median ≤ 50 ms           |
| resolution 255  | 0.060  | 0.160  | 0.020  | 120 | 4      | 0.040  |                          |
| resolution 500  | 0.100  | 0.200  | 0.040  | 120 | 4      | 0.060  |                          |
| resolution 1000 | 0.160  | 0.460  | 0.080  | 120 | 4      | 0.060  |                          |

Resolution, median per note: 0.000 ms at 255, 0.000 ms at 1,000; ratio of medians 1,000 / 255 = 2.67 (linear: 3.92).

### Application: chromium 159.0.8154.6: append to the next painted frame

Milliseconds from the Enter key event; one sample per session and length.

| Group length after the append | Median | p95     | Min    | n   | Series | Spread | Over 16 ms | Over 50 ms | Budget          |
| ----------------------------- | ------ | ------- | ------ | --- | ------ | ------ | ---------- | ---------- | --------------- |
| 8                             | 60.905 | 80.230  | 46.045 | 32  | 4      | 27.155 | 100.0%     | 71.9%      |                 |
| 32                            | 59.105 | 78.840  | 42.900 | 32  | 4      | 23.885 | 100.0%     | 71.9%      |                 |
| 46                            | 82.245 | 95.195  | 52.755 | 32  | 4      | 33.985 | 100.0%     | 100.0%     |                 |
| 64                            | 64.830 | 78.400  | 43.475 | 32  | 4      | 29.285 | 100.0%     | 62.5%      |                 |
| 128                           | 57.530 | 81.910  | 46.225 | 32  | 4      | 10.980 | 100.0%     | 75.0%      |                 |
| 255                           | 72.810 | 100.130 | 54.515 | 32  | 4      | 33.115 | 100.0%     | 100.0%     | median ≤ 100 ms |

### Application: chromium 159.0.8154.6: pointer move to the next painted preview

Milliseconds from the pointer event; no budget (owner judgement at G-D). Previews: `renderNoteEntryPreview` calls per move.

| Candidate group length | Median | p95    | Min    | n   | Series | Spread | Over 16 ms | Over 50 ms | Previews per move (median / max) |
| ---------------------- | ------ | ------ | ------ | --- | ------ | ------ | ---------- | ---------- | -------------------------------- |
| 8                      | 28.555 | 30.865 | 23.965 | 120 | 4      | 1.085  | 100.0%     | 0.0%       | 1 / 1                            |
| 32                     | 28.915 | 36.700 | 22.670 | 120 | 4      | 0.885  | 100.0%     | 0.8%       | 1 / 1                            |
| 46                     | 29.380 | 49.540 | 20.975 | 120 | 4      | 1.600  | 100.0%     | 4.2%       | 1 / 1                            |
| 64                     | 28.885 | 31.840 | 22.640 | 120 | 4      | 1.240  | 100.0%     | 0.0%       | 1 / 1                            |
| 128                    | 28.855 | 31.965 | 22.845 | 120 | 4      | 1.465  | 100.0%     | 1.7%       | 1 / 1                            |
| 255                    | 28.445 | 34.425 | 19.510 | 120 | 4      | 1.270  | 100.0%     | 1.7%       | 1 / 1                            |

### Application: firefox 159.0: append to the next painted frame

Milliseconds from the Enter key event; one sample per session and length.

| Group length after the append | Median | p95     | Min    | n   | Series | Spread | Over 16 ms | Over 50 ms | Budget          |
| ----------------------------- | ------ | ------- | ------ | --- | ------ | ------ | ---------- | ---------- | --------------- |
| 8                             | 67.900 | 85.380  | 61.520 | 32  | 4      | 8.460  | 100.0%     | 100.0%     |                 |
| 32                            | 73.600 | 99.440  | 65.220 | 32  | 4      | 8.880  | 100.0%     | 100.0%     |                 |
| 46                            | 91.900 | 123.000 | 75.020 | 32  | 4      | 18.020 | 100.0%     | 100.0%     |                 |
| 64                            | 81.660 | 103.740 | 66.860 | 32  | 4      | 18.240 | 100.0%     | 100.0%     |                 |
| 128                           | 89.160 | 100.120 | 71.220 | 32  | 4      | 9.720  | 100.0%     | 100.0%     |                 |
| 255                           | 95.740 | 117.480 | 81.780 | 32  | 4      | 7.280  | 100.0%     | 100.0%     | median ≤ 100 ms |

### Application: firefox 159.0: pointer move to the next painted preview

Milliseconds from the pointer event; no budget (owner judgement at G-D). Previews: `renderNoteEntryPreview` calls per move.

| Candidate group length | Median | p95    | Min    | n   | Series | Spread | Over 16 ms | Over 50 ms | Previews per move (median / max) |
| ---------------------- | ------ | ------ | ------ | --- | ------ | ------ | ---------- | ---------- | -------------------------------- |
| 8                      | 28.660 | 42.460 | 21.340 | 120 | 4      | 1.780  | 100.0%     | 0.0%       | 1 / 1                            |
| 32                     | 27.740 | 38.400 | 20.200 | 120 | 4      | 1.140  | 100.0%     | 0.0%       | 1 / 1                            |
| 46                     | 28.220 | 40.380 | 25.020 | 120 | 4      | 0.740  | 100.0%     | 0.0%       | 1 / 1                            |
| 64                     | 27.960 | 39.840 | 20.500 | 120 | 4      | 2.700  | 100.0%     | 0.0%       | 1 / 1                            |
| 128                    | 28.820 | 41.340 | 21.040 | 120 | 4      | 1.820  | 100.0%     | 0.0%       | 1 / 1                            |
| 255                    | 28.400 | 34.940 | 18.960 | 120 | 4      | 0.340  | 100.0%     | 0.8%       | 1 / 1                            |
