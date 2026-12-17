# 29. Derive neume figures from open-ended stable note groups

Date: 2026-12-09

## Status

Accepted on 2026-12-16 (owner, decision O10 of the
[CN-3 plan](../plans/cn-3-kind-less-representation.md)), with the
qualifications of that plan.

The owner approved the direction in principle on 2026-12-09 after reviewing the
[architectural audit](../verification/compositional-neume-architecture/README.md).
The acceptance covers the **architectural direction**: the stored value is an
ordered group of notes with a stable identity, and the figure (the kind and
its tuple) is derived from it. CN-3d implements that for the stored
representation. CN-3e (verification only) closes CN-3. The resulting
architecture is kind-less stored groups of one to five notes, figures derived
over the 14 current kinds, and native v10 unchanged. Nothing beyond that is
implemented.

The acceptance does **not** complete or authorize the open-ended provisions
of this record. It authorizes none of the following:

- open-ended groups: the one-to-five bound stays;
- new contours;
- new engraving constructions;
- authored grouping relationships;
- vocabulary expansion;
- a new persistence version: native v10 is unchanged.

Each of these still needs its own decision. The deferred decisions below stay
deferred.

This record supersedes only the **stored-representation** requirements of
[ADR 0004](0004-use-explicit-neume-types-and-ordered-tuples.md) and the
bounded-tuple ADRs [0023](0023-bounded-tuple-union-for-pes-subpunctis.md),
[0024](0024-bounded-tuple-union-for-scandicus-and-climacus.md) and
[0025](0025-compound-directional-four-note-neumes.md). Each of those records a
"Subsequent evolution" note. **All four remain Accepted and in force** for
everything else. That includes their kinds, contours, tuple shapes and
cardinalities, which now describe the derived figure.

## Context

Authoring requires choosing one of 22 predefined entry figures. A neume cannot
gain a note, be split or be merged. Figures outside the current vocabulary
cannot be written at all. The audit established, by reading source at
`f167bfa`:

- The 14 kinds have pairwise disjoint contour signatures in `isValidNeume`. For
  a valid neume, the stored `kind` is determined by the note count and the
  adjacent pitch directions. It is a contour whitelist and a dispatch key, not
  independent information.
- What is stored and cannot be derived is the group boundary, the notes and
  their order and pitch, the authored note form, the rhythmic marks, and the
  Podatus/Clivis liquescence.
- The neume ID anchors lyric syllables (ADR 0008), divisions (ADR 0012), clef
  changes (ADR 0015), written-accidental scope (ADR 0021), selection, the
  passage clipboard and history focus.
- The geometry recipes take pitch arrays. The longer figures are already
  assembled from approved elements (Punctum, Podatus, Clivis, Porrectus, virga,
  diamond tail).
- Native versions 1–10 are strictly additive. No migration has ever been
  needed.

Accepted ADRs also record that one contour can have more than one legitimate
engraving. Only one is selected today, and the other cannot be stored:

| Figure             | Selected construction              | Documented alternative             | Source   |
| ------------------ | ---------------------------------- | ---------------------------------- | -------- |
| Scandicus flexus   | Pes + Clivis                       | Punctum + Torculus (Liber table)   | ADR 0025 |
| Extended Scandicus | Pes + Pes; Pes + Punctum + Pes     | Punctum-first partition (Gregorio) | ADR 0024 |
| Torculus resupinus | Punctum joined to a Porrectus stem | Four-square form (Liber table)     | ADR 0025 |

These are the design counterexamples for this record: a contour classification
does not uniquely determine a graphical construction.

## Decision

### Direction

1. A neume remains a stable-ID semantic group. Its ID, its note IDs, note
   order, anchors and document semantics are preserved.
2. The stored group will eventually hold an open-ended, non-empty ordered note
   sequence in place of a bounded, kind-discriminated tuple.
3. The named figure is derived from the notes. It is not stored redundantly.
4. Authored graphical and musical distinctions that cannot be derived stay
   stored. New ones are added only by later approved decisions.
