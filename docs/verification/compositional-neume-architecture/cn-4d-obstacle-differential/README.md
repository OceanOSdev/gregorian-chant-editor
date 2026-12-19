# CN-4d obstacle differential

This is historical evidence for CN-4d (PR #190), not a maintained tool or a
routine gate. Production at the two revisions below never changes, so a
rerun reproduces the result. It is not run by `npm test`, Playwright or CI.
The routine coverage is the geometry baseline, the supplemental pins and
the placement tests (see the
[verification record](../README.md#cn-4d-vertical-episema-obstacles-from-construction-facts)).

## What it compares

Sign placement computes vertical-episema obstacles once per
`addNoteModifiers` call. CN-4d replaced the per-kind
`verticalObstacles(geometry, kind)` with
`verticalObstacles(construction, geometry)`. The harness records both, at:

- **old:** the CN-4c merge `3819925ff4fd35691b557455382f24af2033054d`
  (PR #189), the last revision with the per-kind function;
- **new:** the CN-4d commit `767392eb2fe3a0f5cfdf00757a3deb6bbd34270a`
  (PR #190, merged as `e49c7d0cfab79f9befd2f1a8733f83553aa76f0b`).

`run.sh` inserts one probe line into a disposable worktree's
`note-modifiers.ts`, right after `addNoteModifiers`'s signature and before
its early return. The probe passes the obstacle list to a global callback,
on the same input sign placement uses:
`{ ...geometry, bounds: getInkBounds(geometry.ink) }`. Only the call differs
between the two sides (see `run.sh`).

`dump-obstacles.ts` enumerates the cases. It reads the geometry baseline's
`enumeration.ts` from the pinned revision's own worktree, never from the
current checkout; only the dump and the runner come from this folder. It
writes one line per case:

- the key;
- `ok` or `throw`;
- the number of probe calls;
- the JSON of the recorded lists.

It covers two sets of cases:

- **The geometry baseline's enumeration** (295,090 cases, the
  [baseline tool](../../../../scripts/verification/README.md)'s own keys):
  every kind and length, liquescence, each authored form on each note, and
  the mora, horizontal and vertical episema masks. The masks reach the
  left-translation rebuild.
- **118,041 supplementary cases**, with keys starting `S|`:
  - each kind, length and liquescence, unmarked and with each valid
    authored form;
  - adjacent intervals −6 to +6;
  - first positions −6, −2, 0, 1, 3, 6 and 10;
  - origins (50, 140), (0, 0) and (13.37, 211.5).

`compare.py` reports the full SHA-256 of each dump and its counts, compares
the records key by key, and exits 0 only when the dumps are byte-identical.

## Rerunning

After `npm ci`, from the repository root, with both revisions fetched:

```sh
dir=docs/verification/compositional-neume-architecture/cn-4d-obstacle-differential
"$dir/run.sh" old 3819925ff4fd35691b557455382f24af2033054d /tmp/obstacles-old.tsv
"$dir/run.sh" new 767392eb2fe3a0f5cfdf00757a3deb6bbd34270a /tmp/obstacles-new.tsv
python3 "$dir/compare.py" /tmp/obstacles-old.tsv /tmp/obstacles-new.tsv
```

Each dump takes about 20 s locally. `run.sh` uses `set -euo pipefail` and
exits non-zero if any of these fails:

- creating the worktree;
- inserting the probe (its anchor must be unique);
- Vitest itself (its exit status is checked directly, never through a
  pipeline);
- exactly one test file and one test passing;
- writing at least 413,131 records.

A usage error exits 2. The worktree is removed on exit. `compare.py` exits
1 on any difference.

`dump-obstacles.ts` is adapted from `scripts/verification/geometry-baseline/dump.ts`
as it stood at the CN-4c merge. Its module glob excludes `./editor/domain/*.test.ts`,
because the baseline dump's `'!./**/*.test.ts'` exclusion does not take effect:
the baseline dump also imports and runs the domain test files (317 tests at
these revisions). Those tests do not affect its hashes (issue #192).

## Result

Rerun in CN-4e with these files, against both `767392e` and the merge
`e49c7d0`. After the review of PR #191 it was rerun again, with the
enumeration read from each pinned revision: the digest, counts and bytes
were unchanged. The baseline tool's files are identical at `3819925`,
`767392e` and the closeout.

|                                      | Old (`3819925`)                                                    | New (`767392e`, and `e49c7d0`) |
| ------------------------------------ | ------------------------------------------------------------------ | ------------------------------ |
| Comparison records (one per case)    | 413,131                                                            | 413,131                        |
| Baseline enumeration / supplementary | 295,090 / 118,041                                                  | 295,090 / 118,041              |
| Outcomes                             | all `ok`                                                           | all `ok`                       |
| Records with one / two probe calls   | 393,122 / 20,009                                                   | 393,122 / 20,009               |
| Obstacle lists (one per call)        | 433,140                                                            | 433,140                        |
| SHA-256 of the dump                  | `dd36f4f2012eff63fa8f26984610d3c88a8cff81516deed0b202fc381fd9d296` | the same                       |

There are the same keys in the same order, 0 differing records, and the
dumps are byte-identical.

A record has two probe calls when `buildNeumeGeometry`'s left-translation
check builds the group a second time. Where that happens:

- **108 baseline records** (Scandicus 72, Scandicus flexus 36): all have a
  vertical episema, which the left-of-ink fallback places.
- **19,901 supplementary records:** all at the fractional origin
  (13.37, 211.5) and unmarked. They are presumably a floating-point
  shortfall of the ledger-overhang shift. This was not investigated
  further; it is the same on both sides.

The old dump is byte-identical to the one taken during CN-4d with the
first, scratch version of this harness. That version also ran the 317
domain tests, and its probe output was the same.

### Negative control

One control was run during CN-4d. In `verticalObstacles` (new side), the
two statements in the part loop were swapped, so each part's shafts were
emitted before its junction's:

```ts
partShafts(part, notes, geometry, shaft);
if (part.junction)
  junctionShafts(part.junction, geometry.notes[start - 1], notes, shaft);
```

Against the old dump, `compare.py` exits 1. 36,513 records differ:
Torculus resupinus 17,766, Scandicus flexus 17,766 and the (1,1)
Scandicus 981. Those are exactly the three families whose junctions own
shafts. The control dump's SHA-256 is
`8c02734312a7a032a38a8326413bdb1d521677402323a9e2b7a0d16176c8840e`.
