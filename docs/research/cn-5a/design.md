# CN-5A.3 design proposal: open-ended note groups

Status: **accepted design** (owner, 2026-12-19, PR #194 at `22e95e1`),
with [ADR 0031](../../adrs/0031-open-ended-note-groups-as-neumatic-elements.md).
Not implemented. Design only: no production code, native format, geometry
pin or test timeout changes with it. It does not start CN-5B or fix its
implementation plan. Rules G11a, G12 and G13 remain provisional and
withheld. Where the text below says “proposed”, read it as the accepted
design.

It accompanies
[ADR 0031](../../adrs/0031-open-ended-note-groups-as-neumatic-elements.md),
which states the decisions. This document gives the detail, the evidence
and the open points. The evidence is the merged
[CN-5A research](README.md) (PR #193) and a reading of the code at
`9b8c8a0`.

The first revision (`91382aa`) was reviewed and its architecture accepted
in principle. This revision records the owner decisions made at that
review ([section 9](#9-uncertainties-and-owner-decisions)), makes the
grammar a deterministic contract, strengthens the verification
obligations, and adds a
[musical review appendix](musical-review.md) for the choices still open.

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
group** is a valid group whose notes form none of them. A rule’s
**evidence class** says what supports it; its **release disposition** says
what the first release does with it. The two are separate
([section 2.2](#22-evidence-class-and-release-disposition)).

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

| Command                   | Today                                                                                                                                       | Proposed                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Insert a note in a group  | Rejects `unsupported-contour`, and any result over five notes                                                                               | Accepts any contour and length. Other rejections unchanged                                              |
| Delete a note             | Rejects when the survivors have no figure, or would turn a directional figure into a repeated-note one; removes the group when none survive | Accepts any surviving contour, repeated notes included. Outcomes for cases accepted today are unchanged |
| Split a group             | Rejects when either part has no figure                                                                                                      | Accepts any non-empty parts                                                                             |
| Merge two adjacent groups | Rejects when the result has no figure or exceeds five notes                                                                                 | Accepts. Still rejects across a syllable, division or clef anchor on the right group                    |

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
- **Marks on surviving notes are never moved and never dropped.** An
  edit whose result would carry a mark where the first version does not
  support it is rejected with `authored-notation` and changes nothing.
  Deleting a note deliberately deletes what belongs to that note
  ([section 4](#4-authored-appearance-and-accidentals)).

**The directional-to-repeated deletion rejection is removed** (owner
decision 7). Today `normalizeNeumeAfterNoteDeletion` rejects a deletion
whose survivors form a repeated-note figure when the group was not one
before. In practice that is the middle note of a Torculus or Porrectus
with equal outer notes. ADR 0022 kept that rejection (“Existing
Torculus/Porrectus equal-outer-note deletion stays”). Proposed contract:

- The deletion succeeds when the surviving notes are a valid group and
  every other invariant holds. The two equal survivors are a valid group;
  their derived figure is the Bistropha. The group keeps its ID and the
  survivors keep their IDs, order and marks.
- It is still rejected, unchanged, when a surviving note carries a mark
  the result does not allow. A Torculus with a mora on its last note is
  the case: the Bistropha allows no mora (ADR 0022), and the mora is not
  dropped to make the deletion succeed.
- Every deletion that succeeds today gives the same result as today. Only
  this one rejection becomes a success.

This amends one clause of ADR 0022 and nothing else in it; ADR 0031 says
so, and the amendment took effect when ADR 0031 was accepted. The
structural commands already allow repeated-note results (CN-2 decision
D1), so this removes an inconsistency between them and deletion.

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

### 2.2 Evidence class and release disposition

Each rule has two independent attributes.

**Evidence class** says what supports the construction. It does not
change with a release decision.

- **A. Existing approved construction.** Already in production.
- **B. Source-supported generalization.** Read in print in more than one
  passage, no print example against it.
- **C. Edition-dependent convention.** Read in print; another print, or
  the transcriptions, show a different construction of the same notes.
- **D. Weakly supported.** One print example, or an extension of a
  supported or approved construction beyond what was read.
- **N. No source.** Nothing read; the construction exists so that
  resolution is total.

“Print” counts passages read on a page image in the research corpus.
Transcription counts are from GregoBase encodings and were not checked in
print ([how they may be used](corpus.md#corpus-extension)).

**Release disposition** says what the first release does.

- **Adopt.** A default of the first release.
- **Continuation.** Also a default, adopted without a source because it
  continues an approved construction in the only consistent way. It is a
  specialized rule, not the plain fallback, and is documented as unread.
- **Provisional.** Proposed, not a default. Withheld until its musical
  review is recorded. The table says what its notes get meanwhile, which
  is either other adopted rules or the plain fallback.
- **Plain fallback.** Podatus, Clivis and Punctum only, in the two
  places the procedure names. No claim about any source.

A class does not imply a disposition. G10 is class C and adopted; G6c is
class D and a continuation; G12 is class D and provisional.

### 2.3 The resolution procedure

Resolution is a function of the group’s notes and authored appearance and
of nothing else. Equal groups resolve equally, whatever their editing
history.

**Step 1. Whole-group figures (G0).** If the whole group is a valid named
figure, authored variants included, it resolves exactly as
`resolveEngraving` resolves it today. This is the current resolver,
unchanged. G0 is tried on the whole group only: a run inside a longer
group is never looked up as a figure, because that is the longest-prefix
strategy the research rejected.

**Step 2. Every other group** is read left to right with a cursor. The
rules use only the direction of each step, up, down or the same pitch,
with one exception noted at row 4b. No rule has an interval condition:
the interval between two notes affects only the geometry inside a part
and at a junction.

At the cursor, on note _i_:

- _u_ is the number of consecutive ascending steps starting at _i_;
- the **apex** is note _i_ + _u_;
- _d_ is the number of consecutive descending steps starting at the apex.

A repeated pitch, or the end of the group, ends a run. Exactly one row of
the table applies. Its parts are emitted, the cursor moves past the notes
it consumed, and the procedure repeats until no note is left. Rows are
listed in order of precedence, though their conditions do not overlap.

| Row | Condition at the cursor                                                                | Parts emitted                                                                                            | Notes consumed | Rule               |
| --- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------- | ------------------ |
| 1   | _u_ = 0, _d_ = 0                                                                       | Punctum                                                                                                  | 1              | G1                 |
| 2   | _u_ = 0, _d_ ≥ 2                                                                       | Stemmed head and _d_ diamonds                                                                            | _d_ + 1        | G3                 |
| 3   | _u_ = 0, _d_ = 1, and the third note is not higher than the second                     | Clivis                                                                                                   | 2              | G4                 |
| 4   | _u_ = 0, _d_ = 1, and the third note is higher; _t_ = descending steps after the third |                                                                                                          |                |                    |
| 4a  | _t_ = 0                                                                                | Porrectus                                                                                                | 3              | G5                 |
| 4b  | _t_ ≥ 2, the third note has the pitch of the first, and G11a is in force               | Porrectus and _t_ diamonds                                                                               | 3 + _t_        | G11a               |
| 4c  | _t_ ≥ 2 otherwise                                                                      | Clivis. The third note is read next and starts a descent by row 2                                        | 2              | G4, then G3 (G11b) |
| 4d  | _t_ = 1, the fifth note is higher than the fourth, and G13 is in force                 | Clivis. The third note is read next, again by row 4                                                      | 2              | G13                |
| 4e  | _t_ = 1 otherwise                                                                      | Clivis, Clivis                                                                                           | 4              | Plain fallback     |
| 5   | _u_ ≥ 1, _d_ = 0: an ascent of _n_ = _u_ + 1 notes                                     | The ascent pattern below                                                                                 | _n_            | G6                 |
| 6   | _u_ = 1, _d_ = 1, and the fourth note is higher than the third                         | Punctum. The second note is read next, by row 4                                                          | 1              | G8                 |
| 7   | _u_ = 1, _d_ = 1 otherwise                                                             | Torculus                                                                                                 | 3              | G7                 |
| 8   | _u_ = 3, _d_ = 1, and G12 is in force                                                  | Podatus, Torculus                                                                                        | 5              | G12                |
| 9   | _u_ ≥ 2, _d_ = 1 otherwise                                                             | The first _u_ notes by the ascent pattern for _u_ notes, then a Clivis on the apex and the note after it | _u_ + 2        | Plain fallback     |
| 10  | _u_ ≥ 1, _d_ ≥ 2, _u_ odd                                                              | (_u_ + 1) / 2 Podatus, then _d_ diamonds                                                                 | _u_ + 1 + _d_  | G9                 |
| 11  | _u_ ≥ 1, _d_ ≥ 2, _u_ even                                                             | _u_ / 2 Podatus, then a stemmed head on the apex and _d_ diamonds                                        | _u_ + 1 + _d_  | G10                |

**The ascent pattern** for _n_ ascending notes, used by rows 5 and 9:

| _n_        | Parts                                        | Rule               |
| ---------- | -------------------------------------------- | ------------------ |
| 2, 4, 6, … | _n_ / 2 Podatus                              | G6a                |
| 3          | Punctum, Podatus                             | G6b                |
| 5          | Podatus, Punctum, Podatus                    | G6c (continuation) |
| 7, 9, …    | (_n_ − 3) / 2 Podatus, then Punctum, Podatus | G6d (continuation) |

**In the first release** G11a, G12 and G13 are not in force, so rows 4b,
4d and 8 never apply and their notes go to rows 4c, 4e and 9.

Properties the procedure has by construction, and which an implementation
must show ([section 7](#7-compatibility-and-verification-obligations)):

- **Total.** The conditions cover every pair (_u_, _d_): with _u_ = 0,
  rows 1 to 4; with _u_ ≥ 1, row 5 for _d_ = 0, rows 6 to 9 for _d_ = 1,
  rows 10 and 11 for _d_ ≥ 2.
- **Terminating and covering.** Every row consumes at least one note and
  emits parts over exactly the notes it consumes.
- **Flat.** Parts are never nested.
- **Deterministic and transposition-invariant.** Only directions and one
  pitch equality are read.
- **No descending join.** No part starts below the last note of the part
  before it, except a diamond tail. Rows 6 and 4d exist for this: they
  defer the Porrectus until it is known that no descent follows it. The
  research harness confirms it over 19,531 short contours and 2,801
  wide-interval ones ([junction inventory](results/junctions.md)). The
  first revision of this proposal did not have the property; the
  inventory found a Porrectus followed by a lower part, a join no
  junction was designed for.

### 2.4 The rule table

| Rule | Construction                                                                                  | Evidence class | Evidence                                                                                                                                                                  | Release disposition                                                                                                          |
| ---- | --------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| G0   | A whole group that is a valid named figure keeps its approved construction, variants included | A              | ADRs 0019, 0022–0025, 0027, 0030                                                                                                                                          | Adopt. Fixed by owner decision                                                                                               |
| G1   | A repeated pitch starts a new part, close, with no cut                                        | B              | Print: four passages. Gregorio does the same                                                                                                                              | Adopt                                                                                                                        |
| G3   | A descent of three or more notes: stemmed head and diamonds                                   | B              | Print: four passages. The existing Climacus                                                                                                                               | Adopt. Needs the Climacus builder’s four-diamond limit lifted (section 3.6)                                                  |
| G4   | Two descending notes: Clivis                                                                  | B              | Print throughout                                                                                                                                                          | Adopt                                                                                                                        |
| G5   | Down and up again, with no descent after: Porrectus                                           | B              | Print: four passages                                                                                                                                                      | Adopt                                                                                                                        |
| G6a  | An ascent of two, four or six notes: Podatus columns                                          | B              | Print: VA-1 (six). ADR 0024 (four)                                                                                                                                        | Adopt. Beyond six notes it is an extension, class D                                                                          |
| G6b  | An ascent of three notes inside a longer group: Punctum, Podatus                              | B              | Print: `g` `hi`, `e` `fh`                                                                                                                                                 | Adopt                                                                                                                        |
| G6c  | An ascent of five notes inside a longer group: Podatus, Punctum, Podatus                      | D              | None read inside a longer group. ADR 0024’s approved five-note figure, after Mocquereau’s Fig. 34, has this construction as a whole group                                 | Continuation of our approved construction. Not a historically confirmed generalization                                       |
| G6d  | An ascent of seven or more odd notes: Podatus columns, a Punctum before the last Podatus      | N              | None. No such ascent exists in 1.46 million transcribed elements                                                                                                          | Continuation of G6c, so that one pattern serves every odd ascent                                                             |
| G7   | Up one, down one, not turning up again: Torculus                                              | B              | Print: four passages                                                                                                                                                      | Adopt                                                                                                                        |
| G8   | Up one, down one, up again: a Punctum, then the rest by row 4                                 | B, in part     | Print: two passages of Punctum and Porrectus, and ADR 0025. Nothing read where a descent follows the Porrectus                                                            | Adopt. With no descent after it the result is Punctum, Porrectus. Otherwise what follows the Punctum is whatever row 4 gives |
| G9   | An even ascent that falls two or more notes: Podatus columns, diamond tail                    | B              | Print: five passages. ADR 0023                                                                                                                                            | Adopt                                                                                                                        |
| G10  | An odd ascent that falls two or more notes: Podatus columns, then stemmed head and diamonds   | C              | Vatican print: two passages; Vatican and Liber transcriptions overwhelmingly. Dominican print (one low-confidence reading) and transcriptions: Punctum, Podatus, diamonds | Adopt the Vatican and Solesmes convention (owner decision). The Dominican form is documented, not drawn                      |
| G11a | Down, up to the starting pitch, then two or more down: Porrectus, diamond tail                | C              | Print: VA-5 (Vatican), OP-1 (Dominican), SL-1 (low confidence). Vatican transcriptions split 171 to 150 with Clivis and Climacus                                          | Provisional. Meanwhile row 4c: Clivis, then stemmed head and diamonds. Those are adopted rules, not the plain fallback       |
| G11b | Down, up to another pitch, then two or more down: Clivis, then stemmed head and diamonds      | C              | Print: VA-3. Vatican transcriptions 127 to 8. Dominican transcriptions prefer the Porrectus                                                                               | Adopt. It is what G4 and G3 give with no further rule                                                                        |
| G12  | Four ascending notes, then one down: Podatus, Torculus                                        | D              | Print: VA-2. 143 of 173 transcriptions; 26 are written unseparated and 4 otherwise                                                                                        | Provisional. Meanwhile the plain fallback, row 9: Punctum, Podatus, Clivis                                                   |
| G13  | Down, up, down, up: Clivis, then Porrectus when no descent follows                            | D              | Print: VA-6 only                                                                                                                                                          | Provisional. Meanwhile the plain fallback, row 4e: Clivis, Clivis                                                            |
| F‑9  | Three, or five or more, ascending notes and one down, inside a longer group (row 9)           | N              | None read. For three ascending notes the whole group is the Scandicus flexus (G0), which is also Podatus, Clivis                                                          | Plain fallback                                                                                                               |
| F‑4e | Down, up, down, not turning up again, inside a longer group (row 4e)                          | N              | None read. As a whole group it is the Porrectus flexus (G0), drawn differently                                                                                            | Plain fallback                                                                                                               |

Rule G2 of the research (an authored virga or quilisma is its own part)
is not in the table: it concerns authored forms, which the first version
does not allow in unnamed groups (section 4.3).

### 2.5 Continuation, withheld rule and plain fallback are three things

The first revision used “fallback” for all three. They differ:

| Case                            | What is drawn                                                   | What it is                                                                                                             |
| ------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| G6c, G6d: long odd ascents      | Podatus columns with one Punctum before the last Podatus        | A **specialized conservative continuation**. Adopted, with its own pattern. Not the plain fallback                     |
| G11a withheld                   | Clivis, then stemmed head and diamonds                          | **Other adopted rules** (G4, G3). Diamonds and a stem appear because adopted rules produce them. Not a fallback        |
| G12 withheld; row 9 in general  | The ascent pattern for the notes before the apex, then a Clivis | The **plain fallback**. The ascent before the apex reuses the one ascent pattern, so no second rule for ascents exists |
| G13 withheld; row 4e in general | Clivis, Clivis                                                  | The **plain fallback**                                                                                                 |

The plain fallback is therefore not a generic procedure applied to
leftover notes. It is exactly rows 4e and 9. It produces only Podatus,
Clivis and Punctum: never an oblique stroke, a diamond, a fitted shape or
a quilisma. Its parts are joined by the general junctions of section 3.
It makes no claim to be what a source prints. It is chosen so that every
note is legible at its pitch and nothing is invented.

For the notes of G12 the plain fallback gives Punctum, Podatus, Clivis.
That is the construction the first research report extrapolated, and the
one print example (VA-2) shows another. It is the placeholder because it
is the plainest, not because it is believed to be right.

### 2.6 What the table does and does not claim

- **The earlier constructions are not shown to be illegitimate.** The
  research first drew a longer ascent that falls one note as a staircase
  and a Clivis, and an embedded down–up–down as a Porrectus flexus. One
  print example each shows another construction. That shows the earlier
  rules cannot be assumed correct. It does not show that no source draws
  them. They stay recorded as unconfirmed alternatives.
- **A provisional rule’s corpus matches are not validation.** G12 was
  written from VA-2 and G13 from VA-6; G11a’s condition was shaped by
  VA-3, VA-5 and OP-1. The corpus agrees with them because they were made
  to agree. The only independent test in the research is the held-out
  comparison, in which the grammar as first reviewed reproduced 5 of the
  8 examples it had not seen. The
  [disposition table](results/evaluation.md#dispositions-of-the-less-certain-rules-given-cuts-and-forms)
  shows what each rule changes on the corpus (19, 17 or 14 of 22 examples
  exact). It is not evidence that a rule is correct, and the first
  release takes the lowest of those figures knowingly.
- **Extensions beyond what was read are present**, and are marked: G6c,
  G6d, the part of G8 with a descent after the Porrectus, the two
  fallback rows, and every rule applied at a length or interval beyond
  those read. In particular the place of the single Punctum in a long odd
  ascent has no source.
- **Edition-dependent rules are conventions.** The defaults follow the
  Vatican and Solesmes books, as the project’s notation does. The
  alternatives are documented in the table and in the
  [review appendix](musical-review.md). No per-document or per-edition
  switch is proposed.
- **The G0 and G6b seam is accepted.** Three ascending notes are
  ChantPad’s fitted Scandicus as a whole group (G0) and a Punctum and a
  Podatus inside a longer group (G6b). The 1908 Graduale prints the
  second for intervals (1,2). The whole-group figure is approved
  engraving and stays; the seam is an accepted compatibility seam, not a
  reason to redraw existing figures (owner decision).

### 2.7 Diagnostics

The engraved score never marks a group, a part or a note as drawn by the
plain fallback or by a continuation (owner decision 4). Nothing about it
is stored.

For tests and development tooling the resolver may report, per part, the
rule that produced it. That report is derived, internal and not rendered.
Whether a user should ever be told that a construction is a placeholder
is deferred and is not part of the first release.

### 2.8 Stability of the defaults

Nothing about a construction is stored, so a change to a default redraws
existing documents (ADR 0029, “Engraving stability”). Proposed policy:

- An adopted rule or a continuation changes only by an owner decision,
  with evidence.
- Promoting a provisional rule changes the look of groups drawn by the
  plain fallback, and for G11a of groups drawn by G4 and G3. That is
  accepted and should be said in the release that does it.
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

### 3.2 Two families, temporarily

- The seven existing junctions stay as they are, byte for byte, and keep
  serving exactly the constructions of rule G0.
- Constructions of unnamed groups use a new, small, closed set of
  **general junctions**. A general junction reads only its neighbours: the
  built geometry of the preceding part (its ink bounds, its last note,
  that note’s pitch), the part to place, and the staff reference. It never
  reads `leftX`, the group’s first pitch or the group’s length.

The coexistence is accepted as temporary (owner decision 8), with these
constraints:

- **Shared primitives, no copied arithmetic.** A general junction is
  written from the same geometry primitives and named constants the
  existing junction uses: the 12-unit column, the 6-unit clear gap, the
  diamond spacing function, the Porrectus builder’s stem length, the
  target-clipping helpers. Where a primitive is today private to one
  junction it is extracted and shared, with the existing junction’s
  output shown unchanged. No number is typed twice.
- **No permanent parallel implementation.** The two families are a
  staging arrangement, not an architecture. Each general junction records
  the existing junction it descends from and the reduction evidence of
  section 3.6.
- **Consolidation needs a proof and is not forced.** An existing junction
  may be replaced by the general one only with an exact equivalence proof
  over its whole input domain. Where the rules really differ, because an
  existing junction depends on the whole figure in a way the general one
  cannot express, they stay separate and the difference is documented.

This keeps the proof for existing geometry small: the approved code path
is not edited beyond extracting primitives.

### 3.3 The general junctions

Each restates the arithmetic of an existing junction in the frame of the
preceding part. The research harness draws with these; the drawings are
the evidence that they read like the print, and none has had visual
review.

| General junction | Placement                                                                                                                         | Descends from                       |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| diamond tail     | Detached diamonds in the frame of the preceding part’s last column; the first gap follows the interval from that part’s last note | `subpunctis-tail`                   |
| after diamonds   | The last diamond’s centre, plus its half-width and the 6-unit optical gap                                                         | `resupinus-gap`                     |
| unison gap       | The preceding ink’s right edge plus the 6-unit clear gap of repeated heads                                                        | `repeated-head`                     |
| rising Porrectus | The Porrectus one column on, its left stem lengthened to the underside of the preceding head                                      | `resupinus-stem`                    |
| adjacent column  | The part starts at the right edge of the preceding part’s ink                                                                     | `staircase-column`, `flexus-column` |
| clear gap        | The preceding ink’s right edge plus the 6-unit clear gap. No shared ink, no shaft                                                 | New. The last resort of section 3.4 |

### 3.4 Junction selection

Selection is a total function of three things: the type of the preceding
part, the type of the next part, and whether the next part starts above,
on, or below the last note of the preceding part. The first matching row
applies.

| Order | Condition                                                                                                           | Junction         |
| ----- | ------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1     | The next part is a diamond tail, and the preceding part ends in a square column (a Podatus; with G11a, a Porrectus) | diamond tail     |
| 2     | The preceding part ends in diamonds (a stemmed head and diamonds, or a tail)                                        | after diamonds   |
| 3     | The next part starts on the pitch the preceding part ended on                                                       | unison gap       |
| 4     | The next part is a Porrectus and starts above                                                                       | rising Porrectus |
| 5     | The next part starts above                                                                                          | adjacent column  |
| 6     | Anything else                                                                                                       | clear gap        |

**What the grammar actually produces.** Over the 19,531 enumerated
contours the first-release grammar produces 74 combinations of preceding
part, next part and relation, all of them selected by rows 1 to 5
([junction inventory](results/junctions.md)). With the provisional rules
in force there are 79, also all in rows 1 to 5. Row 6 is never reached,
because the grammar never starts a part below the one before it
(section 2.3).

**Unsupported combinations.** Row 6 exists so that resolution of a valid
group cannot throw. If a later rule, or a defect, produces a combination
outside rows 1 to 5, the parts are placed apart with a clear gap, each
note keeps its target, and nothing overlaps. It is deliberately plain. An
implementation must reach it only in a test that injects such a
combination, and its use is reported by the internal diagnostics of
section 2.7.

**Pairs the corpus does not show.** Of the 74 first-release combinations,
16 occur in a drawing of the corpus and 58 do not. The 58 are drawn once
each for review, one sheet per junction, linked from the inventory:
after diamonds 20, unison gap 25, adjacent column 12, rising Porrectus 1.
The harness draws all of them without failure. None has been compared
with a print, because the corpus holds no example.

**The pairs the first revision named**, with their status:

| Pair                         | Example    | Junction         | Status in the experiment                                                                        |
| ---------------------------- | ---------- | ---------------- | ----------------------------------------------------------------------------------------------- |
| Podatus, then Torculus       | VA-2       | adjacent column  | Reads like the print. Arises only with G12                                                      |
| Clivis, then Porrectus       | VA-6       | rising Porrectus | Collided at first. See below. Also arises in the first release, after the Clivis pair of row 4e |
| Clivis, then Climacus        | VA-3       | adjacent column  | Drawn in the reference row; the Climacus stem runs beside the Clivis’s lower head. Needs review |
| Podatus, then Climacus       | VA-4       | adjacent column  | Reads like the print                                                                            |
| Porrectus, then diamonds     | VA-5, OP-1 | diamond tail     | Reads like the print. Arises only with G11a                                                     |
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

Not established here: every pair’s exact distances, and whether the
rising Porrectus reads correctly after a Podatus-topped or
Porrectus-topped part, which the harness draws and no print confirms.

### 3.5 What each general junction must define

A junction is complete only when it states all of the following. The
exhaustive switches of ADR 0030 enforce the last.

- **Placement and ink.** As in the table. The part’s own ink comes from
  its unchanged builder. The one builder change needed is the Climacus’s
  limit of four diamonds: its spacing function already handles more, and
  for up to four diamonds the output must stay identical.
- **Selection.** Its row in the selection table of section 3.4, so that
  every combination has exactly one junction.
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
- **Shared primitives.** Extracting a primitive from an existing junction
  leaves that junction’s output identical, shown by the same baseline and
  pins.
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
guessed place. The restrictions below are accepted for the first release
(owner decisions 5 and 6); widening authored forms is a priority for
CN-6.

**Deliberate deletion is not silent loss.** The two are different and the
contract treats them differently:

- _Deliberate._ Deleting a note deletes what belongs to that note: its
  episemata, its mora, its form, and an accidental it owns. Deleting a
  group deletes its notes and its liquescence. Clearing a mark with its
  own command removes that mark. These are what the user asked for, they
  are undoable, and they stay as they are today. A liquescent pair that
  loses a note leaves an ordinary Punctum, as ADR 0027 decided.
- _Silent._ An edit that changes a group’s notes must not remove, move or
  reinterpret a mark that belongs to a note that survives, and must not
  remove a group property the user did not ask to remove. If the result
  cannot carry such a mark, the edit is rejected, the document is
  unchanged, and the reason names the mark.

Reclassification is never a reason to drop anything: a group that stops
being a named figure keeps every mark it had, or the edit does not
happen.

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
- **Amendment: the left-of-ink fallback** (owner, 2026-12-20, at the
  review of PR #198 at `8bcfa05`, CN-5B-3). When no ordinary candidate
  fits, a vertical episema on a note of an unnamed group may sit left of
  the group's ink. This is the fallback that compound figures and the
  five-note Scandicus already have (ADR 0025), and it is used the same
  way: only after every ordinary candidate fails, so every placement the
  ordinary rule finds is unchanged.
  - **Why.** By the rule above, with both episemata on every note and a
    final mora, the general rule finds no place for some notes of crowded
    unnamed groups (330 of 19,404 groups of up to seven notes with steps
    of −2 to +2 threw). A mark must not be refused only because the
    preferred engraving placement fails.
  - **Named figures.** Their sign placement is exactly as before.
  - **No domain restriction.** No mark is rejected because the preferred
    placement fails. Placed marks are neither silently omitted nor placed
    in collision with ink, ledgers or other signs; tests check both.
  - **Evidence, not proof.** The bounded enumerations and generated long
    groups support total placement; they do not prove it for every long
    marked group. Showing total placement, by argument or by stronger
    evidence, remains an obligation before the domain opens (CN-5B-4).
- **Refinement: outer horizontal-episema rows** (owner, 2026-12-20,
  CN-5B-4 preflight; [record](../../verification/cn-5b-4-rhythmic-signs/README.md)).
  The preflight audit found that the horizontal-episema rule could silently
  lose a mark: its last resort was one row above and one below the group,
  shared by every note, and three crowded notes could exhaust them. For a
  group with no figure, when every existing candidate fails, further rows
  now follow outward from that pair, 6 units apart, built one at a time.
  One is always free among 2N + 1 for N episemata already placed, for any
  geometry; for an unnamed construction, at most three earlier episemata
  lie close enough to interfere, so row 6, 36 units out, is the furthest.
  The rule therefore always places the mark; an invariant error stands
  behind that argument. Named figures keep only their existing
  candidates and throw if those ever run out, which no sweep has found.
  The existing candidates and their order are unchanged, so every
  placement found before is unchanged. Placement is guaranteed;
  containment in the rendered music band is not, and is reported as
  evidence.
  Mora placement fails loudly, as an invariant and not a validity rule, if
  its columns run out or more than two notes of a group are marked.
  - **Horizontal episema and mora:** total by argument (record, section 2).
  - **Vertical episema:** not shown total. It never omits silently; it
    throws if its 60 candidates and the left-of-ink fallback all fail. No
    valid unnamed group was found that does, in bounded exhaustive and
    adversarial search. The owner accepted that bounded evidence for
    proceeding behind the disabled switch (2026-12-20); a counterexample
    must still be addressed before production activation (record,
    section 4).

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
- **A priority for CN-6.** Forms on notes of unnamed groups, a standalone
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
  elements exceed five notes. The longest transcribed element has 40.
- As entered, they can be long. Entry never starts a group on its own, so
  an uncut melisma is one group until the user splits it.

The research harness drew one uncut group of growing length, made of the
corpus melodies end to end, with the first-release defaults
([widths](results/junctions.md#width-of-an-uncut-group)). A system is
656 units before the clef and margins are taken off.

| Notes in one uncut group | Width, units | Systems |
| ------------------------ | ------------ | ------- |
| 16                       | 213          | 0.3     |
| 32                       | 433          | 0.7     |
| 64                       | 863          | 1.3     |
| 128                      | 1,713        | 2.6     |
| 255                      | 3,530        | 5.4     |

These are harness drawings of ink, not production layout. They are close
to 14 units a note. So a group passes one system at about 45 notes, and a
group at the proposed technical limit is more than five systems wide.

Oversized groups are therefore an ordinary intermediate state of editing,
not only a pathological input. They must stay usable, though they need
not look finished.

### 5.3 Proposal

**First release: the group stays atomic** (owner decision 9). ADRs 0010,
0026 and 0028 are unchanged. A group wider than a system follows the
existing isolated-oversize behaviour.

**The acceptance is conditional on demonstrated usability.** Nothing here
has exercised production layout with a long group: the behaviour was read
in code. CN-5B must demonstrate, before the release, that an oversized
group is visible, reachable, selectable, editable, playable and
serializable, at narrow viewport widths as well
([section 7](#7-compatibility-and-verification-obligations)). The
demonstration must include a group at the technical limit.

If the demonstration fails, whole-group wrapping is not shipped as it
stands. The choices then are to lower the technical limit to a width
that is usable, or to bring forward the derived breaks below. That would
be an owner decision at that point; this proposal does not pre-empt it.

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

A technical limit on notes per group is enforced at the persistence
boundary and in commands, with its own rejection. It bounds the cost of a
malformed or hostile document. It is a resource bound, not a musical
maximum, and no message may present it as a rule of notation.

**255 notes is the provisional value** (owner decision 10). It is more
than six times the longest transcribed element. Its practicality is not
established and must be verified before the limit is final:

- At 255 notes the group is about 5.4 systems wide on one line. Whether
  that is usable is the same question as section 5.3’s condition.
- No production cost has been measured. The research enumeration shows
  that resolving and drawing short groups is cheap in the harness. It
  says nothing about production layout, wrapping, sign placement, pointer
  preview or incremental entry at this length, which is where the cost
  would be. Those are verification obligations.

If verification shows 255 is impractical, the value is lowered. The
existing 1 MiB document limit already bounds the total.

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

**The writer always writes v11** (owner decision 11), as every earlier
version step did (ADR 0016). There is no content-dependent choice of
version: a document whose groups are all named figures is also written as
v11. Documents saved by the new build therefore do not load in older
builds.

**Readers stay strict.** The exact v1 to v10 readers are unchanged. A v10
record whose kind is not the figure of its notes, or whose notes form no
figure, is rejected as it is today. Open-ended validity applies to v11
only: a legacy file that was invalid stays invalid, and is not accepted
by reinterpreting it under the new rules.

The musical-passage clipboard holds kind-less candidates already and is
not a file format. CN-5B must show that its validation follows the same
`validateGroup`, that a passage copied by the previous build still
pastes, and that pasting a passage with unnamed groups keeps their marks.

## 7. Compatibility and verification obligations

What the eventual implementation must demonstrate. None of this is done
here. Each item names what must be shown, not how CN-5B organises it.

### 7.1 Exact preservation of what exists

- **Figure geometry.** The geometry baseline and the supplemental pins
  are byte-identical, with no regeneration. Every valid named figure,
  with its authored variants, resolves to the construction it has today
  (the CN-4 inventory), so no new rule can capture a figure.
- **Pointer ownership.** Hit targets and pointer ownership of every named
  figure are unchanged, shown by the existing target pins and tests.
- **Rhythmic-sign placement.** Mora, horizontal and vertical episema
  placement on every named figure is unchanged, including the kind-keyed
  refinements.
- **Legacy documents.** Every v1 to v10 fixture loads to the same
  document and the same layout. Every record a legacy reader rejects
  today is still rejected.
- **Command outcomes.** Every command outcome that succeeds today is
  unchanged, shown by a differential over the existing vocabulary. New
  successes appear only where today’s result is a rejection for contour,
  length, or the directional-to-repeated deletion rule.

### 7.2 Resolution

- **Total** over the supported domain: every valid group resolves,
  including long sequences up to the technical limit, intervals wider
  than those in the research enumeration, positions off the staff, and
  every accepted combination of authored appearance.
- **Exact coverage.** The parts tile the group’s notes: each note in
  exactly one part, in order.
- **Stable identities.** Resolution reads no ID and changes none. Group
  and note IDs before and after any edit follow ADR 0029.
- **Deterministic selection.** Equal groups give equal constructions;
  the result is independent of editing history and invariant under
  transposition. Each row of the procedure in section 2.3 has a test at
  its boundary conditions.
- **Dispositions.** Each adopted rule and continuation cites its
  evidence. Each provisional rule is absent from the defaults until its
  review is recorded.

### 7.3 Junctions

- Each general junction has its full definition (section 3.5), reduction
  evidence against the junction it descends from, pins, and a print
  comparison reviewed by eye where a print example exists.
- **The Clivis-to-Porrectus case** is pinned and compared with VA-6.
- **Pairs absent from the corpus.** Every combination the grammar can
  produce is enumerated, as in the research inventory, and each is drawn
  and checked for overlapping ink and overlapping targets. The inventory
  itself is a test: a combination that appears or disappears fails it.
- **No descending join** is produced, over the enumeration.
- **Unsupported combinations are handled explicitly.** A combination
  injected outside the selection table resolves through the clear gap and
  does not throw. No valid ordinary group reaches it.
- Targets of one group do not overlap and every note has one.

### 7.4 Authored appearance

- Every rejection that protects a mark on a surviving note is tested, for
  insert, delete, split, merge and note entry.
- **Deliberate deletion** removes exactly what belongs to the deleted
  note or group, and undo restores it.
- **No silent loss.** A property test over edits shows that every mark on
  a surviving note is present afterwards on the same note ID, or the edit
  was rejected and the document is identical.
- Episema placement on unnamed groups is reviewed by eye on real cases.

### 7.5 Accidentals

ADR 0021’s semantics are preserved exactly. For insert, delete, split,
merge and note entry, on named and unnamed groups:

- **Ownership.** The sign stays on the note that owns it; deleting the
  owner deletes its sign; the canonical owner rule for several B’s of one
  register in a group holds after every edit.
- **Placement.** The sign is drawn before the owning group, or above the
  note where ADR 0021 says so, for groups of any length.
- **Effective pitch.** The sounding pitch of every surviving note is the
  same before and after an edit, or the edit is rejected by the existing
  guards. Split and merge are the cases that can change scope.

### 7.6 Oversized and long groups

- **Usable when oversized.** A group wider than a system, up to the
  technical limit, remains visible, reachable by scrolling, selectable,
  editable, playable and serializable. This is shown in the browser at
  ordinary and at narrow viewport widths.
- **Keyboard and accessibility.** Note-to-note and group-to-group
  keyboard navigation works across a long group and keeps the focused
  note in view. Unnamed groups and their notes have accessible names; a
  note’s position in a long group is announced by number.
- **Performance.** Layout of long groups, and incremental entry in which
  each appended note re-resolves the group, are measured in production
  code against a stated budget, on the hosted runner as well as locally.
  The cost of the pointer preview, which lays out a candidate on pointer
  movement, is measured separately. The research enumeration runtime is
  not evidence for any of this.
- Ledger runs are correct across many parts. Layout terminates.

### 7.7 Clipboard and persistence

- v11 round-trips every valid group, named and unnamed, with every
  accepted mark.
- The writer always writes v11.
- The clipboard accepts passages copied before the change and validates
  with the same function as the document.
- The technical limit is enforced on load, on paste and in commands,
  with its own rejection.

### 7.8 Process

- No existing pin is regenerated and no timeout is raised to pass.
- Browser-level tests cover continuous entry past five notes, split and
  merge of unnamed groups, the newly accepted deletion, and undo and redo
  of each.

## 8. Recommended scope of the first release

The smallest release in which continuous pitch-first entry is usable. It
ships with conservative defaults and does not wait for the musical
review.

**In**

- The open-ended group type; validity without a figure.
- Note entry that appends without contour or length rejections, with
  explicit new-group gestures as today.
- Insert, delete, split and merge over any contour, with the
  directional-to-repeated deletion rejection removed.
- Resolution: G0, the adopted rules, the continuations and the plain
  fallback. G11a, G12 and G13 are withheld; each joins only when its
  review is recorded.
- The general junctions with their evidence, the explicit clear-gap last
  resort, and the Climacus diamond limit lifted.
- Episemata on any note and a mora on the final note of an unnamed group.
- Native v11, always written; v1 to v10 reading unchanged and strict.
- Whole-group wrapping, on the condition of section 5.3.
- The provisional 255-note technical limit, verified or adjusted.
- Generic accessible names. No fallback indication in the score.

**Out, deferred to CN-6 or later**

- Forms, explicit square or diamond and stem choices in unnamed groups,
  and the standalone quilisma head. These are the priority for CN-6.
- Alternative constructions and edition conventions.
- Liquescence on longer groups; accidentals inside a group.
- Mora on other than the final note of an unnamed group.
- Authored cut sizes.
- Breaking a group across systems.
- A user-facing indication of fallback constructions.
- GABC import and export.

How CN-5B is divided into steps, and in what order, is for its own plan.

## 9. Uncertainties and owner decisions

### Decisions made at the review of the first revision

| #   | Decision                                                                                                                                                                                | Where             |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| 1   | The open-ended, non-empty group and the separation of validity, optional classification and resolution are retained                                                                     | Section 1         |
| 2   | Explicit cuts, existing group identities, flat derived constructions, deterministic resolution and preservation of approved engraving are retained                                      | Sections 1, 2     |
| 3   | G10 takes the Vatican and Solesmes convention. G6c is a documented continuation, not a confirmed generalization. G11a, G12, G13 stay provisional. A conservative fallback is acceptable | Section 2.4       |
| 4   | No fallback warning in the engraved score. Internal diagnostics are allowed. A user-facing diagnostic is deferred                                                                       | Section 2.7       |
| 5   | First-release restrictions on forms and liquescence accepted. Existing decorated figures preserved. No approximations, no silent discard. Wider forms are a CN-6 priority               | Sections 4.3, 4.4 |
| 6   | Mora on the final note only of an unnamed group; both episemata throughout                                                                                                              | Sections 4.1, 4.2 |
| 7   | The directional-to-repeated deletion rejection is removed; ADR 0022’s clause is amended; earlier successful outcomes preserved                                                          | Section 1.4       |
| 8   | The two junction families coexist temporarily, share primitives, and are consolidated only with an equivalence proof                                                                    | Section 3.2       |
| 9   | Whole-group wrapping for the first release, conditional on demonstrated usability of oversized groups                                                                                   | Section 5.3       |
| 10  | 255 notes per group as a provisional technical bound, to be verified                                                                                                                    | Section 5.4       |
| 11  | Always write v11; strict v1 to v10 readers; no content-dependent writer                                                                                                                 | Section 6.3       |

### Decisions still open

1. ~~Final approval of ADR 0031.~~ Accepted on 2026-12-19.
2. **The provisional rules G11a, G12 and G13**, and the drawings of the
   general junctions. The [review appendix](musical-review.md) sets out
   each question with its sources and drawings, for review together with
   the owner. The first release does not wait for it, and an external
   expert review is not a prerequisite.
3. **The final technical limit**, after its practicality is verified.
4. **Whether whole-group wrapping stands**, after the usability
   demonstration.
5. **A user-facing fallback indication**, deferred.

### Uncertainties that remain

- The corpus is 22 examples. The second tradition is two low-resolution
  readings. Transcription counts were not checked in print.
- No print geometry was measured. Every distance in section 3 restates
  production arithmetic and is unreviewed outside its original figure.
- 58 of the 74 junction combinations the first release can produce have
  no print example in the corpus.
- The first release reproduces 14 of the 22 corpus examples exactly when
  given their cuts and forms, because the provisional rules are withheld
  and forms are not allowed in unnamed groups.
- Whether existing group boundaries that were forced by the five-note
  limit should be offered for merging is not addressed. They are
  preserved, and they are drawn as they are today.
- The isolated-oversize behaviour was read in code, not exercised with a
  long group. No production performance was measured.
- Episema placement on unnamed groups is specified by rule, not tried.
- A two-note repeated group is a Bistropha and allows no mora, while an
  unnamed group allows one on its final note. A named figure is here more
  restrictive than an unnamed group. ADR 0022’s restriction is an owner
  decision and is not changed.
- Whether an accidental can stand inside an element in the printed
  books.
