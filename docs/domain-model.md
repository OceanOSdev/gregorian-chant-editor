# Domain model

## Scope

This document is the authoritative description of semantic chant data,
identity, ordering, pitch representation, and neume invariants.

## Related documents

- [Architecture](architecture.md)
- [Commands and history](commands-and-history.md)
- [Layout and rendering](layout-and-rendering.md)
- [Glossary](glossary.md)
- [Stable identity decision](adrs/0003-use-stable-semantic-identities.md)
- [Explicit neume types decision](adrs/0004-use-explicit-neume-types-and-ordered-tuples.md)

## `ChantDocument`

`ChantDocument` is the canonical semantic representation:

- `title` is the score title;
- `clef` is the required initial C (do) or F (fa) clef on staff line 1–4,
  numbered bottom to top; this singleton value object has no ID;
- `syllables` is the semantic lyric order;
- `neumes` is the pitched semantic order, as kind-less note groups
  (`NoteGroup`, since CN-3d; see [note groups](#note-groups-cn-3));
- `divisions` is a required collection of non-pitched punctuation;
- `clefChanges` is a required collection of stable-ID authored clef events.

The document contains no pixel coordinates, connector geometry, system
assignment, placeholder glyph shape, selection, tool, focus, or history data.
Those concerns are derived or transient.

## Syllables, neumes, and notes

A lyric syllable has a stable `id` unique across all semantic collections
(including authored clefs), nonblank single-syllable `text`, a
`startsAtNeumeId` anchor, and `boundaryBefore` (`word` or `continuation`).
Neumes are independent entities with stable IDs, explicit kinds, and nested
notes. They have no lyric reference.

Each syllable anchors an existing neume; anchors are unique and strictly
ordered by the semantic neume array. The first syllable starts a word.
`hasValidLyricAnchors` checks these lyric invariants. `findSyllableAtNeume`
looks up an exact anchor; `findSyllableForNeume` derives membership from the
nearest preceding anchor. Neither stores derived spans. Before the first
anchor, music has no lyrics; the last syllable extends to document end.
Explicit lyricless tails and unanchored lyrics are future extensions.

Text cannot be blank or contain whitespace, ASCII hyphens, or underscores.
Word structure is metadata, not literal entry delimiters. Continuous entry interprets these delimiters outside the domain. Generated
hyphens are derived engraving decorations, never semantic text.

Pitched order is the order of `ChantDocument.neumes`. Current layout preserves that
order while partitioning it into derived systems. Array indexes are useful
inside one operation, but stable IDs connect entities across edits, reflow,
selection, focus, normalization, and history.

## `StaffPosition`

`StaffPosition` is a branded integer number of line-or-space steps above the
bottom staff line. Positions 0, 2, 4, and 6 are the four staff lines; odd
positions are the intervening spaces. Negative positions and values above 6
are legal semantic pitches for notes outside the staff.

`staffPosition(value)` rejects non-integers. The semantic value is not a y
coordinate: layout converts it to absolute score geometry.

## Supported neumes and tuple order

The `Neume` union is discriminated by `kind`. Since CN-3d it is the **derived
figure** of a stored note group, not the stored value
([ADR 0029](adrs/0029-derive-neume-figures-from-open-note-groups.md)). A
valid group's notes form exactly one figure, so the kinds, tuples and
contours below still define what a document may hold. Its note tuples encode
current cardinality and musical order:

```text
Punctum:   [note]
Bistropha: [same-pitch first, second]
Tristropha:[same-pitch first, second, third]
Podatus:   [lower, higher]
Clivis:    [higher, lower]
Scandicus: [lowest, …, highest] (3, 4 or 5 notes, strictly ascending)
Torculus:  [first, higher second, lower third]
Climacus:  [highest, …, lowest] (3, 4 or 5 notes, strictly descending)
Porrectus: [first, lower second, higher third]
Pes subpunctis: [lower, apex, descending…] (4 or 5 notes)
Torculus resupinus: [p0 < p1 > p2 < p3]
Porrectus flexus:   [p0 > p1 < p2 > p3]
Scandicus flexus:   [p0 < p1 < p2 > p3]
Climacus resupinus: [p0 > p1 > p2 < p3]
```

Podatus must ascend strictly, Clivis must descend strictly, and every
adjacent pair in Scandicus must ascend strictly. Torculus must rise from its
first note to its second and fall strictly from its second to its third; its
first and third pitches may differ or be equal. Climacus must descend
strictly between each adjacent pair. Porrectus must fall strictly from its
first note to its second and rise strictly from its second to its third; its
outer pitches may differ or be equal. Equal adjacent or reversed required
intervals are invalid.

Fixed-cardinality tuples make the expected number and order of notes visible
to TypeScript. Explicit kinds let commands, normalization, layout,
interaction, and accessibility use exhaustive behavior. One arbitrary note
array would leave cardinality, ordering, and kind-specific operations implicit.
Pes subpunctis is a bounded exception: a union of exactly two fixed tuples
([ADR 0023](adrs/0023-bounded-tuple-union-for-pes-subpunctis.md)). Scandicus
and Climacus are bounded unions of three-, four- and five-note tuples
([ADR 0024](adrs/0024-bounded-tuple-union-for-scandicus-and-climacus.md)).
The four compound directional kinds each have one fixed four-note tuple
([ADR 0025](adrs/0025-compound-directional-four-note-neumes.md)).

TypeScript protects correctly typed construction, but data can still arrive
malformed at runtime. `isValidNeume` therefore checks cardinality and pitch
ordering defensively.

## Note rhythmic modifiers (Stage 8A)

Each stable-ID note optionally owns `mora: 1` and `episema: true`; omission
means off. Mora is presence, not a count or duration. Punctum allows none/sole;
Podatus and Clivis none/first/second/both; Torculus, Porrectus and three-note
Scandicus and Climacus none/final/final two. Choices depend on the actual tuple
length; four- and five-note Scandicus/Climacus and the four compound
directional kinds allow none/final note. The shared pure pattern validator governs
commands and native decoding. A final pair marks two distinct note IDs and
derives an auctum duplex; no second persisted sign object exists. Episema stays
independent. Playback derives its own duration from each note's flag; the
document stores none ([playback](playback.md#mora)). Movement and normalization retain marks on surviving note IDs.
See [ADR 0018](adrs/0018-conventional-mora-patterns.md) and
[persistence](persistence.md) for protected recovery of incompatible draft v2.

## Lookup and identity

`findNeume` resolves a neume ID and its current global semantic index.
`findNote` resolves a note ID, its owning neume, the neume's global index, and
the note's tuple index. Missing IDs return `null`.

These helpers do not search rendered systems. System membership is derived and
may change after any edit that changes horizontal flow.

## Semantic insertion boundaries

`ScoreInsertionBoundary` names `beforeNeumeId` (null means end),
`beforeDivisionId` (null means the final division slot), and optional
`beforeClefId`. A clef ID must belong to exactly that neume/division slot;
explicit null means after its clef run. Omitting the clef field is compatible
only with an empty clef slot. Legacy numeric insertion is valid only at
boundaries with neither divisions nor clefs. Stale and ambiguous intents reject.
See [ADR 0015](adrs/0015-order-clef-changes-at-score-boundaries.md).

Insertion is independent of lyrics: any valid whole-neume boundary is legal,
and inserting music never moves existing syllable anchors. Toolbar insertion
uses musical selection; graphical insertion uses the clicked system boundary.

## Deletion and normalization

Deleting a complete neume removes it, its notes, and its anchored syllable,
if any, atomically. Other anchors remain unchanged. Deleting the final note
uses the same policy. Syllable deletion preserves crossed word boundaries:
the successor starts a word if either it or the deleted syllable started one;
the first surviving syllable always starts a word.

Deleting an individual note normalizes the owning neume:

- deleting the note of a Punctum removes the neume;
- deleting either Podatus or Clivis note produces a Punctum;
- deleting any note of a three-note Scandicus produces a Podatus from the two
  survivors (longer groups: see Stage 9B-2 below).
- deleting the first Torculus note produces a Clivis;
- deleting the third Torculus note produces a Podatus;
- deleting the middle Torculus note produces a Podatus when the outer notes
  ascend, a Clivis when they descend, and a Bistropha when they are equal.

A three-note Climacus becomes Clivis after deletion of any constituent. For Porrectus,
deleting the first note produces Podatus, and deleting the third produces
Clivis. Deleting the middle produces Podatus when the outer notes ascend,
Clivis when they descend, and a Bistropha when they are equal, matching
Torculus.

The equal-outer result is a Bistropha since CN-5B-4
([ADR 0031](adrs/0031-open-ended-note-groups-as-neumatic-elements.md)
decision 5, amending ADR 0022). Before, the deletion was rejected because a
directional figure was not allowed to become a repeated-note one. The
Bistropha is an ordinary valid group, so the deletion still obeys every
other rule. The group keeps its ID, and the survivors keep their IDs, order
and marks. A survivor's mark that a Bistropha does not allow still rejects
the deletion, unchanged; the case that arises is a mora on the final note.
The mark is never dropped to make the deletion succeed.

Normalization preserves the neume ID, its lyric anchor, and the IDs of
surviving notes. Stable identity therefore remains valid for surviving
selection and history references.

Since CN-1b, `normalizeNeumeAfterNoteDeletion` derives these results rather
than encoding each one. `classifyContour` names the survivors' figure.
`isValidNeume` then accepts or rejects the rebuilt figure (since CN-3d, the
group `{ id, notes }` through `validateGroup`). Until CN-5B-4 one editing
policy also rejected any reduction of a directional figure to a
repeated-note one. That policy was the former equal-outer rule, and
ADR 0031 decision 5 removed it. Every other rule is unchanged
(see the
[CN-1b evidence](verification/compositional-neume-architecture/README.md#cn-1b-deletion-normalization-through-classification)
and the [CN-5B-4 record](verification/cn-5b-4-open-domain/README.md)).

## Structural note groups (CN-2)

The CN-2 commands regroup notes as a group with no appearance and validate
it with `validateGroup` (CN-3a.4; formerly `neumeOfContour` and
`isValidNeume`). No notes or a missing slot have no contour
(`unsupported-contour`). Otherwise `validateGroup` decides validity, named
or not ([open groups](#open-groups-behind-the-activation-switch-cn-5b-4)), and
each command applies its own editing policy around it. With the activation
switch off, which it is in production, a group of more than five notes or
with no named figure is `unsupported-contour`, as before. Deletion normalization builds the survivors' group the
same way after its own policy.

The [structural neume commands](commands-and-history.md#structural-neume-commands-cn-2)
follow these identity rules:

- every existing note keeps its object, ID and order; a split or merge moves
  whole notes between groups and changes no pitch or mark;
- a split keeps the source neume's ID on the left part and gives the right
  part a new ID; a merge keeps the left ID and retires the right;
- syllable, division and clef-change anchors never move. A split's right part
  is a member of the left part's syllable; a merge never removes an anchored
  neume;
- an accidental keeps its ID, kind and placement. Only a merge may change its
  owner, and only to the ADR 0021 canonical owner, when every effective pitch
  is unchanged.

## Note groups (CN-3)

Since CN-3d a document stores note groups, and every figure is derived
([ADR 0029](adrs/0029-derive-neume-figures-from-open-note-groups.md),
Accepted with qualifications; the
[CN-3 plan](plans/cn-3-kind-less-representation.md)). The one-to-five bound,
the 14 kinds, their contours and the native v10 format are unchanged. No
open-ended group, contour or construction is introduced.

- `ChantDocument.neumes` is `NoteGroup[]`. `NoteGroup` is
  `{ id, notes, liquescence? }` with `GroupNotes`, a readonly non-empty
  array of notes (one to five until CN-5B-4), and `readonly kind?: never`. The last member makes an
  ordinary kind-bearing `Neume` unassignable to a group at compile time. It
  does not prove that no own `kind` exists at run time (an own
  `kind: undefined` type-checks), so every producer builds a group
  explicitly from `id`, `notes` and an own `liquescence`, never by spreading
  a figure, and the encoder rejects any own `kind`
  ([persistence](persistence.md#reader-and-writer-stages-cn-3)). Readonly is
  shallow: the notes stay mutable and shared. `groupNotes` builds the array,
  or returns `null` for no notes or a missing slot. It checks cardinality
  only, so neither a five-note bound nor the technical limit.
- `neumeFigure(group)` classifies and builds the typed figure, with the
  group's own appearance; it does not validate. It is the only source of a
  figure. `groupOfFigure(figure)` drops the kind and keeps an own
  `liquescence`, an own `undefined` included. Both build a fresh tuple over
  the same note objects.
- `validateGroup(group)` decides group validity on its own merits. It
  returns a valid group with its figure, or with none for an unnamed
  group, or one of `technical-limit`, `unsupported-contour` or
  `authored-notation`. `isValidGroup` is its yes or no. `figureAs(kind,
group)` also requires a named kind. Over the dense typed domain,
  `figureAs(f.kind, groupOfFigure(f))` accepts exactly when `isValidNeume(f)`
  does, which `validateGroup` alone does not.
- `mapGroupNotes` maps notes one to one and returns `null` instead of
  reclassifying, or, before mapping, for a group outside the domain by
  contour or length. An unnamed group stays unnamed. It builds
  its result explicitly (`id`, the mapped notes, an own `liquescence`), so
  no other key is ever carried. Its result is a candidate for
  `validateGroup`. `withAppearance` sets an appearance only where the figure
  carries it.

**Figure-preserving mapping.** Moving a note, moving a neume
(`transposeNeume`), a clef change, note forms, note modifiers, mora scopes,
`allowsNotePatch`, copy and paste map a stored group with
`mapGroupNotes(group, map)` and accept the candidate only when
`isValidGroup` does. The mapping keeps the contour's classification, so
none of them reclassifies. `transposeNeume` takes and returns a group, or
`null` (never the untransposed group), and its callers reject. The clipboard
template is a group. Through CN-3c these paths also checked the stored kind
(`figureAs(neume.kind, …)`, CN-3a.2).

**Intent-bearing construction.** `insertNeume` takes a group and stores it
when `validateGroup` accepts it. The eight typed wrappers (`insertPunctum`,
`insertPodatus` and the others) keep their figure parameters and their
intended kind: `insertFigure` accepts a figure only when
`figureAs(figure.kind, groupOfFigure(figure))` does, and stores the group.
A figure whose notes form another kind is therefore still rejected through a
wrapper. Palette entry builds one group from the tool's pitches, supplied
IDs, forms and appearance and checks it with
`figureAs(semanticNeumeKind(tool), group)`. `updateNeumeLiquescence` reads
the group's figure, checks the value for that figure, sets it on the group
(or omits it to clear) and validates the result. A tuple outside one to five
slots is rejected before conversion. Palette entry also rejects a pitch
count other than the tool's own (`entryNoteCount`).

**Reclassifying construction.** Deletion normalization takes and returns a
group. Its result is `{ id, notes }`, and a group outside the domain by
contour or length is returned unchanged. That is checked before survivors
are counted, so even a deletion that would leave
no survivor (duplicate note IDs) keeps it.
The CN-2 commands classify, apply their policy, then build a group with no
appearance and validate it with `validateGroup`; see
[structural note groups](#structural-note-groups-cn-2).

**Consumers.** Layout derives every figure once per pass. Since CN-5B-3 it
lays out a group with no figure through the open procedure, and treats only
a malformed group as an invariant violation: it throws an error that names
the group, its index and its notes
([layout](layout-and-rendering.md)). No production document holds a group
with no figure until activation (CN-5B-8). The UI, the editor session and playback
derive at their boundary; a group with no figure is no selection there, and
playback reports it as an invalid score.

`classifyContour`, `isValidNeume` and the rule tables are unchanged. The
contracts and evidence are in the CN-3a.1 to CN-3a.4 records
([CN-3a.1](verification/compositional-neume-architecture/README.md#cn-3a1-domain-seam-and-baseline-evidence),
[CN-3a.2](verification/compositional-neume-architecture/README.md#cn-3a2-explicit-figure-preserving-mapping),
[CN-3a.3](verification/compositional-neume-architecture/README.md#cn-3a3-intent-bearing-constructors),
[CN-3a.4](verification/compositional-neume-architecture/README.md#cn-3a4-reclassifying-commands-and-helper-removal))
and the
[CN-3d record](verification/compositional-neume-architecture/README.md#cn-3d-representation-switch).

## Open groups behind the activation switch (CN-5B-4)

[ADR 0031](adrs/0031-open-ended-note-groups-as-neumatic-elements.md)
separates three questions. Is the group valid? Is it a named figure? How
is it drawn? CN-5B-4 implements the first behind a temporary activation
switch ([CN-5B plan](plans/cn-5b-open-ended-note-groups.md#2-sequencing-rule-and-the-activation-switch),
owner decision O1).

- **The switch.** `openGroupsActive` in `domain/open-groups.ts` is a
  compile-time constant, false in production until CN-5B-8, which deletes
  it. Only `validateGroup` reads it. Nothing reaches it at run time: no
  toggle, URL parameter, stored preference or environment variable. Tests
  replace the module (`open-groups-test-support.ts`), and
  `open-groups.test.ts` checks the source value and its only importer.
- **Off (production).** Validity is exactly the named validity above. Any
  group of more than five notes or with no named figure is
  `unsupported-contour`, and every command, reader and ingress path behaves
  as before CN-5B-4, apart from the relaxed deletion. The
  [CN-5B-4 record](verification/cn-5b-4-open-domain/README.md) has the
  ingress evidence.
- **On.** A group of more than `groupNoteLimit` (255) notes is
  `technical-limit` first, whatever its notes. This is a resource bound,
  never a rule of notation. A named figure is validated exactly as with the
  switch off. Any other group is valid when its appearance is allowed
  ([CN-5A design](research/cn-5a/design.md#4-authored-appearance-and-accidentals)):
  - both episemata on any note;
  - a mora on the final note only;
  - no note form;
  - no liquescence, an own `undefined` included.

  The form and mora rules are the unnamed rows (`null`, `GroupKind`) of the
  shared tables: `allowedNoteForms(null, …)` offers none, and
  `moraChoices(null, …)` offers none or the final note. Validity and the
  editor's controls read the same rows (CN-5B-5).

  Otherwise it is `authored-notation`. `unsupported-contour` is returned
  only for a group with no notes.

- **Empty groups, both states.** `GroupNotes` is non-empty, so only a cast
  produces a group with no notes. `validateGroup` rejects it first as
  `unsupported-contour`, so it is never valid, `mapGroupNotes` returns
  `null` without calling the mapper, and deletion returns it unchanged.

- **Named figures** stay derived views (`neumeFigure`, `classifyContour`).
  An unnamed group has none, and its figure is `null`.

Commands that tested a figure for validity ask `isValidGroup`. Commands
that need a figure's rules still derive the figure: liquescence and the
named insertion tools, which change nothing for an unnamed group.

Group-level views for the editor (CN-5B-5), each derived, never stored:

- `groupKind(group)`: the figure's kind, or `null`.
- `groupDisplayName(kind, noteCount)`: the count-aware figure name, or
  “N-note group”.
- `groupAppearanceName(group)`: the liquescent or count-aware figure name, or
  the unnamed group's name.
- `groupMoraChoices(group)` and `groupMoraScope(group)`: the figure's row,
  exactly as before, or the unnamed row for a group that `validateGroup`
  accepts with no figure. Empty and null for any other group without a
  figure, so with the switch off nothing changes.

`updateMoraScope` and Proofreading Playback read the mora through them.
Persistence (CN-5B-6): native v11 stores a group as its ID, notes and
optional liquescence, with no kind. With the switch off the v11 reader
accepts named figures only and the writer writes v10; with it on, any valid
group is read and the writer writes v11
([persistence](persistence.md#native-v11-and-the-staged-writer-cn-5b-6)).

## Validation boundaries

Insertion commands check whole-neume boundaries, identity collisions and
kind/cardinality/pitch invariants without requiring lyrics. Lyric commands
validate their target and lyric invariants. Invalid or unchanged commands
return the original document. Stable neume IDs retain anchors through normalization.

See [ADR 0008](adrs/0008-anchor-lyrics-to-neumes.md) for the relationship decision.

## Lyric engraving preferences (Stage 4A)

`ChantDocument.lyricLanguage` is required: `la` (Latin), `en` (English),
`el` (Greek), or `und` (Unspecified). New chants, including the example, explicitly
use Latin. This is a document-wide engraving preference, never a text restriction
or inferred language. Missing/invalid runtime values are handled as `und` at
layout and control boundaries. The native persistence boundary instead rejects
missing or invalid language values; see [persistence](persistence.md).

A syllable may have `alignment: { start, end }`, a half-open range of Unicode
extended grapheme indexes into its exact text. It overrides automatic alignment,
including in `und`; it stores no pixels and never changes `startsAtNeumeId`.
Ranges must be nonempty, integer, and within the current grapheme count.
Every accepted text change removes the override, even if the old indexes would
still fit. Exact unchanged text preserves it; undo restores the original text
and range together. This prevents silently shifting editorial intent.
See [ADR 0009](adrs/0009-document-lyric-language.md).

## Semantic divisions (Stage 5A)

`ChantDivision` has a stable nonblank `id`, a `kind` (`minima`, `minor`, `maior`,
`finalis`), and `beforeNeumeId` referencing a surviving neume or null for end.
Finalis is legal anywhere. Divisions have no notes, pitch, lyrics or geometry.
Their IDs must be unique across divisions and existing semantic entities.
`hasValidDivisions` rejects missing/malformed collections, unsupported kinds,
extra entity fields, duplicate IDs and dangling anchors. Native v1 files require
these collections, including `[]` for empty collections; see [persistence](persistence.md).

`deriveScoreOrder` returns a tagged stream of neumes, divisions and clef changes, or null for
invalid boundary data. Neume order determines boundary order; division-array
order determines order only within each boundary. There is no persisted second
full-score ordering authority. Consumers must not treat the raw division array
as global score order.

Inserting a neume at an explicit slot reanchors only the divisions preceding
that slot to the new neume. Thus A D B becomes A X D B before D, or A D X B
after D. Lyrics and surviving neume IDs remain unchanged. Deleting a neume
rehomes its divisions to the next neume or end. Rehomed divisions precede those
already at the destination in their prior derived order; none are discarded.
Normalization preserving a neume ID preserves its division anchors.

[Accepted ADR 0012](adrs/0012-divisions-at-semantic-boundaries.md) records the
owner-approved division model. Its boundary operations are narrowly extended by
ADR 0015; graphical divisions and the ADR 0013 compaction exception are implemented.

## Initial clef editing (Stage 6A)

`domain/clef.ts` owns runtime `isValidClef` validation and the shared C (do) /
F (fa) names used by accessible descriptions. Commands and UI boundaries consume
these helpers; the semantic value remains defined in `chant-document.ts`.

Changing the initial clef preserves relative diatonic melody by translating the
initially governed passage atomically (before the first explicit change). The implemented mapping and its limits are
recorded in [Accepted ADR 0014](adrs/0014-preserve-melody-on-initial-clef-edit.md),
accepted by the owner on 2026-11-04. This introduces no absolute octave,
chromatic pitch, playback or new pitch field. Neume kinds, internal intervals,
IDs, lyric anchors and division order remain unchanged. Outside-staff positions
remain legal. Automatic clef repetitions and custodes are derived graphics.

## Explicit clef changes (Stage 6B)

`ClefChange` stores `id`, a C/F `clef`, `beforeNeumeId`, and
`beforeDivisionId`. The latter refers to the next division at the same boundary,
not an owner. IDs are unique across all semantic entities. Required collections,
clef values, anchors and slot membership are validated together by
`hasValidDivisions`; invalid runtime data is never treated as empty.

`deriveScoreOrder` visits each neume boundary, emits clefs before each division,
then the final clef run and the neume. Only order within a clef's own slot is
authoritative in `clefChanges`; division-array order controls divisions sharing
a boundary. The last preceding clef governs a whole neume. Leading, trailing,
consecutive and redundant clefs retain their IDs, including in empty scores.

`reanchorScoreOrder` reconstructs only boundary anchors from a temporary derived
walk after split/merge commands. Survivors retain their former derived order,
including when formerly distinct slots merge despite reversed collection order.
There is no persistent event stream, absolute pitch field or clef ownership by bars.
See [ADR 0015](adrs/0015-order-clef-changes-at-score-boundaries.md) for the full
ordering and relative-pitch contract, and [commands](commands-and-history.md#explicit-clef-transactions-stage-6b)
for its transaction boundary.

## Native interchange boundary (Stage 7A)

The [native v1 codec](persistence.md#native-versions-18) validates complete runtime
objects before they enter the semantic model, preserving valid IDs and order.
The semantic model itself still contains no schema, history or browser fields;
the version belongs to the external envelope. The musical passage clipboard is
transient editor-session state, not part of `ChantDocument` or any schema; its
snapshot stores relative degrees, not source IDs or staff positions. Its
groups are kind-less candidates validated by `validateGroup`, so native v11
needs no clipboard change (CN-5B-6). Future schema evolution follows
Accepted ADR 0016 and the persistence guide.

## Authored note forms (Stage 8B)

`ChantNote.form?: 'virga' | 'inclinatum' | 'quilisma'` stores an authored
non-default form. Omission preserves the existing context-derived head.
`domain/note-forms.ts` owns the whitelist shared by semantic validation,
commands and native v3 decoding: Punctum accepts Virga/Inclinatum; Podatus
accepts Quilisma on its lower note; Scandicus accepts Quilisma on its middle
note. Strict ascending contours remain required. Other contexts reject.

An independent quilismatic Podatus may begin a score. This is an intentional
authoring allowance, not a claim of conventional unpreceded-quilisma usage;
context may be added later. There is no cross-neume, lyric or division condition.
Climacus's derived virga/inclinata remain implicit. No new semantic kind or
fusion flag exists. See [Accepted ADR 0019](adrs/0019-authored-note-forms-and-neume-contours.md).

## Authored vertical episema (Stage 8C)

A note may additionally own `verticalEpisema?: true`; omission means off.
It is independent of mora, horizontal `episema` and authored `form` on every
constituent of all seven kinds. It records an authored ictus sign, never an
inferred rhythmic count, accent, duration or playback instruction. The sign
has no separate identity. Moves, clef translations, form edits and accepted
normalization preserve it on the same surviving note ID; deleting that note
removes it. Placement is derived, with no saved side or coordinates.
See [Accepted ADR 0020](adrs/0020-vertical-episema-presence-and-derived-placement.md)
and [native v4](persistence.md#vertical-episema-in-native-v4-stage-8c).

## Authored B accidentals (Stage 8D)

`ChantDocument.accidentals` contains stable-ID `flat`/`natural` entities owned by
existing B notes. A repeated B in one neume/register has one sign, canonically
owned by its earliest B. Signs are independent of note forms and rhythmic marks.
Optional `placement: { kind: 'above-note', noteId }` identifies an earlier engraving
anchor; omission means before the entire owning neume.

The pure `domain/accidentals.ts` resolver derives effective diatonic degrees,
register-specific alterations and source-sign provenance in score order. Default
signs take effect at the neume prefix; explicit signs at their written note.
Word starts and all four divisions reset scope; clefs and system wrapping do not.
The owner determines the affected B register, while the effective clef at the
written location determines sign height. Placement requires the first following
matching B owner, with no intervening reset or conflicting same-register sign.
This isolated interpretation policy follows [ADR 0021](adrs/0021-author-b-accidentals-at-neume-boundaries.md).

## Repeated-note neumes (Stage 9A)

`BistrophaNeume` (`bistropha`) has a fixed ordered pair of distinct stable-ID
notes; `TristrophaNeume` (`tristropha`) has a fixed ordered triple. Every
constituent has the same staff position. Each group has one neume ID and one
ordinary lyric boundary. They are distinct from separate equal-pitch Puncta
and a dotted Punctum. No implicit repeat merging occurs.

Deleting any Tristropha constituent yields Bistropha; deleting either Bistropha
constituent yields Punctum. Preserve the group ID, surviving note objects/order,
marks, syllable and structural anchors; invalid surviving modifiers reject.
Individual moves breaking equality reject; whole-neume movement transposes all
constituents. Existing Torculus/Porrectus normalization remains unchanged.

Both kinds support independent horizontal/vertical episemata, default square
heads only, and **none-only mora**. This owner-approved initial authoring limit
is not a historical prohibition; expanded mora needs future sourced review.
[ADR 0022](adrs/0022-explicit-repeated-note-neumes.md) records that extension.
ADR 0021's one-sign-per-B-register rule applies unchanged to the entire group.

## Pes subpunctis (Stage 9B-1)

`PesSubpunctisNeume` (`pes-subpunctis`) is one semantic family whose `notes`
are a bounded union of a four-note tuple (Pes subbipunctis) and a five-note
tuple (Pes subtripunctis). The contour is p0 < p1 > p2 > p3 (> p4): a rising
Podatus head followed by a strictly descending tail. The tail may end below,
at, or above the first pitch. The displayed name derives from the tuple length
(`neumeDisplayName`); no count or variant field duplicates it. Construct the
tuple with `pesSubpunctisNotes`, which returns `null` instead of truncating or
padding. Each constituent has its own stable ID; one group has one neume ID and
one lyric-anchor boundary. Arbitrary-length neumes are not introduced, and the
nine earlier kinds keep their fixed tuples.

Entry-tool variants are distinct from the semantic kind: `pes-subbipunctis`
and `pes-subtripunctis` are `GraphicalNeumeKind` entry variants mapped by
`semanticNeumeKind`. The editor never stores tool state in the score and never
derives the tool from the last placed group.

Constituent deletion is decided from the surviving contour, not tuple length:

- five to four: stays a Pes subpunctis when the survivors satisfy its contour;
  becomes a four-note Climacus when the survivors strictly descend (after
  deleting the first note, or the apex when the survivors descend; ADR 0023
  amendment, Stage 9B-2); otherwise (equal adjacent survivors) the deletion
  is rejected;
- four to three: becomes Torculus when the survivors rise then fall, Climacus
  when they strictly descend, and is rejected otherwise (for example equal
  adjacent survivors).

Normalization keeps the neume ID, surviving note objects, order and marks,
lyric and structural anchors; a surviving invalid modifier rejects. This
stage left the Torculus/Porrectus equal-outer-note policies unchanged (since
changed by CN-5B-4, above). Individual moves
must keep the contour valid; whole-neume moves transpose every note.

Every constituent supports independent horizontal and vertical episemata
(including the Kyrie XI ictus on the inner descending note). The derived
diamond is not an authored inclinatum, and no authored Virga, Inclinatum or
Quilisma context is added. Mora is owner-approved as exactly **none** or
**final note** (the last note of the actual tuple), recorded in ADRs 0018 and
0023 with the evidence in the
[verification record](verification/pes-subpunctis/README.md#mora-gate).
Final-two and other nonempty subsets are rejected. Deleting an earlier note
keeps a surviving final mora on its own note (in the resulting Pes
subpunctis, Torculus or Climacus); deleting the marked note removes the mora
and never transfers it to the new final note.
ADR 0021 B ownership applies unchanged, including contours that revisit B.

## Extended Scandicus and Climacus (Stage 9B-2)

The existing `scandicus` and `climacus` kinds have `notes: MonotonicNotes`, a
bounded union of three-, four- and five-note tuples
([ADR 0024](adrs/0024-bounded-tuple-union-for-scandicus-and-climacus.md)).
Every adjacent pair strictly ascends (Scandicus) or strictly descends
(Climacus). Construct the tuple with `monotonicNotes`, which returns `null`
for any other length. No count or variant field is stored. Display names
derive from the length (`neumeDisplayName`: "four-note scandicus"), and
ordinary three-note names are unchanged. The traditional historical name for
both longer forms is still Scandicus or Climacus (Mocquereau p. 152); they are
not separate semantic kinds.

Entry variants `scandicus-4`, `scandicus-5`, `climacus-4` and `climacus-5` map
to the existing kinds through `semanticNeumeKind`; `entryNeumeKind` maps back
from the tuple length.

Commands rebuild a neume's correlated tuple through `mapGroupNotes`, which
never truncates, widens or reclassifies it. Individual moves must keep the strict contour;
whole-neume moves transpose every note with stable IDs.

Forms and mora depend on the tuple length:

- `allowedNoteForms(kind, index, noteCount)` keeps the quilisma on the middle
  of a three-note Scandicus only. Longer groups have no authored forms.
- `moraChoices(kind, noteCount)` keeps the three-note matrix. Longer groups
  allow exactly none or final note (the last note of the actual tuple);
  final-two and earlier notes are deferred
  ([evidence](verification/extended-scandicus-climacus/README.md#mora-gate)).
  Deleting an earlier note keeps a surviving final mora on its own note;
  deleting the marked note removes the mark and never transfers it.

Deletion keeps the family from five to four and from four to three, with the
neume ID, surviving note objects, order, marks and anchors. Survivors of a
strict contour stay strict, so only a surviving mark that the shorter group
does not allow can reject the deletion. Marks are never dropped or
transferred. Three to two uses the existing Podatus/Clivis rule. ADR 0021 B
ownership applies unchanged to every constituent.

## Compound directional neumes (Stage 9B-3)

`torculus-resupinus`, `porrectus-flexus`, `scandicus-flexus` and
`climacus-resupinus` are explicit kinds with one fixed tuple of exactly four
notes (`FourNotes`, built by `fourNotes`)
([ADR 0025](adrs/0025-compound-directional-four-note-neumes.md)). Each adjacent
pair strictly follows the kind's contour (`compoundDirectionalContours`):

- Torculus resupinus: up, down, up;
- Porrectus flexus: down, up, down;
- Scandicus flexus: up, up, down;
- Climacus resupinus: down, down, up.

Nonadjacent pitches are unconstrained; unisons and crossings occur in print.
No count, variant, grouping or fusion field is stored. Display names are the
traditional names ("torculus resupinus"). Entry variants of the same names
map one-to-one to the kinds.

The new kinds have no authored forms. Their mora is none or final note only,
approved by analogy and Gregorio rather than direct marked print. Horizontal
and vertical episemata are independent on every note. Individual moves must
keep the adjacent contour or are rejected atomically; whole-neume moves
transpose every note with stable IDs and marks.

Deleting one constituent normalizes to the three-note kind named by the
surviving adjacent contour: `++` Scandicus, `--` Climacus, `+-` Torculus,
`-+` Porrectus. Any adjacent unison rejects; no mixed, repeated or split
kind is invented. The neume ID, surviving note objects and order, marks,
lyric and structural anchors and ADR 0021 B ownership are preserved. A final
mora is removed only with its own note. Every three-note kind allows a final
mora and these kinds have no forms, so a surviving mark never forces a
rejection. The deletion rules of all older kinds are unchanged.

## Liquescent Podatus and Clivis (Stage 10B)

Liquescence is an optional authored **neume-level appearance** of the existing
two-note kinds ([ADR 0027](adrs/0027-neume-level-liquescence.md)):

- `PodatusNeume.liquescence?: 'diminutive' | 'augmentative-descending'`;
- `ClivisNeume.liquescence?: 'diminutive'`.

Absence means ordinary. There is no `'none'` value, no new kind, no persisted
name, width or path. Derived names (`domain/liquescence.ts`): Podatus +
diminutive is the **epiphonus**, Podatus + augmentative-descending is the
**augmentative pes (Dominican)**, Clivis + diminutive is the **cephalicus**.
`liquescenceChoices` is the single kind/value table for validation, decoding,
controls and insertion.

`isValidNeume` (through `hasValidLiquescence` and the liquescence-aware mora
matrix) enforces, for commands, paste and decoding alike: the key only on
Podatus/Clivis with an allowed value; the unchanged strict contour at any
interval; no authored form on the first note (no quilismatic liquescent pes);
no mora, horizontal or vertical episema on the second note; mora scope None or
First. These are product deferrals, not historical prohibitions. The first
note keeps every existing mark.

Deleting either constituent normalizes the survivor to an ordinary Punctum
with the same neume ID, surviving note ID, pitch and compatible marks; the
appearance belonged to the two-note figure and is not transferred, and no
single-note liquescent is synthesized. Ordinary accidental reconciliation
applies. Moves keep the appearance while the contour stays strict; clef
translation and copy/paste preserve it through `mapGroupNotes`, which keeps
the group's appearance, and `figureAs`, which accepts it only for the kinds
that carry it (CN-3a.2; formerly `mapNeumeNotes`).
