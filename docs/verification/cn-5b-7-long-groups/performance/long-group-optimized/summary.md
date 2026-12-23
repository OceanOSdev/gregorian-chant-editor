# Long-group timing

```json
{
  "ref": "674e29f",
  "sha": "674e29fbbea7453dbaf8a42a9dc8fda2c56af7c3",
  "node": "v24.12.0",
  "platform": "linux 6.17.9-76061709-generic",
  "cpu": "Intel(R) Core(TM) Ultra 7 255H",
  "cpus": 16,
  "playwright": "1.65.1",
  "build": "optimized (vite build, minified)",
  "openGroups": "enabled by this script’s module substitution",
  "resumed": {
    "from": "/tmp/claude-1000/s/369562789798/scratchpad/timing/long-group-optimized",
    "library": true,
    "application": ["chromium"],
    "note": "parts completed by an earlier run of the same revision that failed part-way, kept unchanged"
  },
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
| layout 0        | 12.415 | 23.486 | 8.301  | 120 | 4      | 7.252  |                          |
| layout 8        | 11.495 | 25.094 | 8.730  | 120 | 4      | 2.822  |                          |
| layout 32       | 11.433 | 22.376 | 8.906  | 120 | 4      | 1.203  |                          |
| layout 46       | 11.278 | 21.184 | 9.158  | 120 | 4      | 1.232  |                          |
| layout 64       | 11.443 | 21.742 | 9.602  | 120 | 4      | 1.053  |                          |
| layout 128      | 12.517 | 27.028 | 9.652  | 120 | 4      | 1.849  |                          |
| layout 255      | 15.417 | 25.582 | 10.841 | 120 | 4      | 3.692  |                          |
| preview 8       | 2.260  | 4.420  | 1.759  | 120 | 4      | 1.358  | median ≤ 16 ms           |
| preview 32      | 2.368  | 4.418  | 1.800  | 120 | 4      | 1.179  | median ≤ 16 ms           |
| preview 46      | 2.331  | 4.510  | 1.844  | 120 | 4      | 0.998  | median ≤ 16 ms           |
| preview 64      | 2.324  | 6.572  | 1.828  | 120 | 4      | 0.569  | median ≤ 16 ms           |
| preview 128     | 2.750  | 4.853  | 2.054  | 120 | 4      | 1.038  | no budget at this length |
| preview 255     | 2.979  | 5.849  | 2.347  | 120 | 4      | 0.615  | median ≤ 50 ms           |
| resolution 255  | 0.017  | 0.024  | 0.013  | 120 | 4      | 0.007  |                          |
| resolution 500  | 0.039  | 0.074  | 0.024  | 120 | 4      | 0.026  |                          |
| resolution 1000 | 0.073  | 0.097  | 0.051  | 120 | 4      | 0.019  |                          |

Resolution, median per note: 0.000 ms at 255, 0.000 ms at 1,000; ratio of medians 1,000 / 255 = 4.42 (linear: 3.92).

### Library: chromium 159.0.8154.6

Milliseconds per call.

| Case            | Median | p95    | Min    | n   | Series | Spread | Budget                   |
| --------------- | ------ | ------ | ------ | --- | ------ | ------ | ------------------------ |
| layout 0        | 13.670 | 19.205 | 9.845  | 120 | 4      | 2.705  |                          |
| layout 8        | 13.420 | 18.025 | 8.665  | 120 | 4      | 2.850  |                          |
| layout 32       | 13.555 | 19.690 | 9.485  | 120 | 4      | 2.655  |                          |
| layout 46       | 13.605 | 17.980 | 8.425  | 120 | 4      | 2.465  |                          |
| layout 64       | 14.625 | 21.280 | 8.980  | 120 | 4      | 2.760  |                          |
| layout 128      | 14.535 | 21.585 | 9.785  | 120 | 4      | 3.095  |                          |
| layout 255      | 15.210 | 23.315 | 10.160 | 120 | 4      | 2.865  |                          |
| preview 8       | 3.020  | 4.365  | 2.215  | 120 | 4      | 0.280  | median ≤ 16 ms           |
| preview 32      | 2.985  | 4.580  | 1.580  | 120 | 4      | 1.235  | median ≤ 16 ms           |
| preview 46      | 3.110  | 4.935  | 1.900  | 120 | 4      | 0.460  | median ≤ 16 ms           |
| preview 64      | 2.605  | 4.025  | 1.740  | 120 | 4      | 0.775  | median ≤ 16 ms           |
| preview 128     | 2.920  | 5.795  | 2.000  | 120 | 4      | 0.930  | no budget at this length |
| preview 255     | 3.230  | 4.965  | 2.420  | 120 | 4      | 0.730  | median ≤ 50 ms           |
| resolution 255  | 0.095  | 0.530  | 0.030  | 120 | 4      | 0.030  |                          |
| resolution 500  | 0.095  | 0.570  | 0.025  | 120 | 4      | 0.095  |                          |
| resolution 1000 | 0.130  | 0.395  | 0.060  | 120 | 4      | 0.075  |                          |

Resolution, median per note: 0.000 ms at 255, 0.000 ms at 1,000; ratio of medians 1,000 / 255 = 1.37 (linear: 3.92).

### Library: firefox 159.0

Milliseconds per call.

| Case            | Median | p95    | Min    | n   | Series | Spread | Budget                   |
| --------------- | ------ | ------ | ------ | --- | ------ | ------ | ------------------------ |
| layout 0        | 14.520 | 23.620 | 8.400  | 120 | 4      | 1.580  |                          |
| layout 8        | 15.100 | 26.860 | 9.000  | 120 | 4      | 0.940  |                          |
| layout 32       | 14.900 | 21.540 | 9.220  | 120 | 4      | 0.940  |                          |
| layout 46       | 16.220 | 28.000 | 9.360  | 120 | 4      | 1.120  |                          |
| layout 64       | 15.280 | 25.740 | 9.240  | 120 | 4      | 1.060  |                          |
| layout 128      | 16.120 | 27.140 | 9.820  | 120 | 4      | 1.020  |                          |
| layout 255      | 17.080 | 27.340 | 11.020 | 120 | 4      | 2.460  |                          |
| preview 8       | 4.120  | 7.700  | 2.980  | 120 | 4      | 1.120  | median ≤ 16 ms           |
| preview 32      | 4.320  | 7.860  | 3.180  | 120 | 4      | 1.180  | median ≤ 16 ms           |
| preview 46      | 4.440  | 7.060  | 3.340  | 120 | 4      | 1.160  | median ≤ 16 ms           |
| preview 64      | 4.720  | 8.600  | 3.380  | 120 | 4      | 1.360  | median ≤ 16 ms           |
| preview 128     | 5.740  | 9.940  | 4.120  | 120 | 4      | 1.260  | no budget at this length |
| preview 255     | 5.380  | 10.900 | 3.980  | 120 | 4      | 0.740  | median ≤ 50 ms           |
| resolution 255  | 0.080  | 0.220  | 0.020  | 120 | 4      | 0.020  |                          |
| resolution 500  | 0.160  | 0.620  | 0.040  | 120 | 4      | 0.400  |                          |
| resolution 1000 | 0.200  | 0.480  | 0.080  | 120 | 4      | 0.060  |                          |

Resolution, median per note: 0.000 ms at 255, 0.000 ms at 1,000; ratio of medians 1,000 / 255 = 2.50 (linear: 3.92).

### Application: chromium 159.0.8154.6: append to the next painted frame

Milliseconds from the Enter key event; one sample per session and length.

| Group length after the append | Median | p95    | Min    | n   | Series | Spread | Over 16 ms | Over 50 ms | Budget          |
| ----------------------------- | ------ | ------ | ------ | --- | ------ | ------ | ---------- | ---------- | --------------- |
| 8                             | 77.285 | 86.450 | 56.070 | 32  | 4      | 10.960 | 100.0%     | 100.0%     |                 |
| 32                            | 74.105 | 81.180 | 55.350 | 32  | 4      | 14.915 | 100.0%     | 100.0%     |                 |
| 46                            | 87.525 | 96.635 | 61.760 | 32  | 4      | 7.530  | 100.0%     | 100.0%     |                 |
| 64                            | 74.985 | 84.835 | 54.260 | 32  | 4      | 2.720  | 100.0%     | 100.0%     |                 |
| 128                           | 76.200 | 84.265 | 56.100 | 32  | 4      | 14.215 | 100.0%     | 100.0%     |                 |
| 255                           | 82.295 | 99.960 | 67.855 | 32  | 4      | 12.305 | 100.0%     | 100.0%     | median ≤ 100 ms |

### Application: chromium 159.0.8154.6: pointer move to the next painted preview

Milliseconds from the pointer event; no budget (owner judgement at G-D). Previews: `renderNoteEntryPreview` calls per move.

| Candidate group length | Median | p95    | Min    | n   | Series | Spread | Over 16 ms | Over 50 ms | Previews per move (median / max) |
| ---------------------- | ------ | ------ | ------ | --- | ------ | ------ | ---------- | ---------- | -------------------------------- |
| 8                      | 29.100 | 40.180 | 20.630 | 120 | 4      | 0.715  | 100.0%     | 1.7%       | 1 / 1                            |
| 32                     | 29.340 | 46.270 | 22.195 | 120 | 4      | 1.125  | 100.0%     | 1.7%       | 1 / 1                            |
| 46                     | 28.865 | 31.575 | 22.690 | 120 | 4      | 1.235  | 100.0%     | 0.8%       | 1 / 1                            |
| 64                     | 28.720 | 44.490 | 21.885 | 120 | 4      | 0.620  | 100.0%     | 0.8%       | 1 / 1                            |
| 128                    | 28.840 | 42.695 | 22.425 | 120 | 4      | 0.430  | 100.0%     | 2.5%       | 1 / 1                            |
| 255                    | 28.930 | 57.010 | 22.855 | 120 | 4      | 1.195  | 100.0%     | 8.3%       | 1 / 1                            |

### Application: firefox 159.0: append to the next painted frame

Milliseconds from the Enter key event; one sample per session and length.

| Group length after the append | Median  | p95     | Min    | n   | Series | Spread | Over 16 ms | Over 50 ms | Budget             |
| ----------------------------- | ------- | ------- | ------ | --- | ------ | ------ | ---------- | ---------- | ------------------ |
| 8                             | 100.340 | 122.640 | 66.440 | 32  | 4      | 13.580 | 100.0%     | 100.0%     |                    |
| 32                            | 98.060  | 118.880 | 70.880 | 32  | 4      | 14.260 | 100.0%     | 100.0%     |                    |
| 46                            | 112.300 | 141.060 | 78.060 | 32  | 4      | 28.180 | 100.0%     | 100.0%     |                    |
| 64                            | 109.740 | 147.680 | 69.920 | 32  | 4      | 17.420 | 100.0%     | 100.0%     |                    |
| 128                           | 105.780 | 130.420 | 74.500 | 32  | 4      | 30.200 | 100.0%     | 100.0%     |                    |
| 255                           | 126.220 | 160.200 | 84.760 | 32  | 4      | 18.720 | 100.0%     | 100.0%     | OVER 100 ms BUDGET |

### Application: firefox 159.0: pointer move to the next painted preview

Milliseconds from the pointer event; no budget (owner judgement at G-D). Previews: `renderNoteEntryPreview` calls per move.

| Candidate group length | Median | p95    | Min    | n   | Series | Spread | Over 16 ms | Over 50 ms | Previews per move (median / max) |
| ---------------------- | ------ | ------ | ------ | --- | ------ | ------ | ---------- | ---------- | -------------------------------- |
| 8                      | 28.060 | 37.040 | 16.560 | 120 | 4      | 2.180  | 100.0%     | 0.0%       | 1 / 1                            |
| 32                     | 28.020 | 49.580 | 20.280 | 120 | 4      | 0.960  | 100.0%     | 4.2%       | 1 / 1                            |
| 46                     | 28.100 | 49.660 | 17.620 | 120 | 4      | 0.980  | 100.0%     | 4.2%       | 1 / 1                            |
| 64                     | 28.320 | 51.180 | 18.800 | 120 | 4      | 1.600  | 100.0%     | 5.8%       | 1 / 1                            |
| 128                    | 28.080 | 53.240 | 20.660 | 120 | 4      | 2.860  | 100.0%     | 5.0%       | 1 / 1                            |
| 255                    | 28.340 | 36.980 | 19.040 | 120 | 4      | 1.580  | 100.0%     | 4.2%       | 1 / 1                            |
