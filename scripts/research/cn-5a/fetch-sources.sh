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
# Added for the corpus extension (examples VA-1 to VA-6).
fetch graduale-1908-p63.jpg \
  c5445411729abad5f1e3d8e999175301680e639539bc6301399bd2899f22721d \
  'https://archive.org/download/gradualesacrosan0000cath/page/n88_w2400.jpg'
fetch graduale-1908-p154.jpg \
  97a98145224d503e9acd2f5a2637f5a6af8dc73a3c3322a807102cd4f3667daf \
  'https://archive.org/download/gradualesacrosan0000cath/page/n179_w2400.jpg'
fetch graduale-1908-p243.jpg \
  2f153b8208c1ed7ad556ec2606037a366ec74b848533097b50b02a458f30ca0e \
  'https://archive.org/download/gradualesacrosan0000cath/page/n268_w2400.jpg'
fetch graduale-1908-p282.jpg \
  346df1ed90a3dc62ed8ee1400360e2df5594e5587a5e06f1d5355063d0d54e8c \
  'https://archive.org/download/gradualesacrosan0000cath/page/n307_w2400.jpg'
fetch graduale-1908-p523.jpg \
  ed1121159c2f35d9931299d90921fcf5b7668d11120a093bd52841c01cc70082 \
  'https://archive.org/download/gradualesacrosan0000cath/page/n548_w2400.jpg'
# Dominican Graduale (1950) page scans as served by GregoBase (OP-1, OP-2).
fetch graduale-op-1950-p58.png \
  0b3b2189ffd87e6252934bd319521e566f5ab86405d3d2d1844c09f8bb35393b \
  'https://gregobase.net/sources/14/71.png'
fetch graduale-op-1950-p70.png \
  63c623d2ae9ed3b2d46b9b6abfb8377c6ee067dc26619e12315244adcd8cae58 \
  'https://gregobase.net/sources/14/83.png'
