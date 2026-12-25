#!/usr/bin/env bash
# Runs the attribution with master's four pin suites (4bf6624 by default):
# every case is built with both recipes, differences must be Porrectus path
# pairs of one recipe call, and the superseded lines must reproduce master's
# pins. The temporary copies are removed afterwards.
set -euo pipefail
base=${1:-4bf6624}
root=$(cd "$(dirname "$0")/../../../.." && pwd)
cd "$root"
suites=(
  src/editor/layout/climacus-porrectus-geometry.test.ts
  src/editor/layout/supplemental-geometry-pins.test.ts
  src/editor/layout/engraving/unnamed-construction-pins.test.ts
  src/editor/persistence/persistence-baseline-pins.test.ts
)
copies=()
trap 'rm -f "${copies[@]}"' EXIT
for suite in "${suites[@]}"; do
  copy=${suite%.test.ts}.master-pins.ts
  git show "$base:$suite" > "$copy"
  copies+=("$copy")
done
ATTRIBUTION_RETURN=old npx vitest run \
  --config scripts/verification/porrectus-refinement/attribution/vitest.config.ts
