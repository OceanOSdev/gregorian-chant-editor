#!/usr/bin/env bash
# Build the print-versus-experiment comparison images under
# docs/research/cn-5a/comparisons/. Needs ImageMagick (`convert`) and the
# scans from fetch-sources.sh. Usage: make-comparisons.sh <scan-directory>
# Run the research tool first so results/svg/ is current.
set -euo pipefail
scans=${1:?Usage: make-comparisons.sh <scan-directory>}
root=$(cd "$(dirname "$0")/../../.." && pwd)
svg=$root/docs/research/cn-5a/results/svg
out=$root/docs/research/cn-5a/comparisons
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$out"

# compare <name> <print crop geometry> <example id>...
# The experiment is each example's `<id>-grammar.svg`: the grammar given the
# printed cuts and forms.
compare() {
  local name=$1 crop=$2
  shift 2
  convert "$scans/graduale-1908-p203.jpg" -crop "$crop" +repage \
    -colorspace Gray -resize 1100x "$work/print.png"
  local rows=()
  for id in "$@"; do
    convert -density 144 "$svg/$id-grammar.svg" -crop x300+0+90 +repage \
      "$work/$id.png"
    rows+=("$work/$id.png")
  done
  convert "${rows[@]}" -background white -gravity south +append \
    -resize '1100x>' "$work/experiment.png"
  convert "$work/print.png" "$work/experiment.png" -background white \
    -gravity west -append -strip -colors 64 "$out/$name.png"
  echo "wrote comparisons/$name.png"
}

compare immolatus-1 420x210+1310+2290 PN-8
compare immolatus-2 900x230+140+2540 PN-9 PN-10
compare immolatus-3 560x230+1010+2540 PN-11 PN-12
compare jubilus 1500x230+640+2040 PN-3 PN-4
