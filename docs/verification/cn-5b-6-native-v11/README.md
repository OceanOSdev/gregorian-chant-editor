# CN-5B-6: native v11 and the clipboard

Milestone CN-5B-6 of the
[CN-5B plan](../../plans/cn-5b-open-ended-note-groups.md#cn-5b-6-native-v11-and-clipboard),
under [ADR 0031](../../adrs/0031-open-ended-note-groups-as-neumatic-elements.md)
(decision 13), [ADR 0016](../../adrs/0016-persist-versioned-semantic-chant-documents.md),
ADRs 0021 and 0029, the [CN-5A design](../../research/cn-5a/design.md)
(section 6) and owner decisions O4 and O5. Behind the activation switch,
which stays false in production. This record is the evidence for owner
gate G-C: the final v11 shape, before anything writes it in production.

**Revisions.** Base: `master` at `67edc4ed7757270fdb1b886bb65916a8c7e6156a`
(PR #202 merged). The PR reports its head.

## 1. The v11 schema (gate G-C)

The envelope is as in every earlier version:

```text
{ "format": "gregorian-chant-editor", "version": 11, "document": Document }
```

`Document` has exactly the eight required fields of v10, with the same
meaning and validation: `accidentals`, `title`, `lyricLanguage`, `clef`,
`neumes`, `syllables`, `divisions` and `clefChanges`. Only the `neumes`
entries change:

```text
Group = {
  "id": nonblank string,
  "notes": [Note, ...]                 // one or more; at most 255
  "liquescence"?: "diminutive" | "augmentative-descending"
}
Note = {                               // exactly as in v4 to v10
  "id": nonblank string,
  "staffPosition": safe integer,
  "form"?: "virga" | "inclinatum" | "quilisma",
  "mora"?: 1,
  "episema"?: true,
  "verticalEpisema"?: true
}
```

- **Stored:** the group's identity, its ordered notes and its authored
  liquescence. Nothing else.
- **Not stored:** a kind, or anything derived: no construction, part,
  profile, rule name, fallback indicator, engraving break, cut or geometry.
- **Validity** is `validateGroup` with the technical limit, the one
  domain check. Over 255 notes the enabled reader gives its own message
  (`A note group may hold at most 255 notes.`); the disabled reader gives
  the existing contour message, as for any group without a figure. A liquescence is accepted only where the group's figure
  allows it (a Podatus or Clivis, as in ADR 0027), so never on an unnamed
  group in this release.
- **Key order** written: `id`, `notes`, `liquescence`. Notes keep the v10
  order: `id`, `form`, `staffPosition`, `mora`, `episema`,
  `verticalEpisema`. Two-space JSON, as before.

### Representative example

A liquescent Podatus, a seven-note unnamed group with both episemata and a
final mora, an unnamed group whose B owns a flat placed above the preceding
note, a Punctum, lyrics, a division and a clef change. Shown compacted, with
the lyrics and the clef change abbreviated; the exact bytes, two-space
indented with one field per line, are pinned in `native-v11.test.ts`:

```json
{
  "format": "gregorian-chant-editor",
  "version": 11,
  "document": {
    "accidentals": [
      {
        "id": "a0",
        "kind": "flat",
        "ownerNoteId": "b2",
        "placement": { "kind": "above-note", "noteId": "u6" }
      }
    ],
    "title": "v11 specimen",
    "lyricLanguage": "la",
    "clef": { "type": "c", "staffLine": 3 },
    "neumes": [
      {
        "id": "p",
        "notes": [
          { "id": "p0", "staffPosition": 0 },
          { "id": "p1", "staffPosition": 1 }
        ],
        "liquescence": "diminutive"
      },
      {
        "id": "u",
        "notes": [
          { "id": "u0", "staffPosition": 2 },
          { "id": "u1", "staffPosition": 2, "verticalEpisema": true },
          { "id": "u2", "staffPosition": 3 },
          { "id": "u3", "staffPosition": 5, "episema": true },
          { "id": "u4", "staffPosition": 4 },
          { "id": "u5", "staffPosition": 4 },
          { "id": "u6", "staffPosition": 6, "mora": 1 }
        ]
      },
      {
        "id": "b",
        "notes": [
          { "id": "b0", "staffPosition": 1 },
          { "id": "b1", "staffPosition": 1 },
          { "id": "b2", "staffPosition": 3 }
        ]
      },
      { "id": "c", "notes": [{ "id": "c0", "staffPosition": 1 }] }
    ],
    "syllables": [ … three syllables anchored to p, u and b … ],
    "divisions": [{ "id": "d0", "kind": "minor", "beforeNeumeId": "c" }],
    "clefChanges": [ … one C-clef change before c … ]
  }
}
```

The same Podatus in v10, for comparison, is
`{ "id": "p", "kind": "podatus", "notes": [ … ], "liquescence": "diminutive" }`:
v11 differs only by not storing the kind.

### A named-figure document in v11

With the switch on, the writer writes v11 for every document, including
documents of named figures only (owner decision O4; design section 6.3).
Each bundled example's v11 bytes are pinned by SHA-256. Read back in either
state, each loads to the same document as its v10 form.

## 2. Reader and writer

| Behaviour             | Disabled (production)                                                            | Enabled (test builds)    |
| --------------------- | -------------------------------------------------------------------------------- | ------------------------ |
| v1 to v10 read        | Unchanged                                                                        | Identical to disabled    |
| v11 read              | Named figures only, exactly v10-representable, and within 1 MiB as canonical v10 | Every valid group        |
| v11 unnamed or long   | Rejected, like any invalid document                                              | Accepted up to 255 notes |
| Version written       | v10, byte for byte as at the base                                                | v11, for every document  |
| Writer choice depends | On `openGroupsActive` only, through `currentSchemaVersion`                       | The same                 |

The writer's version selection is the one other production consumer of the
switch, as owner decision O4 allows. `open-groups.test.ts` names it and
pins its one expression. No other production file names the switch, and
the deployment safeguards are unchanged.

## 3. The three owner-authorized assertion changes

A v11 reader in production makes version 11 readable. The owner authorized
exactly three existing assertion changes, as a narrow exception to pin
preservation (2026-12-20), in their own commit (`test: owner-authorized v11
version-diagnostic exceptions`):

| Assertion                                         | Before                                                                          | After                                                                             | Why                                                                                                |
| ------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `persistence-baseline-pins.test.ts`, version 11   | `Error: Unsupported schema version. This editor reads versions 1, …, 9 and 10.` | `Error: Expected fields: id, notes.`                                              | The v10-shaped document relabelled v11 is still rejected, by strict v11 validation (a stored kind) |
| `persistence-baseline-pins.test.ts`, version "10" | `… reads versions 1, 2, 3, 4, 5, 6, 7, 8, 9 and 10.`                            | `… reads versions 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 and 11.`                          | The diagnostic must name what the editor reads                                                     |
| `liquescence.test.ts`, version-11 envelope        | `toThrow('This editor reads versions 1, 2, 3, 4, 5, 6, 7, 8, 9 and 10.')`       | `toThrow('Expected fields: id, notes.')`, plus version 12 with the new diagnostic | As the first row                                                                                   |

Added in the same commit: a reader pin for `envelope: version 12` (the new
unsupported version). The two browser specs whose purpose is an unsupported
future version (`local-persistence.spec.ts`, `note-shapes.spec.ts`) now use
version 12. Each keeps a separate `v11 with stored kinds` rejection. No
other pin, fixture outcome, legacy acceptance or rejection or v10 byte
changes.

Separately, two temporary enabled-state expectations were replaced, as the
review instructed: `disabled-ingress.test.ts` no longer expects the enabled
writer to refuse an unnamed group, and the enabled fixture spec now expects
a v11 save instead of "Not saved". Neither was a persistence pin.

## 4. Verification gate

| Gate item                               | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Disabled v10 bytes equal to the base    | Cross-revision dump at `67edc4e` and the head: every committed `.chant.json` (26) and the 2,523-figure wire inventory, encoded with the switch off: 2,549 rows, IDENTICAL. The persistence pins pass with only the three changes of section 3                                                                                                                                                                                                                                                                                  |
| Existing persistence pins               | Unchanged apart from section 3                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Legacy acceptance, both states          | Every committed file reads to the same document, or the same error, in both states                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Legacy rejection, both states           | Every contour of one to six notes over three pitches, under every kind whose tuple has that length, in v1 to v10: 2,919 records per version, identical outcomes in both states, none accepted unless its kind is the figure of its notes                                                                                                                                                                                                                                                                                       |
| v11 round trip and pins                 | Exact bytes of the representative document; SHA-256 of every bundled example's v11 bytes; IDs, order, pitches, marks, anchors and accidental ownership preserved                                                                                                                                                                                                                                                                                                                                                               |
| Strict v11 rejection inventory          | 26 rows, each with its exact message in both states: stored kind (named or unnamed), eight kinds of derived data, missing or empty or non-list notes, unknown note field, unsafe position, blank ID, null or unknown or disallowed liquescence, form and interior mora on an unnamed group, duplicate IDs, missing accidentals, a dangling owner, the version as text; plus the writer's own-key check                                                                                                                         |
| Writer selection                        | Named-only and unnamed documents: v10 or refusal with the switch off, v11 with it on                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Disabled v11 read                       | Every committed file written as v11 reads with the switch off to the same document as its v10 form, and saves to the same v10 bytes. Unnamed, six-note and over-limit v11 groups are refused                                                                                                                                                                                                                                                                                                                                   |
| Command inventories, enabled            | Every distinct enabled result of the CN-5B-4 command differential round-trips as v11: 136,426 groups (81,677 unnamed) and 59,719 documents with accidentals, in 12 chunks                                                                                                                                                                                                                                                                                                                                                      |
| Long groups                             | One valid marked group at every length 1 to 255, none skipped: a Punctum, Podatus and Climacus at 1 to 3 notes, unnamed from 4; each asserted valid, with its expected kind; 256 refused with its own message (enabled)                                                                                                                                                                                                                                                                                                        |
| 1 MiB                                   | A v11 file of whole 255-note groups padded to exactly 1,048,576 UTF-8 bytes loads and is written back byte for byte; at 1,048,577 it is refused by the existing check, and the writer refuses it                                                                                                                                                                                                                                                                                                                               |
| v10 size boundary, disabled             | Punctums whose canonical v10 text is exactly 1,048,576 bytes: their v11 file loads and saves that exact v10 text. One byte more as v10: the v11 file (over 100 KB under the limit) is refused with the switch off, and read and written back as v11 with it on. Ending the title with a two-byte letter, 1,048,576 code units but 1,048,577 bytes is refused. Cached, it is kept for recovery byte for byte; in the production preview its import is refused, leaving the score and the cache unchanged, and its cache is kept |
| Persistence surfaces, unit              | `BrowserDocument` in both states: enabled autosave writes v11 and hydration restores it; cross-tab writes block without overwriting; disabled v11 named-only cache loads and saves v10; disabled v11 unnamed cache is kept for recovery                                                                                                                                                                                                                                                                                        |
| Persistence surfaces, browser, enabled  | `open-groups/persistence.spec.ts` in the enabled dev server and optimized build: recovery, autosave across reload, export and import, cross-tab, clipboard copy and paste                                                                                                                                                                                                                                                                                                                                                      |
| Production preview                      | `native-v11-reader.spec.ts`: a v11 file of named figures imports and is saved as v10; one with an unnamed group is refused and the cache kept; a cached v11 file likewise. `local-persistence` and clipboard specs pass                                                                                                                                                                                                                                                                                                        |
| Clipboard                               | A snapshot shaped as the base build makes pastes in both states; copy and paste of unnamed groups keeps marks, the flat with its owner and anchor, and effective pitches; an oversized paste keeps the distinct `technical-limit` rejection                                                                                                                                                                                                                                                                                    |
| Disabled ingress                        | `disabled-ingress.test.ts` adds v11 attempts (unnamed, six notes, over the limit) to file import, hydration, recovery and cross-tab                                                                                                                                                                                                                                                                                                                                                                                            |
| Geometry, layout, deletion vs `67edc4e` | 295,090 cases IDENTICAL; 58 layout cases IDENTICAL; 143,909 deletion outcomes identical                                                                                                                                                                                                                                                                                                                                                                                                                                        |

The final-head counts of the standard checks, the full Playwright run and
hosted CI are in the PR.

## 5. Observations

- **No clipboard change.** The clipboard is a transient, in-memory snapshot
  of kind-less group templates, validated by `validateGroup` and
  `mapGroupNotes`. It is never serialized, so "passages copied by earlier
  builds" means snapshots of the same structure. That structure is
  unchanged, and a literal base-shaped snapshot is pinned as pasting.
- **Error precedence in a v11 group:** notes first (each note's own checks),
  then the empty list, then the group ID, then the liquescence value, then
  validity.
- **The disabled state.** A v11 file is accepted only when every group has a
  figure, so it is exactly representable in v10 (owner decision O5). This
  follows from `validateGroup`, and the tests show it directly: each such
  file saves to the same v10 bytes as its v10 form.
- **The v10 size boundary (review finding 1).** The v10 writer adds each
  group's kind, so a named-only v11 file can fit 1 MiB while its v10 form
  does not. Reproduced at the first review head: a canonical v11 file of
  6,956 Punctums (1,048,443 bytes) was accepted with the switch off, and
  saving it then failed with `Document exceeds the 1 MiB limit.`. The
  disabled v11 reader now builds the canonical v10 text with the writer's
  own wire stage (not decoded again, so nothing recurses) and refuses the
  file when it is over 1,048,576 UTF-8 bytes. The check is confined to v11
  with the switch off; the limit, the v10 bytes, the legacy readers and the
  writer selection are unchanged. The same over-limit legacy case (a v10
  file written without indentation, say) was there before CN-5B-6 and is
  not addressed here.
- **Not in this milestone.** The production writer stays v10. The v10
  writer and its pins are not retired (CN-5B-8, gate G-E). Note entry is
  unchanged (CN-5B-7).
