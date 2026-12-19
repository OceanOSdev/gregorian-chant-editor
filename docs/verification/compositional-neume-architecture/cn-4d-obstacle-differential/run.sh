#!/usr/bin/env bash
# CN-4d obstacle differential: dump every vertical-obstacle list at one
# revision (README.md in this folder).
#
#   run.sh <old|new> <commit> <output.tsv>
#
# old: the per-kind verticalObstacles(geometry, kind) of the CN-4c merge.
# new: the construction-derived verticalObstacles(construction, geometry).
# The commit is checked out in a disposable worktree that shares this
# checkout's node_modules; the working tree is never modified. The geometry
# baseline enumeration is read from that revision. Only the dump and this
# runner come from the current checkout. Any failure
# (worktree, probe insertion, Vitest, an empty or short dump) exits non-zero.
set -euo pipefail

usage='Usage: run.sh <old|new> <commit> <output.tsv>'
[[ $# -eq 3 ]] || { echo "$usage" >&2; exit 2; }
side=$1 ref=$2 out=$3
case $side in
  old) call='verticalObstacles({ ...geometry, bounds: getInkBounds(geometry.ink) }, geometryKind)' ;;
  new) call='verticalObstacles(construction, { ...geometry, bounds: getInkBounds(geometry.ink) })' ;;
  *) echo "$usage" >&2; exit 2 ;;
esac

here=$(cd "$(dirname "$0")" && pwd)
repo=$(git -C "$here" rev-parse --show-toplevel)
sha=$(git -C "$repo" rev-parse --verify --quiet "$ref^{commit}") ||
  { echo "Not a commit: $ref" >&2; exit 2; }
[[ -x $repo/node_modules/.bin/vitest ]] ||
  { echo 'node_modules is missing: run npm ci first.' >&2; exit 2; }
case $out in /*) ;; *) out=$PWD/$out ;; esac

scratch=$(mktemp -d)
tree=$scratch/tree
cleanup() {
  git -C "$repo" worktree remove --force "$tree" 2>/dev/null || true
  rm -rf "$scratch"
}
trap cleanup EXIT

git -C "$repo" worktree add --detach --quiet "$tree" "$sha"
ln -s "$repo/node_modules" "$tree/node_modules"
cp "$here/dump-obstacles.ts" "$tree/src/__obstacles__.test.ts"
# The enumeration comes from the pinned revision itself, not this checkout.
enumeration=$tree/scripts/verification/geometry-baseline/enumeration.ts
[[ -f $enumeration ]] ||
  { echo "No geometry-baseline enumeration at $sha" >&2; exit 1; }
cp "$enumeration" "$tree/src/__geometry-baseline-enumeration__.ts"

# The probe: one line right after addNoteModifiers's signature, before its
# early return, on the same input sign placement passes to verticalObstacles.
python3 - "$tree/src/editor/layout/note-modifiers.ts" "$call" <<'PY'
import sys
path, call = sys.argv[1], sys.argv[2]
source = open(path).read()
anchor = "): NeumeGeometry {\n"
if source.count(anchor) != 1:
    sys.exit("addNoteModifiers's signature is not unique")
probe = ("  (globalThis as { __obstacleProbe?: (o: unknown) => void })"
         ".__obstacleProbe?.(" + call + ");\n")
open(path, "w").write(source.replace(anchor, anchor + probe))
PY

rm -f "$out"
log=$scratch/vitest.log
if ! (cd "$tree" && GEOMETRY_BASELINE_OUT=$out \
  "$repo/node_modules/.bin/vitest" run src/__obstacles__.test.ts >"$log" 2>&1); then
  tail -40 "$log" >&2
  echo "Vitest failed at $side $sha" >&2
  exit 1
fi
if ! grep -Eq 'Test Files +1 passed \(1\)' "$log" ||
  ! grep -Eq 'Tests +1 passed \(1\)' "$log"; then
  tail -20 "$log" >&2
  echo 'Expected exactly one test file and one test to pass' >&2
  exit 1
fi
records=$(awk 'END { print NR }' "$out")
if [[ $records -lt 413131 ]]; then
  echo "Only $records records written to $out" >&2
  exit 1
fi
echo "$side $sha: $records records -> $out"
