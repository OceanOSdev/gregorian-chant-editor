#!/usr/bin/env bash
# Download the page scans the CN-6A readings were made from and check them
# against the recorded SHA-256 digests. Usage: fetch-sources.sh <directory>
set -euo pipefail
directory=${1:?Usage: fetch-sources.sh <directory>}
mkdir -p "$directory"
graduale='https://archive.org/download/gradualesacrosan0000cath/page'
liber='https://archive.org/download/TheLiberUsualis1961/page'
fetch() {
  local name=$1 digest=$2 url=$3
  curl --silent --show-error --fail --location --user-agent 'research-client' \
    --output "$directory/$name" "$url"
  echo "$digest  $directory/$name" | sha256sum --check --quiet
  echo "ok $name"
}
# Graduale Romanum (Typis Vaticanis, 1908): leaf = page + 25.
fetch graduale-1908-p12.jpg \
  b1b6d488ecf0966021bcd18bcbcc501e334e411b0e0a323c745f122a03f3b6fc \
  "$graduale/n37_w2400.jpg"
fetch graduale-1908-p21.jpg \
  bd635faff1686bc689aba524f1e260df82d96809ef49953539d33ec1bc67b44f \
  "$graduale/n46_w2400.jpg"
fetch graduale-1908-p49.jpg \
  5c3c974594ae4bd7c44fca18fd4f3a8c82a06067e3c10b535c250a47f47cae55 \
  "$graduale/n74_w2400.jpg"
fetch graduale-1908-p121.jpg \
  f331178ce2206250ee166537800636af6192097042e06d994276207d67cbed40 \
  "$graduale/n146_w2400.jpg"
fetch graduale-1908-p144.jpg \
  c00c30848c4553bef3f74241a2f0a009ae10e72f77e622038bc5d1a9d8f510e8 \
  "$graduale/n169_w2400.jpg"
fetch graduale-1908-p154.jpg \
  97a98145224d503e9acd2f5a2637f5a6af8dc73a3c3322a807102cd4f3667daf \
  "$graduale/n179_w2400.jpg"
fetch graduale-1908-p241.jpg \
  6de391775b0c3b124e87f66fb710ed6a80e16b8e7f6ac89286b8da5e50e4fff5 \
  "$graduale/n266_w2400.jpg"
# Liber Usualis (Desclée, 1961).
fetch liber-usualis-1961-p758.jpg \
  bdf37bd435075df191e6d3fa8b8cc17be8f74dd7df52390e454b2101004736b3 \
  "$liber/n903_w2400.jpg"
