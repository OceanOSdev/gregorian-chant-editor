#!/usr/bin/env bash
# Download the page scans the CN-5A corpus was read from, and check them
# against the recorded SHA-256 digests. Usage: fetch-sources.sh <directory>
set -euo pipefail
directory=${1:?Usage: fetch-sources.sh <directory>}
mkdir -p "$directory"
fetch() {
  local name=$1 digest=$2 url=$3
  curl --silent --show-error --location --user-agent 'research-client' \
    --output "$directory/$name" "$url"
  echo "$digest  $directory/$name" | sha256sum --check --quiet
  echo "ok $name"
}
# Graduale Romanum (Typis Vaticanis, 1908), p. 203.
fetch graduale-1908-p203.jpg \
  6377e7cfb9e495b6a22089c3bfc667e3b873d66384ccddd030aeb1ffcd5b8bd1 \
  'https://archive.org/download/gradualesacrosan0000cath/page/n228_w2400.jpg'
# Liber Usualis (Desclée, 1961), p. 779.
fetch liber-usualis-1961-p779.jpg \
  f58ff33f37af57f24241ff5a339f5db832069bce5b86d3f79a31940a6a2ceda5 \
  'https://archive.org/download/TheLiberUsualis1961/page/n964_w2400.jpg'
