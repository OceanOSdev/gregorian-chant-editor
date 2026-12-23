# Split and merge availability: dry-run cost

Measured, not budgeted (structural editing controls plan, section 5.1).
Optimized build of the working tree, open groups enabled; Dies Irae with
one long group after group 228.

Environment: {"node":"v24.12.0","platform":"linux x64","protocol":{"rounds":4,"warmups":5,"repetitions":30},"browsers":{"chromium":{"version":"159.0.8154.6","crossOriginIsolated":true},"firefox":{"version":"159.0","crossOriginIsolated":true}}}

### Node

Milliseconds per call (split and merge dry runs for the middle note).

| Notes | Median | p95   | Min   | n   | Series | Spread |
| ----- | ------ | ----- | ----- | --- | ------ | ------ |
| 46    | 2.749  | 5.646 | 2.283 | 120 | 4      | 0.901  |
| 128   | 2.631  | 3.297 | 2.375 | 120 | 4      | 0.510  |
| 255   | 1.792  | 2.499 | 1.593 | 120 | 4      | 0.363  |

### chromium 159.0.8154.6

Milliseconds per call (split and merge dry runs for the middle note).

| Notes | Median | p95   | Min   | n   | Series | Spread |
| ----- | ------ | ----- | ----- | --- | ------ | ------ |
| 46    | 2.485  | 4.185 | 1.875 | 120 | 4      | 0.930  |
| 128   | 2.795  | 4.085 | 1.895 | 120 | 4      | 0.910  |
| 255   | 2.070  | 3.335 | 1.285 | 120 | 4      | 0.720  |

### firefox 159.0

Milliseconds per call (split and merge dry runs for the middle note).

| Notes | Median | p95   | Min   | n   | Series | Spread |
| ----- | ------ | ----- | ----- | --- | ------ | ------ |
| 46    | 4.500  | 7.080 | 3.640 | 120 | 4      | 0.400  |
| 128   | 4.640  | 6.480 | 3.760 | 120 | 4      | 0.740  |
| 255   | 3.080  | 4.880 | 2.480 | 120 | 4      | 1.140  |