5. The existing named recipes and specialised engraving constructions are
   kept. Compositional semantics does not mean generic geometry.
6. Named neumes remain available as authoring shortcuts.

### Four layers

The design keeps four responsibilities apart. Function and type names below
are placeholders.

| Layer                          | Holds                                                                                                                                     | Nature               |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| 1. Stored semantics and intent | Group identity and boundary; notes, order, pitch, IDs; authored forms and marks; authored group appearance; later, authored relationships | Persisted, validated |
| 2. Classification              | The named contour figure of a note sequence, or "not a named figure"                                                                      | Pure, derived        |
| 3. Engraving resolution        | The construction: which approved elements, over which notes, joined how; the resolved shape of each note                                  | Pure, derived        |
| 4. Geometry                    | Ink, anchors, hit regions, bounds, advance                                                                                                | Pure, derived        |

Rules that follow:

- Classification reads pitches only. It does not decide validity, editing
  policy or engraving.
- Engraving resolution takes the stored group, including authored intent, and
  may consult the classification. Its documented default for each current
  figure is the construction approved in ADRs 0019, 0022–0025 and 0027.
- A named figure is never treated as a synonym for one engraving partition.
- Geometry consumes a resolved construction. Today layers 3 and 4 are fused in
  the `switch (kind)` of `buildNeumeGeometry` and the recipe modules;
  `extendedScandicusElements` is the one place where a construction is already
  explicit.
- A non-empty sequence is not by itself a valid neume. Semantic validity
  (supported vocabulary, forms, marks, liquescence, accidental ownership)
  remains a separate, explicit check at the persistence boundary and in
  commands.

Whether layers 2 and 3 are two functions with these exact inputs is a design
proposal to be confirmed in CN-3 and CN-4.

### Type guarantees

ADR 0004 wanted cardinality and order visible to TypeScript and exhaustive
handling in every consumer. That is kept by:

- a derived discriminated union for classification results that carries the
  same fixed tuples the kinds carry today, so recipes, rule tables and labels
  still switch exhaustively;
- typed construction and validation operations that return a valid group or a
  rejection, so commands never hold an unchecked sequence.

### Decisions accepted now (owner, 2026-12-09)

- The hybrid direction above.
- Superseding ADR 0004's fixed-tuple storage rule, in principle, once this
  record is accepted and implemented.
- Classification is separate from engraving resolution, and both are separate
  from editing policy.
- Native v10 serialization is preserved through the equivalence milestones
  (CN-1 to CN-4). New builds must read every existing native document
  faithfully. Older builds may reject newer schema versions explicitly.
- The preferred eventual direction is to remove the derived kind from
  persisted files. The v11 schema is not decided.
- A stored, checked figure name is not accepted as protection against silent
  re-engraving.
- The eventual model imposes no arbitrary musical maximum on group length.
  Practical resource and layout limits remain legitimate. The current bounded
  vocabulary and whole-neume wrapping stay through the equivalence milestones.
- Identity policy for the future structural commands:
  - insert keeps the group and existing note IDs; the new note gets a fresh ID
    allocated at the interaction boundary;
  - split keeps the group ID on the left part and allocates a fresh ID for the
    right part;
  - merge keeps the left group ID and retires the right one;
  - reclassification never changes a group or note ID;
  - undo and redo restore the corresponding identities.
- Authored marks are never silently transferred between note identities.
- ADR 0021 accidental ownership and the existing liquescence forms are
  preserved initially.

### Engraving stability

Derived engraving must not change the appearance of an existing document
without a decision. The mechanisms to be designed are:

- documented, stable default constructions for every supported figure;
- explicit authored overrides where a source differs from the default;
- version-aware compatibility if a default ever changes, so that documents
  written under the older default keep it;
- regression protection for every approved construction.

## Consequences

### Positive

- Notes can be entered and corrected incrementally, and groups can be
  extended, split and merged, without a figure chosen in advance.
- The redundancy between `kind` and contour is removed, along with the
  hand-written per-kind transition tables it requires.
