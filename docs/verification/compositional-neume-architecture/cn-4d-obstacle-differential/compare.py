"""Compare two CN-4d obstacle dumps (README.md in this folder).

    python3 compare.py <old.tsv> <new.tsv>

Exit 0 only when both dumps are byte-identical. Reports comparison records
(one per case) separately from obstacle lists (one per addNoteModifiers call;
a rebuild records two), and the full SHA-256 of each dump.
"""

import hashlib
import json
import sys
from collections import Counter


def load(path):
    data = open(path, "rb").read()
    records = [line.split("\t") for line in data.decode().split("\n") if line]
    return data, records


def summary(records):
    outcomes = Counter(record[1] for record in records)
    calls = Counter(int(record[2]) for record in records)
    lists = sum(len(json.loads(record[3])) for record in records if record[1] == "ok")
    baseline = sum(1 for record in records if not record[0].startswith("S|"))
    return outcomes, calls, lists, baseline


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    sides = [load(path) for path in sys.argv[1:]]
    for label, path, (data, records) in zip(("old", "new"), sys.argv[1:], sides):
        outcomes, calls, lists, baseline = summary(records)
        print(f"{label}: {path}")
        print(f"  sha256 {hashlib.sha256(data).hexdigest()}")
        print(
            f"  comparison records {len(records)} "
            f"(baseline enumeration {baseline}, supplementary {len(records) - baseline})"
        )
        print(f"  outcomes {dict(outcomes)}; records by probe calls {dict(sorted(calls.items()))}")
        print(f"  obstacle lists {lists}")
    (old_data, old), (new_data, new) = sides
    old_keys = [record[0] for record in old]
    new_keys = [record[0] for record in new]
    by_key = dict((record[0], record) for record in new)
    differing = [record[0] for record in old if by_key.get(record[0]) != record]
    print(f"same keys in the same order: {old_keys == new_keys}")
    print(f"differing records: {len(differing)}")
    for key in differing[:5]:
        print(f"  {key}")
    identical = old_data == new_data
    print("Result: " + ("IDENTICAL" if identical else "DIFFERENT"))
    sys.exit(0 if identical else 1)


main()
