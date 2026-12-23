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
  "build": "development (Vite dev server, unbundled source; Node through its SSR transform)",
  "openGroups": "enabled by this script’s module substitution",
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

| Case            | Median | p95    | Min    | n   | Series | Spread | Budget |
| --------------- | ------ | ------ | ------ | --- | ------ | ------ | ------ |
| layout 0        | 14.441 | 26.416 | 9.533  | 120 | 4      | 7.616  |        |
| layout 8        | 12.323 | 25.370 | 9.473  | 120 | 4      | 3.409  |        |
| layout 32       | 12.220 | 23.301 | 9.381  | 120 | 4      | 1.111  |        |
| layout 46       | 12.110 | 22.783 | 9.530  | 120 | 4      | 1.695  |        |
| layout 64       | 12.449 | 23.515 | 10.379 | 120 | 4      | 1.413  |        |
| layout 128      | 12.820 | 22.397 | 10.577 | 120 | 4      | 1.733  |        |
| layout 255      | 14.074 | 23.278 | 11.334 | 120 | 4      | 1.432  |        |
| preview 8       | 2.239  | 3.834  | 1.762  | 120 | 4      | 0.634  |        |
| preview 32      | 2.472  | 5.396  | 1.812  | 120 | 4      | 0.519  |        |
| preview 46      | 2.304  | 5.792  | 1.839  | 120 | 4      | 0.232  |        |
| preview 64      | 2.441  | 4.242  | 1.920  | 120 | 4      | 0.509  |        |
| preview 128     | 2.771  | 5.405  | 2.123  | 120 | 4      | 0.725  |        |
| preview 255     | 3.211  | 6.345  | 2.525  | 120 | 4      | 0.768  |        |
| resolution 255  | 0.017  | 0.026  | 0.012  | 120 | 4      | 0.007  |        |
| resolution 500  | 0.034  | 0.058  | 0.023  | 120 | 4      | 0.019  |        |
| resolution 1000 | 0.069  | 0.100  | 0.047  | 120 | 4      | 0.029  |        |

Resolution, median per note: 0.000 ms at 255, 0.000 ms at 1,000; ratio of medians 1,000 / 255 = 4.06 (linear: 3.92).

### Library: chromium 159.0.8154.6

Milliseconds per call.

| Case            | Median | p95    | Min    | n   | Series | Spread | Budget |
| --------------- | ------ | ------ | ------ | --- | ------ | ------ | ------ |
| layout 0        | 14.740 | 17.845 | 10.815 | 120 | 4      | 1.625  |        |
| layout 8        | 13.200 | 17.315 | 9.260  | 120 | 4      | 2.415  |        |
| layout 32       | 13.075 | 17.545 | 9.200  | 120 | 4      | 1.800  |        |
| layout 46       | 13.455 | 20.425 | 8.890  | 120 | 4      | 2.805  |        |
| layout 64       | 13.830 | 19.640 | 9.110  | 120 | 4      | 2.145  |        |
| layout 128      | 15.095 | 23.710 | 10.455 | 120 | 4      | 0.395  |        |
| layout 255      | 15.935 | 23.590 | 11.730 | 120 | 4      | 2.825  |        |
| preview 8       | 2.735  | 3.965  | 1.585  | 120 | 4      | 1.060  |        |
| preview 32      | 2.805  | 4.835  | 1.635  | 120 | 4      | 0.780  |        |
| preview 46      | 2.655  | 4.735  | 1.905  | 120 | 4      | 0.765  |        |
| preview 64      | 2.905  | 4.535  | 1.775  | 120 | 4      | 0.760  |        |
| preview 128     | 3.220  | 5.930  | 2.080  | 120 | 4      | 0.895  |        |
| preview 255     | 3.470  | 5.360  | 2.270  | 120 | 4      | 0.795  |        |
| resolution 255  | 0.095  | 0.450  | 0.025  | 120 | 4      | 0.010  |        |
| resolution 500  | 0.095  | 0.665  | 0.035  | 120 | 4      | 0.065  |        |
| resolution 1000 | 0.140  | 0.460  | 0.050  | 120 | 4      | 0.070  |        |

Resolution, median per note: 0.000 ms at 255, 0.000 ms at 1,000; ratio of medians 1,000 / 255 = 1.47 (linear: 3.92).

### Library: firefox 159.0

Milliseconds per call.

| Case            | Median | p95    | Min    | n   | Series | Spread | Budget |
| --------------- | ------ | ------ | ------ | --- | ------ | ------ | ------ |
| layout 0        | 14.240 | 18.900 | 8.400  | 120 | 4      | 0.760  |        |
| layout 8        | 14.620 | 20.520 | 8.840  | 120 | 4      | 0.780  |        |
| layout 32       | 14.980 | 22.220 | 8.680  | 120 | 4      | 1.660  |        |
| layout 46       | 14.840 | 20.800 | 8.780  | 120 | 4      | 0.720  |        |
| layout 64       | 15.580 | 26.380 | 9.260  | 120 | 4      | 1.940  |        |
| layout 128      | 16.020 | 24.940 | 10.000 | 120 | 4      | 1.320  |        |
| layout 255      | 17.540 | 28.520 | 11.100 | 120 | 4      | 0.780  |        |
| preview 8       | 4.760  | 8.720  | 3.520  | 120 | 4      | 0.800  |        |
| preview 32      | 4.040  | 4.740  | 3.060  | 120 | 4      | 0.280  |        |
| preview 46      | 4.240  | 7.480  | 3.160  | 120 | 4      | 0.540  |        |
| preview 64      | 4.540  | 8.780  | 3.240  | 120 | 4      | 1.180  |        |
| preview 128     | 4.780  | 7.420  | 3.680  | 120 | 4      | 0.840  |        |
| preview 255     | 5.540  | 7.860  | 4.300  | 120 | 4      | 0.400  |        |
| resolution 255  | 0.080  | 0.340  | 0.020  | 120 | 4      | 0.100  |        |
| resolution 500  | 0.140  | 0.480  | 0.040  | 120 | 4      | 0.180  |        |
| resolution 1000 | 0.160  | 0.380  | 0.100  | 120 | 4      | 0.020  |        |

Resolution, median per note: 0.000 ms at 255, 0.000 ms at 1,000; ratio of medians 1,000 / 255 = 2.00 (linear: 3.92).