- Every anchor that depends on the neume ID is untouched.
- Approved recipes and their geometry are retained.
- The first two implementation milestones need no schema change.
- Alternative constructions of one figure become representable.

### Negative

- Validity is no longer expressed by the stored type. It moves to a derived
  union and to explicit validation, which must be kept exhaustive by tests.
- Engraving stability becomes a standing obligation with its own design work.
- Rule tables keyed by kind and note count (mora, forms, liquescence, modifier
  obstacles, accessible labels) must be re-keyed, and later generalised.
- Roughly a hundred test files build neumes with a literal `kind`.
- ADR 0021's per-neume accidental rule, whole-neume wrapping and the mora
  matrices were designed for groups of at most five notes and must be
  revisited before the vocabulary opens.
- Files written after the vocabulary opens will not load in older builds.

## Deferred decisions

None of these is decided or authorized by this record:

- the persisted v11 schema;
- default segmentation for contours without a named figure, and its evidence;
- wrapping of a group wider than a system, including element-boundary breaks;
- whether an explicit square form is needed when omission means the
  contextual default;
- mora, episema and form validity for open-ended groups;
- accidental scope in long groups;
- liquescence attached to a local construction instead of a whole two-note
  figure;
- the representation of relationships inside a group (default connection,
  unjoined construction) and between groups (authored cuts, spacing);
- GABC import and export;
- the transcription UX.

## Alternatives considered

The audit's §8–§9 compare three designs.

- **Flat note stream with authored junctions.** Rejected: it removes neume
  identity, so every lyric, division, clef, accidental and selection anchor
  would need to be rewritten, and it requires a full glyph recogniser.
- **Stored element composition.** Rejected: every note edit re-partitions the
  group, fitted joins share a note between elements, and the partition ends up
  derived anyway.
- **Keep the union and add one open-ended kind.** Not chosen as an end state:
  it gives two representations for the same notes and needs a canonicalisation
  rule that is derived classification under another name.

## Relationship to other ADRs

- [ADR 0004](0004-use-explicit-neume-types-and-ordered-tuples.md): its storage
  rule is superseded (CN-3d); the exhaustive-consumer contract is kept through
  derived types.
- [ADR 0007](0007-share-derived-neume-engraving-geometry.md): unchanged. One
  shared derived geometry still serves ghosts, layout and hit targets.
- [ADR 0008](0008-anchor-lyrics-to-neumes.md),
  [ADR 0012](0012-divisions-at-semantic-boundaries.md),
  [ADR 0015](0015-order-clef-changes-at-score-boundaries.md): unchanged. They
  are the reason the group keeps its identity.
- [ADR 0016](0016-persist-versioned-semantic-chant-documents.md): unchanged.
  Any new version follows it.
- [ADR 0018](0018-conventional-mora-patterns.md),
  [ADR 0019](0019-authored-note-forms-and-neume-contours.md),
  [ADR 0020](0020-vertical-episema-presence-and-derived-placement.md),
  [ADR 0027](0027-neume-level-liquescence.md): rules preserved through the
  equivalence milestones. This record continues ADR 0019's principle that an
  omitted authored value means the context-derived default.
- [ADR 0021](0021-author-b-accidentals-at-neume-boundaries.md): preserved
  initially; to be revisited before the vocabulary opens.
- [ADR 0022](0022-explicit-repeated-note-neumes.md): two equal-pitch Puncta
  remain distinct from a Bistropha. No implicit merging is introduced.
- ADRs [0023](0023-bounded-tuple-union-for-pes-subpunctis.md),
  [0024](0024-bounded-tuple-union-for-scandicus-and-climacus.md),
  [0025](0025-compound-directional-four-note-neumes.md): their tuple shapes
  would be superseded with ADR 0004; their approved engraving profiles, mora
  rules and deletion outcomes are preservation requirements.
- [ADR 0026](0026-derived-intra-syllable-spacing.md): unchanged. Groups on one
  syllable stay independent neumes with derived spacing.
