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
  local name=$1 scan=$2 crop=$3
  shift 3
  convert "$scans/$scan" -crop "$crop" +repage \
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

compare immolatus-1 graduale-1908-p203.jpg 420x210+1310+2290 PN-8
compare immolatus-2 graduale-1908-p203.jpg 900x230+140+2540 PN-9 PN-10
compare immolatus-3 graduale-1908-p203.jpg 560x230+1010+2540 PN-11 PN-12
compare jubilus graduale-1908-p203.jpg 1500x230+640+2040 PN-3 PN-4
compare ascent-six graduale-1908-p523.jpg 560x290+1120+660 VA-1
compare ascent-then-one graduale-1908-p282.jpg 460x250+1360+620 VA-2
compare clivis-climacus graduale-1908-p154.jpg 760x270+1040+1440 VA-3 VA-4
compare porrectus-diamonds graduale-1908-p243.jpg 620x280+420+1790 VA-5
compare clivis-porrectus graduale-1908-p63.jpg 620x230+100+290 VA-6

# review <name> <scan> <print crop geometry> <print width> <specimen svg name>
# For the musical review appendix: the print above a specimen sheet that
# draws the rule under review beside what the first release draws instead.
review() {
  local name=$1 scan=$2 crop=$3 width=$4 specimen=$5
  convert "$scans/$scan" -crop "$crop" +repage \
    -colorspace Gray -resize "${width}x" "$work/print.png"
  convert -density 96 "$svg/$specimen.svg" "$work/specimen.png"
  convert "$work/print.png" "$work/specimen.png" -background white \
    -gravity west -append -strip -colors 64 "$out/review-$name.png"
  echo "wrote comparisons/review-$name.png"
}

review g11a graduale-1908-p243.jpg 300x280+420+1790 500 review-g11a
review g11b graduale-1908-p154.jpg 180x180+1440+1510 300 review-g11b
review g10 graduale-1908-p154.jpg 160x180+1610+1510 270 review-g10
review g12 graduale-1908-p282.jpg 460x250+1360+620 600 review-g12
review g13 graduale-1908-p63.jpg 300x230+100+290 450 review-g13
