# CN-5A.3 design proposal: open-ended note groups

Status: **proposal, in review.** Design only. No production code, native
format, geometry pin or test timeout changes with it. It does not start
CN-5B or fix its implementation plan.

It accompanies proposed
[ADR 0031](../../adrs/0031-open-ended-note-groups-as-neumatic-elements.md),
which states the decisions. This document gives the detail, the evidence
and the open points. The evidence is the merged
[CN-5A research](README.md) (PR #193) and a reading of the code at
`9b8c8a0`. The owner decisions it works from are listed in the ADR’s
context and are not argued again here.

Contents:

1. [Domain and editing contracts](#1-domain-and-editing-contracts)
2. [Default engraving grammar](#2-default-engraving-grammar)
3. [Junctions and geometry](#3-junctions-and-geometry)
4. [Authored appearance and accidentals](#4-authored-appearance-and-accidentals)
5. [Layout and wrapping](#5-layout-and-wrapping)
6. [Persistence](#6-persistence)
7. [Compatibility and verification obligations](#7-compatibility-and-verification-obligations)
8. [Recommended scope of the first release](#8-recommended-scope-of-the-first-release)
9. [Uncertainties and owner decisions](#9-uncertainties-and-owner-decisions)

Terms: a **named figure** is one of the 14 current kinds. An **unnamed
group** is a valid group whose notes form none of them. An **adopted** rule
is a default of the first release. A **provisional** rule is proposed as a
default but must be confirmed by musical review before it is implemented;
until then its notes take the fallback.

## 1. Domain and editing contracts

### 1.1 The group type

Today `GroupNotes` is a tuple of one to five notes and `groupNotes` returns
null beyond five. Proposed:

- `GroupNotes` is a readonly non-empty array: a first note and any number
  after it. `NoteGroup` is otherwise unchanged: an ID, the notes, optional
  liquescence, never a kind.
- There is no musical maximum. A technical limit on notes per group is
  proposed as a resource bound (section 5.4).
- The figure views (`Neume` and its per-kind tuples) are unchanged. They
  remain the typed result of classification, so every consumer that
  switches on a kind stays exhaustive (ADR 0004’s contract, kept by
  ADR 0029).

### 1.2 Validity, classification and resolution

Today `validateGroup` returns a figure or one of two rejections, and
`unsupported-contour` makes every unnamed group invalid. Proposed split:

| Question              | Function today                   | Proposed contract                                                                                                                                                                    |
| --------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Is this group valid?  | `validateGroup`                  | Valid when its notes are well formed and its authored appearance is allowed for it (section 4). A figure is not required. The only group-level rejection left is `authored-notation` |
| Is it a named figure? | `classifyContour`, `neumeFigure` | Unchanged: one of the 19 contour signatures of one to five notes, or null. No signature is added                                                                                     |
| How is it drawn?      | `resolveEngraving`               | Total over valid groups (section 2)                                                                                                                                                  |

`validateGroup` keeps returning the figure when there is one, so callers
that need the figure (rule tables, labels, the named tools) do not
classify twice. For an unnamed group it returns “valid, no figure”.

Validity of a named figure is exactly today’s `isValidNeume`. A group that
is valid today is valid afterwards with the same figure, and a group that
is a named figure with appearance that figure does not allow stays
invalid. The new valid groups are only the unnamed ones.

### 1.3 The role of named figures

Named figures remain, as derived views, for four things:

- **Authoring shortcuts.** The toolbar’s named insertions keep working and
  insert an ordinary group whose notes form that figure (ADR 0029,
  direction 6). Nothing records that a group was inserted by name.
- **Names.** Accessible names and descriptions use the figure’s name when
  there is one. An unnamed group is described generically, by its note
  count; its notes are numbered, not named by the five ordinals.
- **Figure-specific rule tables.** The mora matrices, the authored-form
  table and liquescence keep their current rows for named figures.
- **Approved constructions.** A named figure resolves as today.

They are not a taxonomy to grow. No kind, signature or profile name is
added for an unnamed contour.

### 1.4 Structural editing

The commands exist (CN-2) and already apply the identity, anchor and
accidental rules. What changes is one rejection.

| Command                   | Today                                                                          | Proposed                                                                             |
| ------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Insert a note in a group  | Rejects `unsupported-contour`, and any result over five notes                  | Accepts any contour and length. Other rejections unchanged                           |
| Delete a note             | Rejects when the survivors have no figure; removes the group when none survive | Accepts any surviving contour. Outcomes for cases accepted today are unchanged       |
| Split a group             | Rejects when either part has no figure                                         | Accepts any non-empty parts                                                          |
| Merge two adjacent groups | Rejects when the result has no figure or exceeds five notes                    | Accepts. Still rejects across a syllable, division or clef anchor on the right group |

Kept as they are:

- **Identity** (ADR 0029): insert keeps the group and note IDs and
  allocates one new note ID; split keeps the group ID on the left and
  allocates one for the right; merge keeps the left ID. Reclassification
  never changes an ID.
- **Anchors**: lyric, division and clef anchors stay on group IDs. Merge
  across an anchored boundary is rejected.
- **Accidentals**: the ownership, placement and effective-pitch guards.
- **Liquescence**: a liquescent group still rejects structural edits
  (CN-2 decision D4), because liquescence stays a two-note property
  (section 4.4).
- **Authored marks are never moved between notes and never dropped.** An
  edit whose result would carry a mark where the first version does not
  support it is rejected with `authored-notation` and changes nothing
  (section 4).

One existing deletion rule needs a decision. Deleting the middle note of
a Torculus or Porrectus with equal outer notes is rejected today, because
a directional figure must not turn into a repeated-note one (ADR 0022).
With open groups two equal notes in one group are simply a valid group.
Proposed: keep the rejection in the first version, so that every deletion
outcome that exists today is unchanged.

Split and merge are how a cut is added and removed. No new command is
needed for the boundary itself.

### 1.5 Undo, redo and selection

- History is unchanged: commands return a new document or the same one.
  Undo and redo restore the identities, as ADR 0029 requires.
- Selection is by note ID, group ID or a contiguous range of groups, and
  is reconciled after a structural edit as today. Nothing in it depends
  on a figure.
- Selection bounds come from the group’s geometry. A long group gives a
  wide box; a group broken across systems would need one box per fragment
  (section 5.3), which is one reason breaking is deferred.

### 1.6 Continuous note entry

The Note entry tool (TX-1) already separates “append to the highlighted
group” from “start a new group” and makes the second an explicit gesture.
Proposed changes are subtractions:

- An append is no longer rejected for an unsupported contour or at five
  notes. The remaining rejections are authored notation, accidental
  rules, unsafe pitch and the technical limit.
- The tool never starts a group on its own. Shift, or **New group**,
  remains the only way.
- The messages that advise starting a new group for an unsupported
  contour or at five notes are removed with the rejections.

Consequences to accept:

- Engraving is a function of the group, not of how it was entered. Adding
  a note can redraw earlier notes of the same group: three ascending
  notes are a fitted Scandicus, four are two Podatus. This is already
  true between today’s figures.
- A user who never starts a new group gets one long element. It is drawn
  by the grammar and will not look like a printed melisma until the cuts
  are authored. The interface should make splitting easy to discover; how
  is a UX question outside this proposal.

### 1.7 Previously valid decorated figures

A figure with a form, a mora pattern or liquescence that is valid today
stays valid, is drawn identically and keeps every mark. What changes is
what happens when an edit turns it into something else:

- into another named figure: today’s rules for that figure apply, as now;
- into an unnamed group: the result is accepted only if every mark it
  carries is supported on an unnamed group (section 4). Otherwise the
  edit is rejected and the reason names the mark, so the user can remove
  it deliberately or start a new group.

No edit removes a mark on the user’s behalf.

## 2. Default engraving grammar

### 2.1 What a rule is, and what adopting one means

A rule maps a stretch of a group’s notes to parts: which approved element
is drawn over which notes. That is a **construction**. Where each part
sits, how long a stem is and how far apart two parts are is **geometry**,
decided by the junctions (section 3).

The research compared constructions with the print: same notes, same
shape. It did not measure print geometry. So:

- adopting a rule approves a construction as the default;
- it does not approve the drawing of that construction, which needs its
  own visual review per junction;
- a construction match in the research is evidence for the rule, never
  for the geometry.

### 2.2 Resolution order

1. **A valid named figure**, with its authored variants, resolves exactly
   as `resolveEngraving` resolves it today (rule G0). This is the whole of
   the current resolver, unchanged.
2. **Any other group** is read left to right as melodic arcs. A repeated
   pitch ends an arc. Each arc is drawn by the adopted rules below.
3. **Where no adopted rule applies**, the fallback draws the notes
   (section 2.5).

The result is one flat `EngravingConstruction`. Rule G0 applies to a whole
group only: a run inside a longer group is never looked up as a figure,
because that is the longest-prefix strategy the research rejected.

Resolution reads the group and nothing else. Equal groups resolve
equally, whatever their editing history.

### 2.3 The rule table

Classes:

- **A. Existing approved construction.** Already in production.
- **B. Source-supported generalization.** Read in print in more than one
  passage, no print example against it.
- **C. Edition-dependent convention.** Read in print; another print, or
  the transcriptions, show a different construction of the same notes.
- **D. Weakly supported hypothesis.** One print example, or an
  extrapolation of a supported rule beyond what was read.
- **F. Fallback.** No claim about sources.

“Print” counts passages read on a page image in the research corpus.
Transcription counts are from GregoBase encodings and were not checked in
print ([how they may be used](corpus.md#corpus-extension)).

| Rule | Construction                                                                                  | Class | Evidence                                                                                                                                                                  | Proposed disposition                                                                                |
| ---- | --------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| G0   | A valid named figure keeps its approved construction, authored variants included              | A     | ADRs 0019, 0022–0025, 0027, 0030                                                                                                                                          | Adopt. Not negotiable under owner decision 7                                                        |
| G1   | A repeated pitch starts a new part, close, with no cut                                        | B     | Print: four passages. Gregorio does the same                                                                                                                              | Adopt                                                                                               |
| G3   | A descent of three or more notes: stemmed head and diamonds                                   | B     | Print: four passages. The existing Climacus                                                                                                                               | Adopt. Needs the Climacus builder’s four-diamond limit lifted (section 3.5)                         |
| G4   | Two descending notes: Clivis                                                                  | B     | Print throughout                                                                                                                                                          | Adopt                                                                                               |
| G5   | Down and up again: Porrectus                                                                  | B     | Print: four passages                                                                                                                                                      | Adopt                                                                                               |
| G6a  | An ascent of two, four or six notes: Podatus columns                                          | B     | Print: VA-1 (six). ADR 0024 (four)                                                                                                                                        | Adopt                                                                                               |
| G6b  | An ascent of three notes inside a longer group: Punctum, Podatus                              | B     | Print: `g` `hi`, `e` `fh`                                                                                                                                                 | Adopt                                                                                               |
| G6c  | An ascent of five notes inside a longer group: Podatus, Punctum, Podatus                      | D     | None read. Extends ADR 0024’s approved five-note figure to the same notes inside a longer group                                                                           | Adopt as the continuation of an approved construction; flag as unread                               |
| G6d  | An ascent of seven or more notes: Podatus columns, a Punctum before the last Podatus when odd | D     | None. No such ascent exists in 1.46 million transcribed elements                                                                                                          | Fallback class. The pattern is kept only so that longer ascents continue the approved five-note one |
| G7   | Up one, down one: Torculus                                                                    | B     | Print: four passages                                                                                                                                                      | Adopt                                                                                               |
| G8   | Up one, down one, up again: Punctum, Porrectus                                                | B     | Print: two passages. ADR 0025                                                                                                                                             | Adopt                                                                                               |
| G9   | An even ascent that falls two or more notes: Podatus columns, diamond tail                    | B     | Print: five passages. ADR 0023                                                                                                                                            | Adopt                                                                                               |
| G10  | An odd ascent that falls two or more notes: Podatus columns, then stemmed head and diamonds   | C     | Vatican print: two passages; Vatican and Liber transcriptions overwhelmingly. Dominican print (one low-confidence reading) and transcriptions: Punctum, Podatus, diamonds | Adopt the Vatican and Solesmes form. Document the Dominican form as an alternative                  |
| G11a | Down, up to the starting pitch, then two or more down: Porrectus, diamond tail                | C     | Print: VA-5 (Vatican), OP-1 (Dominican), SL-1 (low confidence). Vatican transcriptions split 171 to 150 with Clivis and Climacus                                          | Provisional. Fallback until reviewed: Clivis and Climacus, by G4 and G3                             |
| G11b | Down, up to another pitch, then two or more down: Clivis, then stemmed head and diamonds      | C     | Print: VA-3. Vatican transcriptions 127 to 8. Dominican transcriptions prefer the Porrectus                                                                               | Adopt. It is what G4 and G3 give with no further rule                                               |
| G12  | Four ascending notes, then one down: Podatus, Torculus                                        | D     | Print: VA-2. 143 of 173 transcriptions; 26 are written unseparated and 4 otherwise                                                                                        | Provisional. Fallback until reviewed                                                                |
| G13  | Down, up, down, up: Clivis, Porrectus                                                         | D     | Print: VA-6 only                                                                                                                                                          | Provisional. Fallback until reviewed                                                                |
| –    | Five or more ascending notes, then one down                                                   | F     | None found                                                                                                                                                                | Fallback                                                                                            |
| –    | Three ascending notes and one down, inside a longer group                                     | F     | None read. As a whole group it is the Scandicus flexus (G0): Podatus, Clivis                                                                                              | Fallback, which gives the same Podatus and Clivis                                                   |
| –    | Down, up, down, not turning up again, inside a longer group                                   | F     | None read. As a whole group it is the Porrectus flexus (G0)                                                                                                               | Fallback                                                                                            |

Rule G2 of the research (an authored virga or quilisma is its own part)
is not in the table: it concerns authored forms, which the first version
does not allow in unnamed groups (section 4.3).

### 2.4 What the table does and does not claim

- **The earlier constructions are not shown to be illegitimate.** The
  research first drew a longer ascent that falls one note as a staircase
  and a Clivis, and an embedded down–up–down as a Porrectus flexus. One
  print example each shows another construction. That shows the earlier
  rules cannot be assumed correct. It does not show that no source draws
  them. They stay recorded as unconfirmed alternatives.
- **Extrapolations are still present**, and are marked: G6c, G6d, the
  three fallback rows, and every rule applied at lengths or intervals
  beyond those read. In particular the place of the single Punctum in a
  long odd ascent is a guess with no source.
- **Edition-dependent rules are conventions.** The defaults follow the
  Vatican and Solesmes books, as the project’s notation does. The
  alternatives are documented in the table. No per-document or
  per-edition switch is proposed.
- **G0 disagrees with the Vatican print in one known place.** Three
  ascending notes at intervals (1,2) are a Punctum and a Podatus in the
  1908 Graduale; ChantPad’s approved figure is the fitted Scandicus.
  Owner decision 7 keeps the approved figure. The consequence is a
  visible seam: the same three notes are fitted as a whole group and
  Punctum plus Podatus inside a longer one (G6b).

The effect of each choice on the research corpus is in the generated
[disposition table](results/evaluation.md#dispositions-of-the-less-certain-rules-given-cuts-and-forms).
With G11a, G12 and G13 all in force, 19 of 22 examples are reproduced
exactly; with G12 and G13 on the fallback, 17; with G11a on it as well, 14. The corpus is small and
three of those examples are the ones the rules were written from, so the
table shows what each choice changes, not which is right.

### 2.5 The fallback

The fallback must be deterministic, total and plain. Proposed
definition, for a stretch that no adopted rule covers, read left to
right:

1. two ascending notes are a Podatus;
2. otherwise two descending notes are a Clivis;
3. otherwise the note is a Punctum.

It never produces an oblique stroke, a diamond, a fitted shape or a
quilisma. Its parts are joined by the plain general junctions of
section 3. It makes no claim to be what a source prints; it is chosen so
that every note is legible at its pitch and nothing is invented.

A group drawn partly by the fallback is not marked in the score. Whether
the editor should indicate it somewhere is an open UX question.

### 2.6 Stability of the defaults

Nothing about a construction is stored, so a change to a default redraws
existing documents (ADR 0029, “Engraving stability”). Proposed policy:

- An adopted rule changes only by an owner decision, with evidence.
- Promoting a provisional rule changes the look of groups the fallback
  drew. That is accepted, because the fallback is explicitly a
  placeholder.
- Changing or withdrawing an adopted rule would redraw documents that
  relied on it. The version-aware mechanism ADR 0029 anticipates does not
  exist and is not proposed now. The safer course is to adopt few rules
  first, which is what the dispositions above do.

## 3. Junctions and geometry

### 3.1 What exists

Seven junctions, each the placement, pointer-ownership and obstacle rule
of one current figure, moved unchanged in CN-4. Five compute from the
whole neume: `leftX`, the first pitch, or a count of four pitches. Under
ADR 0030 decision 3 they are not to be merged or reused outside their
pair without proven equivalence.

### 3.2 Proposal: leave them, and add a general family

- The seven existing junctions stay as they are, byte for byte, and keep
  serving exactly the constructions of rule G0.
- Constructions of unnamed groups use a new, small, closed set of
  **general junctions**. A general junction reads only its neighbours: the
  built geometry of the preceding part (its ink bounds, its last note,
  that note’s pitch), the part to place, and the staff reference. It never
  reads `leftX`, the group’s first pitch or the group’s length.
- Merging a general junction with the existing one it descends from is a
  later, optional step, allowed only with the equivalence evidence of
  section 3.6.

This keeps the proof for existing geometry trivial: the approved code
path is not touched. The cost is two families side by side.

### 3.3 The general junctions

Each restates the arithmetic of an existing junction in the frame of the
preceding part. The research harness draws with these; the drawings are
the evidence that they read like the print, and none has had visual
review.

| General junction | Placement                                                                                                                         | Descends from                       | Used for                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------ |
| adjacent column  | The part starts at the right edge of the preceding part’s ink                                                                     | `staircase-column`, `flexus-column` | Podatus to Podatus, Podatus to Torculus, Podatus or Clivis to Climacus, Punctum to Podatus |
| unison gap       | The preceding ink’s right edge plus the 6-unit clear gap of repeated heads                                                        | `repeated-head`                     | Any part that begins on the pitch the preceding part ended on                              |
| diamond tail     | Detached diamonds in the frame of the preceding part’s last column; the first gap follows the interval from that part’s last note | `subpunctis-tail`                   | A tail after a Podatus or after a Porrectus                                                |
| after diamonds   | The last diamond’s centre, plus its half-width and the 6-unit optical gap                                                         | `resupinus-gap`                     | Any square part after a tail or a Climacus                                                 |
| rising Porrectus | The Porrectus one column on, its left stem lengthened to the underside of the preceding head                                      | `resupinus-stem`                    | A Porrectus after any square part that ends below the stroke’s first note                  |

### 3.4 The newly required pairs

| Pair                         | Example    | Junction         | Status in the experiment                                                                        |
| ---------------------------- | ---------- | ---------------- | ----------------------------------------------------------------------------------------------- |
| Podatus, then Torculus       | VA-2       | adjacent column  | Reads like the print                                                                            |
| Clivis, then Porrectus       | VA-6       | rising Porrectus | Collided at first. See below                                                                    |
| Clivis, then Climacus        | VA-3       | adjacent column  | Drawn in the reference row; the Climacus stem runs beside the Clivis’s lower head. Needs review |
| Podatus, then Climacus       | VA-4       | adjacent column  | Reads like the print                                                                            |
| Porrectus, then diamonds     | VA-5, OP-1 | diamond tail     | Reads like the print                                                                            |
| A square note after diamonds | VA-5       | after diamonds   | Reads like the print                                                                            |

**The Clivis-to-Porrectus collision.** In the first experiment the
Porrectus was placed by the plain column rule, with its ordinary left
stem. The stem ran down through the corner of the Clivis’s lower head. In
the print the stroke rises directly from that head and no separate stem
is visible. The existing Torculus resupinus has the same situation: a
Porrectus after a lower Punctum, with the stem lengthened to the
Punctum’s underside (`resupinus-stem`). Applying that rule whenever the
preceding part ends below the stroke’s first note, not only after a
Punctum, removes the collision
([comparison](comparisons/clivis-porrectus.png)). With a Punctum before
it, the rule is `resupinus-stem` exactly. This was tried in the research
harness only; it also changed the harness drawings of a quilisma followed
by a Porrectus (PN-3, PN-11, SL-1), which the print joins the same way.

Not solved here: a Porrectus after a part that ends _above_ its first
note without a unison, which no example shows, and every pair’s exact
distances.

### 3.5 What each general junction must define

A junction is complete only when it states all of the following. The
exhaustive switches of ADR 0030 enforce the last.

- **Placement and ink.** As in the table. The part’s own ink comes from
  its unchanged builder. The one builder change needed is the Climacus’s
  limit of four diamonds: its spacing function already handles more, and
  for up to four diamonds the output must stay identical.
- **Hit targets and pointer ownership.** Every note keeps a target. The
  general rule is a vertical boundary at the junction: the preceding
  part’s targets are clipped on the right and the joined part’s on the
  left, as `flexus-column` and `resupinus-stem` do today. Exceptions
  follow their ancestors: the diamond tail’s boundary is halfway between
  the column edge and the first diamond; the unison gap gives each head
  its 18-unit band; the rising Porrectus clips only the stroke’s first
  target. Targets of one group must not overlap, and a part’s internal
  split is kept.
- **Obstacles.** Vertical-episema obstacles come from the construction
  (CN-4d): every head, and a shaft for each join. Each general junction
  declares its shafts. The rising Porrectus owns its lengthened stem, as
  `resupinus-stem` does. Obstacles are conservative stand-ins, not ink.
- **Lyric anchor.** An unnamed group’s construction uses the `first-part`
  rule: the anchor of its first part. `centre-of-heads` stays specific to
  the repeated-note figures. Syllables still anchor on the group ID
  (ADR 0008), so nothing in lyric layout changes.
- **Ledger lines.** These are derived after the body, per note, from each
  note’s pitch and head column, and merged into runs. They do not depend
  on the figure or the junction. A long group needs no new rule; what
  needs checking is that merged runs across many parts look right.
- **Bounds and advance.** The union of the parts’ ink, as today.

### 3.6 Keeping approved geometry exactly equivalent

- **Unchanged path.** Named figures resolve and draw through the existing
  resolver, builders and seven junctions. The geometry baseline and the
  supplemental pins must stay byte-identical, with no regeneration. This
  is the primary evidence and it is cheap, because that code is not
  edited.
- **The Climacus builder.** Lifting the diamond limit must leave every
  Climacus of up to four diamonds identical, shown by the same baseline
  and pins.
- **Construction-level evidence.** A test that resolution of every valid
  named figure, authored variants included, returns exactly the
  construction it returns today (the CN-4 inventory), so that the new
  rules cannot capture a figure.
- **Reduction evidence.** For each general junction, a test that on the
  inputs of the junction it descends from it yields the same placement,
  targets and obstacles. This documents that a later merge would be
  safe. It is not a reason to merge.
- **New constructions have no baseline.** Each new part pair needs its
  own pins, an inventory over enumerated contours, and a print comparison
  for visual review. A derived description of the parts (for example
  “podatus + torculus”) can label them in evidence. It is a diagnostic
  string, not a profile name to curate and not a taxonomy.

## 4. Authored appearance and accidentals

Principle: authored information is preserved. Where the first version
cannot draw a mark in a position, the edit that would put it there is
rejected with a reason. Nothing is dropped and nothing is drawn in a
guessed place.

### 4.1 Episemata

- **Today.** A horizontal and a vertical episema may be set on any note of
  any figure; validity checks only their values. Vertical placement is
  derived (ADR 0020) from heads and obstacle shafts, with a few rules
  keyed by kind: the Clivis first-note rule, the left-of-ink fallback, a
  Podatus case.
- **Evidence.** The Liber prints a vertical episema under the first
  diamond of a tail, inside an element (PN-12). Rhythmic signs are a
  Solesmes layer: frequent inside long elements in the Liber
  transcriptions, absent from the Vatican and Dominican books.
- **First version.** Both episemata are allowed on any note of an unnamed
  group. Placement uses the derived rule with the construction’s
  obstacles. The kind-keyed refinements apply where the note’s part is
  the element they were written for; elsewhere the general
  under-note-then-above rule applies. This needs visual review on real
  cases before release.

### 4.2 Mora

- **Today.** Allowed positions are a table by kind and note count. Every
  four- and five-note figure allows “none” or “final note”.
- **Evidence.** The Liber prints a mora after the last diamond of an
  element and after the last note of a member (PN-12), and after an
  isolated virga (PN-9). With a group as one element, each of these is
  the final note of a group.
- **First version.** An unnamed group allows a mora on its final note
  only, continuing the approved longer figures. Named figures keep their
  tables. An edit that would leave a mora on a non-final note of an
  unnamed group is rejected.
- **Deferred.** A mora on an interior note, and “final two”. No example
  was read that needs them once groups are elements.

### 4.3 Authored forms and square versus diamond

- **Today.** Virga and inclinatum only on a one-note group; quilisma only
  as the first note of a Podatus or the middle note of a three-note
  Scandicus.
- **Evidence.** An isolated virga is its own element in print, which a
  one-note group already expresses. A quilisma inside a longer element is
  printed joined to a Porrectus or a Torculus (PN-3, PN-11, SL-1); no
  existing builder draws a standalone quilisma head. A stem can
  distinguish two constructions of the same notes (VA-3). A square can
  stand where the default is a diamond (BD-1-alt).
- **First version.** Forms stay limited to the figures that allow them
  today. An unnamed group carries no form. An edit that would leave a
  form in an unnamed group is rejected. Diamonds are derived.
- **Deferred to CN-6.** Forms on notes of unnamed groups, a standalone
  quilisma head, an explicit square or diamond, a stem that selects the
  Clivis and Climacus construction, and any choice between alternative
  constructions.

This is the most restrictive part of the proposal. A quilismatic Podatus
cannot be extended by a note until CN-6. The alternative, accepting forms
anywhere and drawing an approximation, would put ink on the page that no
source supports.

### 4.4 Liquescence

- **Today.** A property of a two-note group (ADR 0027), drawn as three
  whole specialized constructions. A liquescent group rejects structural
  edits.
- **Evidence.** The one liquescent shape read (PN-1) is a separate
  element after a cut, which a two-note group expresses. None was read
  at the end of a longer element.
- **First version.** Unchanged. Liquescence remains valid only on a
  Podatus or Clivis group.
- **Deferred.** Liquescence on the last part of a longer group. The
  evidence is insufficient to design it.

### 4.5 Accidentals and their scope

- **Today** (ADR 0021). A sign belongs to a note and is drawn before the
  group containing it, or above a note of an earlier group. One sign per
  B register per group. Effective pitch resets at word boundaries.
- **Evidence.** A flat is printed between two elements of one syllable,
  before the element whose first note it alters (VA-5). With a group as
  one element this is exactly the default placement. An accidental inside
  an element is encoded 551 times in the transcriptions and was not
  checked in print.
- **First version.** ADR 0021 unchanged. In a long group the sign stands
  before the whole group, however far in the altered note is. The guards
  on split and merge already protect what a sign means.
- **Limits that longer groups make more visible**, both already recorded
  by ADR 0021: one sign per register per group, so two B’s of one group
  cannot be altered differently; and no sign inside a group. A user who
  needs either can split the group at that point, which is also what the
  one print example shows.
- **Deferred.** A sign inside a group, until an example is read in print.

### 4.6 What goes where

| Capability                                 | CN-5B | CN-6 or later                                  |
| ------------------------------------------ | ----- | ---------------------------------------------- |
| Episemata on any note of an unnamed group  | Yes   |                                                |
| Mora on the final note of an unnamed group | Yes   | Other positions                                |
| Forms in named figures, as today           | Yes   | Forms in unnamed groups; standalone quilisma   |
| Derived diamonds                           | Yes   | Explicit square or diamond; stem overrides     |
| Liquescence on two-note groups, as today   | Yes   | On longer groups                               |
| Accidentals before a group, as today       | Yes   | Inside a group                                 |
| One default construction per group         | Yes   | Alternative constructions; edition conventions |
| Authored boundaries by split and merge     | Yes   | Authored cut sizes                             |

## 5. Layout and wrapping

### 5.1 Today

A group is the atom of wrapping (ADRs 0010, 0026, 0028). A system that
cannot take the next group closes, and the group is placed on a new one.
A unit that does not fit an empty system is placed anyway and occupies
that system alone, so that later material makes progress (“isolated
oversized progress”). Nothing is hidden or dropped.

### 5.2 How wide groups will get

- As elements, groups are short. The longest read in print have six
  notes, the structure document illustrates ten, and 2.8% of transcribed
  elements exceed five notes.
- As entered, they can be long. Entry never starts a group on its own, so
  an uncut melisma is one group until the user splits it. In the research
  harness the 32-note Benedicamus melisma, uncut, is roughly 400 units
  wide, most of a system’s roughly 600; longer uncut input exceeds one.

So oversized groups are an ordinary intermediate state of editing, not
only a pathological input. They must stay usable, though they need not
look finished.

### 5.3 Proposal

**First version: the group stays atomic.** ADRs 0010, 0026 and 0028 are
unchanged. A group wider than a system follows the existing
isolated-oversize behaviour. CN-5B must verify on long groups that the
overflowing system stays visible, reachable and editable; that is an
obligation of this proposal, not something it has tested.

**Designed, not adopted: derived breaks at part boundaries.**

- **Candidates.** A break may fall only between two parts, never inside
  one. Preferred candidates are joins with clear space: a unison gap, and
  after diamonds. A join where ink touches (adjacent column, rising
  Porrectus) is a last resort, and a diamond tail never separates from
  the part it descends from.
- **Derived, never stored.** A break is layout, like a system break. It
  is not a group boundary and must not become one: after reflow at
  another width the same group may be whole again.
- **No legal break fits.** The fragment that still does not fit follows
  isolated-oversize behaviour, as a whole group does today.
- **Fragment identity.** Fragments are pieces of one group’s geometry.
  The group ID and every note ID are unchanged. Hit testing still
  resolves to note IDs. Selection bounds become one rectangle per
  fragment. The lyric anchor stays on the first fragment. A custos at the
  break would follow the existing end-of-system rule.
- **Playback** reads notes in score order and is unaffected in either
  version.

No source read shows an element broken across systems, so a break inside
a group is a practical measure, not a notational one. That, and the work
on selection, accidentals and lyric continuation it implies, is why it is
not proposed for the first version.

### 5.4 Resource limits

A technical limit on notes per group is proposed, enforced at the
persistence boundary and in commands, with its own rejection. It bounds
the cost of a malformed or hostile document. It is not a musical rule and
must be set well above any attested element; the longest transcribed
element has 40 notes. The value is an owner decision; 255 is suggested.
The existing 1 MiB document limit already bounds the total.

Resolution is linear in the group’s length, and the research enumeration
of 19,531 groups with drawing runs in about three seconds, so no
performance design is needed.

## 6. Persistence

### 6.1 Is a new version necessary?

Yes, for any document that contains an unnamed group. A native v10 neume
record requires a `kind` from the closed list and a note tuple of that
kind’s shape, and the reader rejects a kind that is not the figure of its
notes. An unnamed group has no kind to write, and a long group has no
tuple shape.

### 6.2 Reading

Every v1 to v10 reader is unchanged. A v10 document is read as today:
each record is checked against its stored kind and becomes a kind-less
group. Because every group in such a document is a named figure, it takes
the unchanged resolution path and is drawn as before. No migration is
needed and none is proposed.

### 6.3 A proposed v11, in outline

Not a schema, and not to be implemented from this document:

- A group record holds an ID, a non-empty note list and optional
  liquescence. It holds no kind, which follows ADR 0029’s preferred
  direction of removing the derived kind from files.
- Notes are as in v10.
- Never stored: constructions, parts, profiles, rule names, breaks,
  whether the fallback was used, cut sizes.
- The reader validates each group with the proposed `validateGroup` and
  applies the technical limit.

Two writer policies are possible:

| Policy                                                 | For                                             | Against                                                                                       |
| ------------------------------------------------------ | ----------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Always write v11                                       | One writer, as every earlier version step did   | Every saved document stops loading in older builds, including documents with no unnamed group |
| Write v10 when every group is a named figure, else v11 | Old builds keep reading what they can represent | Two writers to keep exact; the version of a file changes with its content                     |

The first is recommended, for consistency with ADR 0016 and the history
of versions 1 to 10. It is an owner decision.

The musical-passage clipboard holds kind-less candidates already and is
not a file format; CN-5B must check that its validation follows the same
`validateGroup`.

## 7. Compatibility and verification obligations

What an implementation must demonstrate. None of this is done here.

**Existing documents and geometry**

- The geometry baseline and supplemental pins are byte-identical, with no
  regeneration.
- Every valid named figure, with its authored variants, resolves to the
  construction it has today.
- Every v1 to v10 fixture loads to the same document and the same layout.
- Every command outcome that is accepted today is unchanged, shown by a
  differential over the existing vocabulary. New behaviour appears only
  where today’s result is a rejection for contour or length.

**New groups**

- Validity, classification and resolution are separate and tested
  separately. Resolution is total over valid groups, flat, covering,
  deterministic and transposition-invariant, over an enumeration of
  contours as in the research.
- Each adopted rule cites its evidence; each provisional rule is absent
  from the defaults until its review is recorded.
- Each general junction has its definition (section 3.5), reduction
  evidence, pins, and a print comparison reviewed by eye.
- Targets of one group do not overlap and every note has one.
- Marks: every rejection that protects a mark is tested, and no command
  drops or moves one.
- Long groups: layout terminates, an oversized group stays reachable, and
  ledger runs are correct across many parts.
- Accessibility: unnamed groups and their notes have names.
- Playback order is unchanged.

**Process**

- No existing pin is regenerated and no timeout is raised to pass.
- Browser-level tests cover continuous entry past five notes, split and
  merge of unnamed groups, and undo and redo of each.

## 8. Recommended scope of the first release

The smallest release in which continuous pitch-first entry is usable:

**In**

- The open-ended group type; validity without a figure.
- Note entry that appends without contour or length rejections, with
  explicit new-group gestures as today.
- Insert, delete, split and merge over any contour.
- Resolution: G0, the adopted rules, and the fallback. Provisional rules
  only if their review is recorded before implementation.
- The five general junctions, with their evidence, and the Climacus
  diamond limit lifted.
- Episemata on any note and a mora on the final note of an unnamed group.
- Native v11 for writing; v1 to v10 reading unchanged.
- Whole-group wrapping, with oversized groups verified usable.
- Generic accessible names.

**Out, deferred to CN-6 or later**

- Forms, explicit square or diamond and stem choices in unnamed groups;
  the standalone quilisma head.
- Alternative constructions and edition conventions.
- Liquescence on longer groups; accidentals inside a group.
- Authored cut sizes.
- Breaking a group across systems.
- GABC import and export.

This scope is a recommendation for the owner. How CN-5B is divided into
steps, and in what order, is for its own plan.

## 9. Uncertainties and owner decisions

### Decisions needed

1. **Accept, amend or reject ADR 0031.**
2. **The rule dispositions** (section 2.3), in particular:
   - G10: adopt the Vatican and Solesmes form as the default?
   - G11a, G12, G13: provisional as proposed, adopted outright, or left
     on the fallback?
   - G6c: accept as a continuation of ADR 0024 without a print reading?
3. **The fallback definition** (section 2.5), and whether a group drawn
   by it should be indicated to the user.
4. **Forms in unnamed groups**: rejected in the first version as
   proposed, or accepted earlier with a limited drawing?
5. **Mora**: final note only on unnamed groups, as proposed?
6. **The Torculus and Porrectus deletion rule** (section 1.4): keep the
   existing rejection?
7. **Two junction families** (section 3.2), or an attempt to generalize
   the existing ones in place with a full equivalence proof?
8. **Wrapping**: atomic groups in the first version, as proposed?
9. **The technical limit** on notes per group, and its value.
10. **Writer policy** for v11 (section 6.3).
11. **Who performs the musical review** of the provisional rules and of
    the new junction drawings, and against which books.

### Uncertainties that remain

- The corpus is 22 examples. The second tradition is two low-resolution
  readings. Transcription counts were not checked in print.
- No print geometry was measured. Every distance in section 3 restates
  production arithmetic and is unreviewed outside its original figure.
- Whether existing group boundaries that were forced by the five-note
  limit should be offered for merging is not addressed. They are
  preserved, and they are drawn as they are today.
- The isolated-oversize behaviour was read in code, not exercised with a
  long group.
- Episema placement on unnamed groups is specified by rule, not tried.
- Whether three ascending notes at (1,2) should stay fitted as a whole
  group while being Punctum and Podatus inside a longer one.
- Whether an accidental can stand inside an element in the printed
  books.
