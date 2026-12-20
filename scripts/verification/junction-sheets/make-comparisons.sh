#!/usr/bin/env bash
# Print above production geometry, for the CN-5B-2 visual review. Needs
# ImageMagick (`convert`), the scans from
# scripts/research/cn-5a/fetch-sources.sh, and a current run of
# junction.sheets.ts (it writes corpus/<id>.svg). The print crops are the
# research comparisons' (scripts/research/cn-5a/make-comparisons.sh).
# Usage: make-comparisons.sh <scan-directory>
set -euo pipefail
scans=${1:?Usage: make-comparisons.sh <scan-directory>}
root=$(cd "$(dirname "$0")/../../.." && pwd)
sheets=$root/docs/verification/compositional-neume-architecture/cn-5b-2-junction-sheets
out=$sheets/comparisons
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$out"

# compare <name> <scan> <print crop geometry> <example id>...
compare() {
  local name=$1 scan=$2 crop=$3
  shift 3
  convert "$scans/$scan" -crop "$crop" +repage \
    -colorspace Gray -resize 1100x "$work/print.png"
  local rows=()
  for id in "$@"; do
    convert -density 96 "$sheets/corpus/$id.svg" -trim +repage \
      -bordercolor white -border 10 "$work/$id.png"
    rows+=("$work/$id.png")
  done
  convert "${rows[@]}" -background white -gravity west -append \
    -resize '1100x>' "$work/production.png"
  convert "$work/print.png" "$work/production.png" -background white \
    -gravity west -append -strip -colors 64 "$out/$name.png"
  echo "wrote comparisons/$name.png"
}

compare immolatus-1 graduale-1908-p203.jpg 420x210+1310+2290 PN-8
compare immolatus-2 graduale-1908-p203.jpg 900x230+140+2540 PN-9 PN-10
compare immolatus-3 graduale-1908-p203.jpg 560x230+1010+2540 PN-11 PN-12
compare jubilus graduale-1908-p203.jpg 1500x230+640+2040 PN-3 PN-4
compare ascent-six graduale-1908-p523.jpg 560x290+1120+660 VA-1
compare ascent-then-one graduale-1908-p282.jpg 460x250+1360+620 VA-2
compare clivis-climacus graduale-1908-p154.jpg 760x270+1040+1440 VA-3 VA-4
compare porrectus-diamonds graduale-1908-p243.jpg 620x280+420+1790 VA-5
compare clivis-porrectus graduale-1908-p63.jpg 620x230+100+290 VA-6
