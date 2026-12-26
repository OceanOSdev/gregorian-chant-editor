# CN-6A design: authored forms and shape breaks

Status: proposed. See the [decision record](decisions.md) for the ten decisions
asked of the owner, and the [evidence](evidence.md) for sources.

Examples use GABC letters for pitches, `(w)` for a quilisma and `|` for a shape
break: `ef|ghg` is one group of five notes with a break before the first `g`.

## 1. The model

Two authored facts, both optional, on an ordinary note:

```ts
{ id: 'n2', staffPosition: 4, form: 'quilisma' }   // exists; allowed more widely
{ id: 'n3', staffPosition: 5, startsShape: true }  // new
```

| Term        | Meaning                                     | Visible as             |
| ----------- | ------------------------------------------- | ---------------------- |
| Group       | One neumatic element. Its edge is a **cut** | A space                |
| Shape break | Inside a group, a new shape starts here     | No space; other shapes |
| Shape       | One drawn part, such as a Podatus           | Derived, never stored  |

Everything not authored stays automatic. No list of shapes is stored.

**Storage is not meaning.** The break is stored on the note that starts the new
shape because notes have stable IDs. What it _means_ is a boundary between two
neighbours. Section 2 follows from that: commands treat it as a boundary, and
one helper translates between the two views. No command edits the field by
hand.

## 2. Shape breaks under editing

### 2.1 Rule

> A break exists between two adjacent notes of one group. It survives an edit
> while there is still a note on both sides of it.

Carrying note objects unchanged, as today's commands do, is not enough: it
gives the wrong result in sections 2.2 to 2.4.

### 2.2 Deleting the note that stores the break (D1)

`ef|ghg`, delete the first `g`:

| Option                              | Result   | Consequence                                                                  |
| ----------------------------------- | -------- | ---------------------------------------------------------------------------- |
| A. The break goes with the note     | `efhg`   | The two shapes silently run together. The author deleted a note, not a break |
| **B. The boundary stays** (advised) | `ef\|hg` | A Podatus, then a Clivis. What was separate stays separate                   |
| C. Refuse the deletion              | –        | Safe, but blocks an ordinary correction                                      |

With B, the field moves to `h`. ADR 0029 forbids moving authored marks between
notes silently. This is not such a move: the boundary itself does not change,
only the note that stores it. ADR 0032 states the distinction.

- `e|f|g`, delete `f`: two boundaries meet and become one, `e|g`.
- `e|fg`, delete `e`: nothing is left before the boundary, so it ends. The
  status message says so.
- If the moved boundary would break a quilisma rule, the deletion is refused
  (section 4.2). Example: `f(w) g | h`, delete `g`: the break would fall right
  after the quilisma.

### 2.3 Inserting next to a break (D2)

`ef|gh`, insert `x` between `f` and `g`. The gap has two sides:

- “Insert note **after** f” means the left shape: `efx|gh`.
- “Insert note **before** g” means the right shape: `ef|xgh`.

Today both gestures become the same command target, `beforeNoteId: g`, so the
author's choice is lost. The target needs one more value, the side of the
break, used only when there is a break at that gap. When a gesture cannot tell
(for example a pointer click in the gap), the left side is used. Repeated
insertion keeps the side it started with. Appending at the end joins the last
shape.

### 2.4 Splitting, merging and undo (D3)

Split `ef|ghg` exactly at the break: `ef` and `ghg`. Options for the break:

| Option                               | After split                               | After merging again |
| ------------------------------------ | ----------------------------------------- | ------------------- |
| **A. The cut replaces it** (advised) | No break                                  | `efghg`             |
| B. Keep it on the new first note     | A break with nothing before it, invisible | `ef\|ghg`           |
| C. Every merge creates a break       | No break                                  | `ef\|ghg`           |

- B stores something the author cannot see, and that contradicts the rule of
  section 2.1.
- C changes what merge does today. Two Podatus merged now give an ordinary
  four-note ascent, and most merges remove a cut that was a mistake.
- A is simple and visible: a cut is a stronger boundary than a break. The cost
  is that split then merge is not a round trip. The split message says “the
  shape break became a cut”, and undo restores it exactly.

Splitting elsewhere leaves each break in its own part. Merging keeps the breaks
of both groups. A “merge as separate shapes” command could offer C later, as an
explicit choice.

### 2.5 Other cases

| Case                           | Behaviour                                                                                                                           |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Adjacent breaks, `e\|f\|g`     | Valid. Each note between them is a shape of its own                                                                                 |
| Redundant break                | Kept, shown as on, never tidied (section 4.4)                                                                                       |
| Pitch change                   | Never invalidates a break. The shapes on each side are derived again                                                                |
| Moving a group                 | Moves every pitch alike; breaks and forms are unaffected                                                                            |
| Copy and paste                 | The clipboard copies whole groups only, so no copy crosses a break today. Breaks travel with the group, with fresh IDs              |
| Copying part of a group        | Does not exist. If added: a break inside the copied notes is kept, and one at the copy's left edge ends, by the rule of section 2.1 |
| Moving notes between groups    | Does not exist. Split and merge are the way to do it                                                                                |
| Break before a lower note (D7) | Allowed, subject to an approved drawing (section 2.6). No print reading exists                                                      |

### 2.6 Boundaries that descend (D7)

A shape can start below the shape before it for two reasons:

- **Explicit**: an authored break, as in `gf|e`.
- **Implicit**: a quilisma, with no break, as in `gf(w)g`. The quilisma starts a
  new shape, and it is lower than the note before.

Automatic resolution never does this, so today's junctions were not designed for
it. [Measured](../../../scripts/research/cn-6a/junction-spacing.research.ts),
every junction available there leaves 6 units, exactly the space between two
groups of one syllable. That includes the join after diamonds. Drawn so, the
boundary would look like a cut the author did not write.

**Two comparisons, two rules.** A review compares each boundary with two others:

| Compared with                                  | Rule                                                                                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| The same notes with a **cut** at that place    | Must be visibly different, for every descending boundary, explicit or implicit                                                                 |
| The same notes with **nothing authored** there | Must differ only if the shapes differ. If they are the same shapes, the break is redundant and the drawing must be **identical** (section 4.4) |

The two rules do not conflict. A break before a lower note changes the shapes by
itself (asserted over the sweep), so it is not redundant. The one exception is a
break on a quilisma that already descends, `g|f(w)g`. It adds nothing, so it must
look like `gf(w)g`, and that boundary must already differ from a cut.

Not covered: a boundary at the **same** pitch, or **above** diamonds. Those joins
exist today in approved drawings, also with 6 units. The review sheet shows them
for information, and CN-6 does not change them.

**If no drawing passes at G2**, nothing is decided by default. The work stops
and these alternatives return to the owner:

| Alternative                                             | Effect on validity                                                                    | Effect on drawing                        |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------- |
| Accept the look of a cut, and say so in the editor      | None                                                                                  | The two cannot be told apart on the page |
| Refuse explicit breaks before a lower note              | Narrows D7. Lowering a note can then be refused because of a break                    | None needed for explicit boundaries      |
| Also refuse a quilisma below the note before it         | Narrows D4, which allows any note before. Raising the note before can then be refused | None needed                              |
| Allow both only after diamonds, or only for some shapes | A narrower rule that depends on shapes, against ADR 0032 decision 3                   | Only the drawings that passed            |

## 3. Quilisma

### 3.1 Two different things

- A **musical quilisma** is a note with that form. It always belongs to the
  rise towards its next note.
- A **standalone quilisma head** is a drawing: the jagged head printed on its
  own, before the shape that holds the next note (rule H).

So “standalone head” never means a quilisma alone in a group. That stays
invalid, as today.

### 3.2 When it is valid (D4)

| Condition                              | Basis                                                                                                     |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| The next note is higher                | Every print reading, and every Vatican and Liber case within an element                                   |
| The next note is in the same group     | Application rule. A cut would separate a pair that is always printed together. 3 Liber exceptions, unread |
| No break between them                  | Application rule, for the same reason                                                                     |
| The next note is not itself a quilisma | Application rule. No case in any transcription                                                            |
| Any upward interval                    | Existing behaviour. The Vatican always has one step; the Liber has two or more in 12 cases (QP-13)        |
| Any note may come before it, or none   | Existing behaviour (ADR 0019), and QP-12                                                                  |
| Several in one group                   | Print (QP-8)                                                                                              |
| Not in a liquescent pair               | Existing application rule (ADR 0027)                                                                      |

The contour's name no longer matters. The two contexts allowed today satisfy
all of these conditions, so every existing quilisma stays valid.

If GABC import is built later, a `!` right after a quilisma should be read as
part of the quilisma's shape, not as an authored break.

### 3.3 How it is drawn (D5, D6)

**Only three things are prescribed.** The existing open procedure decides
everything else.

| Rule          | Condition                                                                      | Prescribes                                                                 |
| ------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| **C**, column | The melody does not fall from the next note, or the run ends there             | The quilisma stands under the next note, as in today's quilismatic Podatus |
| **H**, head   | The melody falls from the next note                                            | The quilisma is a head of its own. The shape after it has no left stem     |
| **V**, virga  | After a column, one note is left; it is higher; and it is the **group's** last | That note is a virga                                                       |

After C, the procedure reads on from the note above the column. After H, it
reads on **from the next note itself**. It uses its adopted rows, with G11a, G12
and G13 withheld, and stops at the end of the run.

**Q1 to Q4 are names for outcomes**, not extra rules:

| Outcome | Example     | Shapes                       | Comes from                                                  | Evidence                                                   |
| ------- | ----------- | ---------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------- |
| Q1      | `e(w)ff`    | Column, Punctum              | C, then the procedure                                       | Print                                                      |
| Q1a     | `e(w)fg`    | Column, virga                | C and V                                                     | Print; 402 of 412 Vatican, 315 of 370 Liber transcriptions |
| Q2      | `e(w)fe`    | Head, Clivis                 | H, then row 3                                               | Print                                                      |
| Q3      | `e(w)fed`   | Head, stemmed head, diamonds | H, then row 2                                               | Print; all 626 Vatican, 641 of 804 Liber transcriptions    |
| Q4      | `e(w)fef`   | Head, Porrectus              | H, then row 4a: one note down, up, and **no fall after it** | Print                                                      |
| –       | `e(w)fefed` | Head, Clivis, Climacus       | H, then rows 4c and 2                                       | Print: QP-15                                               |
| –       | `e(w)fefe`  | Head, Clivis, Clivis         | H, then row 4e, the plain fallback                          | **Print differs**: QP-14                                   |

“Lower, then higher” alone therefore does not promise a Porrectus. Each example
is asserted in the [research run](results/constraints.md#representative-cases),
from shapes written by hand.

**The last row is a known gap.** The one print reading of that contour, QP-14,
has a Porrectus flexus. That is a whole figure in ChantPad, and runs do not use
whole figures. Adopting G13 would not help: it needs a fifth note above the
fourth. No break can produce it either; the nearest, `e(w)fef|e`, gives a
Porrectus and a Punctum. It is rare: 1 Vatican and 2 Liber elements have a
quilisma followed by exactly this rise and fall. We advise accepting the gap for
CN-6B rather than adding a default from one reading.

**Q1a needs the end of the group, not of a run.** All its evidence, in print and
transcription, is at the end of an element. So:

| Notes         | Last higher note | Why                                                     |
| ------------- | ---------------- | ------------------------------------------------------- |
| `e(w)fg`      | Virga            | It ends the group                                       |
| `d(w)ef\|e`   | Plain            | A break ends the run, but the group goes on             |
| `d(w)efe(w)f` | Plain            | A quilisma ends the run. No transcription has this case |
| `d(w)e\|f`    | Plain            | The author made it a shape of its own                   |

Appending a note to `e(w)fg` therefore turns the virga into part of an ordinary
shape. That is a derived result, like today's Climacus stem.

The last row means a break can produce the plain head. That is a side effect,
not the intended control: an explicit square would be, and is not planned.

- **Q3 follows the Vatican form.** The Liber's second form (QP-13) can be
  authored with explicit diamonds in CN-6C.
- **V derives a virga; it does not author one.** No form is stored, and the
  note's form stays “Default”. The counts show what transcribers wrote; print
  confirms it in two readings. No group valid today meets the rule.

### 3.4 Quilismata that exist today

A quilismatic Podatus, and a three-note Scandicus with a middle quilisma, keep
their approved drawing when nothing else is authored. In print that Scandicus is
a Punctum and a Q1 column that touch (QP-4), and a longer group will be drawn
so. The same kind of seam already exists for the plain Scandicus (ADR 0031,
decision 7) and is accepted there.

## 4. Constraint resolution

### 4.1 One resolver, three steps

1. **Whole approved figures.** If the group is a named figure whose authored
   forms are exactly one of today's approved cases, and it has no break, it
   resolves as today. This is an exact table, not a second engine.
2. **Cut into runs.** A run ends at a break and before a quilisma.
3. **Read each run** left to right with today's open procedure, extended by
   rules C, H and V when a run starts with a quilisma. Join all parts with the
   general junctions.

An unconstrained unnamed group is one run, so it gives exactly today's result.
There is no parallel resolver: the existing cursor loop gains run limits and
the quilisma rows. It must take a run directly, because today's entry function
refuses a run whose contour has a name.

Example, `ef|ghg` (VA-2):

- today: `e`, `fg`, `hg`, that is Punctum, Podatus, Clivis;
- with the break: run `ef` is a Podatus and run `ghg` a Torculus, as printed.
  Rule G12 stays withheld.

Example, `g i(w) j i j` (PN-3): run `g`, then a quilisma run whose next notes
`jij` fall and rise, so by rule H a head, then by row 4a a Porrectus, as printed.

**Runs do not use the whole-figure rules.** Inside a run three rising notes are
a Punctum and a Podatus, as inside any longer group today.

**If the constrained reading gives the same parts as the whole approved figure,
the approved drawing is used.** A redundant break therefore moves no ink and no
lyric anchor.

### 4.2 Conflicts

A conflict is found by looking at a note and its neighbours only, never at the
drawing. The whole list:

| Conflict                                           | Reason shown (draft)                                           |
| -------------------------------------------------- | -------------------------------------------------------------- |
| A break on the first note of a group               | Prevented by the commands; rejected in files                   |
| A quilisma whose next note is absent or not higher | “The quilisma needs a higher next note.”                       |
| A break right after a quilisma                     | “A shape break cannot separate a quilisma from its next note.” |
| Two adjacent quilismata                            | “The note after a quilisma cannot be a quilisma.”              |
| A break or quilisma in a liquescent group          | “Make the neume ordinary first.”                               |

There is no precedence between constraints and none is ever ignored. An edit
that would create a conflict is refused, changes nothing, and names the note
and the rule. Today's `authored-notation` rejection carries no such detail and
needs it.

Example: in `g i(w) j i j`, lowering the first `j` to `i` is refused. The author
clears the quilisma first, or changes another note.

### 4.3 How parts compose

- Constrained and unconstrained parts share one flat list. Nothing nests.
- A constraint affects its own run only. Runs to either side read as they would
  alone; only the distance between parts depends on the neighbours.
- For every valid group resolution succeeds, covers each note once and starts a
  shape at every break. The sweep supports this for up to seven notes; the
  implementation must argue it by cases, as CN-5B-1 did.
- ADR 0031 decision 6 says a part never starts below the part before it, except
  a diamond tail. That stays true of automatic resolution. An authored break or
  quilisma may do it.

### 4.4 Redundant constraints

A break is redundant when the group resolves to the same parts without it. It
is still authored information, and is kept:

- **It can become effective.** `cd|fg` is two Podatus with or without the
  break. Delete `c`, and the break keeps `d|fg` a Punctum and a Podatus instead
  of one fitted Scandicus.
- **It protects against later changes** to a default rule.
- **It is easy to misjudge.** In `hg|hfg` (VA-6) automatic resolution already
  starts a shape at the break, yet the break changes what follows: a Porrectus
  instead of a Clivis and a Punctum. The sweep found 150 such cases among 2,861
  single breaks that fall where a shape already starts.

The editor shows such a break as set. It does not warn that it has no effect.

### 4.5 Groups that keep a figure name

A constrained group can still have a named contour. `e(w)fe` is a Torculus by
its pitches, drawn as a head and a Clivis. Today the **name decides the
drawing**, so this is the main risk of regression.

Five rules:

1. **Classification stays pitch-derived.** `classifyContour` never reads a break
   or a form. The group is still called a Torculus.
2. **A figure key never bypasses a constraint.** A key may select an approved
   whole figure only when step 1 of section 4.1 holds for the actual notes. The
   key is a hint to check, not an instruction.
3. **What depends on geometry follows the resolved shapes**, not the name.
4. **What depends on meaning stays as it is, on purpose**: the table below.
5. **Unconstrained groups are drawn as today**, byte for byte.

**What happens today without rule 2** (read from the code at `f93c2a7`):

- `buildNeumeGeometry` passes the figure key to `resolveGroupEngraving`, which
  goes straight to `resolveEngraving`. That function reads forms but knows no
  breaks. A break on a named contour would be **ignored without an error**.
- `resolveEngraving` checks forms with the domain's own `allowedNoteForms`. If
  that table is widened, its guard widens too. `authoredConstruction` then looks
  only at the kind: a quilisma on the **first** note of a three-note Scandicus
  would be drawn on the **middle** note, and one on a Torculus would throw.

**Audit: must follow the resolved shapes**

| Place                                                                                                                                    | Today                                                                                                   | Obligation                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `layout/neume-geometry.ts`, `buildNeumeGeometry`                                                                                         | Passes `kind` as the figure key                                                                         | Constraints reach resolution on every path                                          |
| `layout/engraving/resolve-group-engraving.ts`, both entry functions                                                                      | A supplied key skips classification and every check                                                     | Test the step 1 condition first. A key that does not fit the notes is an error      |
| `layout/engraving/resolve-engraving.ts`, `authoredForm` and `authoredConstruction`                                                       | Shares the domain table; ignores which note has the form                                                | An exact table of approved cases: kind, note count, note, form                      |
| `layout/note-modifiers.ts`, `signRefinement`                                                                                             | A named group uses the figure's refinement and note index                                               | Use the part, unless the group was drawn as a whole approved figure                 |
| The same file, further episema rows and the left-hand vertical fallback                                                                  | Only for unnamed groups (and a few kinds). A constrained Torculus could find no place, which **throws** | The same condition                                                                  |
| `firstHeadHalfWidth`, read by `horizontal-system-composition.ts` and `graphical-placement.ts`                                            | By kind; 6 for every kind                                                                               | Must hold for a group that starts with a quilisma head, or come from the first part |
| `verticalObstacles`, `buildConstructionBody`, `drawPart`                                                                                 | Already read the construction                                                                           | New parts and joins only                                                            |
| Callers that build from a figure: `geometryInput`, `positionComposedSystem`, `renderNoteEntryPreview`, `layoutGraphicalPlacementPreview` | Pass key and notes together                                                                             | No rule of their own. Score, rebuild and preview must agree                         |

**Audit: stays with the figure or the notes, on purpose**

| Concern            | Places                                                                                                        | Contract                                                                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Semantic validity  | `validateGroup`: `isValidNeume` for named, `hasAllowedUnnamedAppearance` for unnamed                          | One quilisma and break rule for both branches. A test holds the two in agreement                                                                                                              |
| Mora choices       | `groupMoraChoices`, `groupMoraScope`                                                                          | By figure name, unchanged. A Torculus with a quilisma keeps “final two”; an unnamed group does not. CN-6D owns any change                                                                     |
| Marks              | `updateNoteModifiers`, `mapGroupNotes`                                                                        | A mark belongs to its note, whatever shape draws it                                                                                                                                           |
| Liquescence        | `domain/liquescence.ts`                                                                                       | Only an unconstrained Podatus or Clivis                                                                                                                                                       |
| Names and labels   | `note-accessible-label.ts`, `layoutCommittedNeume`, `lyricAnchorLocation`, `AccidentalPropertiesControls.tsx` | The figure name stays. The form is announced as today; the break needs its own description. `layoutCommittedNeume` copies note fields one by one, so a new field is dropped until it is added |
| Form control       | `NoteContextToolbar.tsx`, through `allowedNoteForms(kind, index, count)`                                      | That signature cannot see the next pitch. The control must ask the same rule as validation. Its help text, “no alternate note forms”, becomes wrong                                           |
| Structural editing | `regroup`, `normalizeNeumeAfterNoteDeletion`, `split`, `merge`, `insert`                                      | Section 2, by boundary and not by name                                                                                                                                                        |
| Refusal messages   | `editor-session.ts`, note deletion                                                                            | Assumes an unnamed group carries no form. No longer true                                                                                                                                      |
| Moving one note    | `move-note.ts`, `mapGroupNotes`                                                                               | Still refuses to turn one named figure into another                                                                                                                                           |
| Playback           | `proofreading-performance.ts`                                                                                 | Reads pitches, order and mora only. Neither a break nor a quilisma changes the sound or its timing                                                                                            |

## 5. What the model cannot express

Breaks only separate. They cannot join notes that automatic rules separate, or
replace one drawing of the same notes by another.

| Wanted                                                                                         | Status                                                 |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Porrectus followed by diamonds (VA-5, OP-1, QP-5); the Liber's Q3                              | CN-6C, explicit diamonds                               |
| A virga inside a group, other than by a derived rule                                           | CN-6C                                                  |
| A square where the default is a diamond, with the same shapes                                  | Not planned. BD-1-alt needs only a break               |
| The fitted Scandicus, or a Porrectus flexus (QP-14), inside a longer group or after a quilisma | Not expressible: a run does not use whole-figure rules |
| Three squares instead of a Porrectus stroke; the Liber's four-square Torculus resupinus        | Not expressible                                        |
| A Clivis or Porrectus with or without its left stem                                            | Not expressible; derived                               |
| Width of a cut; a space inside a group                                                         | Not expressible; a separate question                   |
| Oriscus, salicus, stropha forms, pressus as such                                               | Outside the vocabulary                                 |
| A mora on other notes, liquescence in longer groups, accidentals inside a group                | CN-6D, CN-6E, CN-6F                                    |

If several of the “not expressible” rows prove necessary, a further authored
relationship, such as “draw these notes as one shape”, would need its own
decision. Nothing in this model blocks it.

## 6. Persistence

### 6.1 The risk

Every reader uses live domain code to decide what is valid. Widening a rule for
CN-6 would make old versions accept files they reject today. So would CN-6D to
CN-6F. The three rule tables are the obvious case, but not the only one.

**The complete path.** The audit in CN-6B-1 covers every row, not only the
tables:

| Dependency of an old reader                                                                                                                         | Used by                          | Disposition                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------- |
| `allowedNoteForms`, `hasValidNoteForms`, `isNoteForm`                                                                                               | v3 to v11                        | Freeze. Widened by CN-6B                                                                       |
| `moraChoices`, `moraIndexes`, `resolveMoraScope`, `getMoraScope`                                                                                    | v2 to v11, and draft-v2 recovery | Freeze. Widened by CN-6D                                                                       |
| `liquescenceChoices`, `isLiquescenceFor`, `neumeLiquescence`, `hasValidLiquescence`                                                                 | v10, v11                         | Freeze. Widened by CN-6E                                                                       |
| The deciders: `isValidNeume`, `validateGroup`, `hasAllowedUnnamedAppearance`, `figureAs`, `hasWellFormedMarks`                                      | All                              | Freeze. They compose the rules above, and `validateGroup` does not look at unknown note fields |
| Contours: `classifyContour`, `hasCompoundContour`, `compoundDirectionalContours`, `isCompoundDirectionalKind`, `neumeOfKind`, `figureOfKind`        | All                              | Share. Closed vocabulary; pinned by tests                                                      |
| Tuple and conversion helpers: `monotonicNotes`, `fourNotes`, `pesSubpunctisNotes`, `groupNotes`, `groupOfFigure`                                    | All                              | Share, pinned                                                                                  |
| `groupNoteLimit`                                                                                                                                    | v11                              | Freeze the value 255. Raising the live limit would widen v11                                   |
| `hasValidAccidentals` and what it calls (`pitchContexts`, `writtenAccidentals`, `canonicalBOwner`, `clefOffset`)                                    | v5 to v11                        | Share now, pinned. Freeze before CN-6F, which changes ownership and placement                  |
| `hasValidLyricAnchors` and alignment; `hasValidDivisions`, `isValidDivision`, `isValidClefChange`, `isValidClef`, `semanticIds`, `deriveScoreOrder` | All                              | Share, pinned. CN-6 does not touch them                                                        |
| The reader's own field lists and version comparisons, such as `version >= 4` in `note`                                                              | All                              | Explicit upper bounds, so that a new version adds nothing to an old one                        |
| The writer, which checks its output with its own reader                                                                                             | v11 today                        | Moves to v12 at activation; the v11 reader stays                                               |

“Share, pinned” means: one implementation, and the reader sweep fails if its
result changes. CN-6B-1 confirms this list from the import graph and adds
anything found; the list is the start of the audit, not its result.

### 6.2 Isolation (D8)

| Option                                                  | Assessment                                                                                                                                                                           |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A. Pass a version into the domain rules                 | Puts file history into the domain model, for good                                                                                                                                    |
| B. Widen, then subtract new features per version        | Every later milestone must remember to add a subtraction. One omission silently widens old readers                                                                                   |
| **C. A frozen copy for the old readers** (approved, D8) | A module under `persistence/` holds the rules marked “Freeze” above, exactly as at `f93c2a7`. Only the v1 to v11 readers and the draft-v2 recovery check import it. It never changes |

With C the duplication is deliberate: the module describes the past. The domain
rules become free to change. What stays shared
is listed above.

A file an old reader accepts must also be valid today. A test checks that the
frozen rules accept nothing the current rules refuse.

### 6.3 Native v12

- A note gains optional `startsShape: true`. Any other value is refused, like
  the existing marks. A break on a first note is refused.
- `form` keeps its three values. Quilisma follows section 3.2.
- Everything else is as in v11. Nothing derived is stored.
- The writer always writes v12. Files with no new notation still become v12 at
  the next save, as with every earlier version, and older builds cannot read
  them.
- The v11 reader refuses `startsShape`, and a quilisma outside the two contexts
  of today.

A new version is needed even for quilisma alone. Its field exists in v11, but
v11 files never allowed it there.

## 7. Validity tables

### 7.1 Forms, per note

| Form       | Today                                          | CN-6B (v12)              | Later                    |
| ---------- | ---------------------------------------------- | ------------------------ | ------------------------ |
| Quilisma   | First of a Podatus; middle of 3-note Scandicus | Section 3.2, any contour | –                        |
| Virga      | One-note group                                 | Unchanged                | CN-6C: inside groups     |
| Inclinatum | One-note group                                 | Unchanged                | CN-6C: explicit diamonds |

### 7.2 Breaks and marks

| Authored fact  | On a quilisma                                 | On its next note | On a note with a break | In a liquescent pair |
| -------------- | --------------------------------------------- | ---------------- | ---------------------- | -------------------- |
| Break          | Yes                                           | No               | –                      | No                   |
| Quilisma       | –                                             | No               | Yes                    | No                   |
| Either episema | Yes                                           | Yes              | Yes                    | First note, as today |
| Mora           | By the group's mora table, unchanged by CN-6B | Same             | Same                   | First note, as today |

### 7.3 Edits

| Edit                   | Break                      | Quilisma                                                                    |
| ---------------------- | -------------------------- | --------------------------------------------------------------------------- |
| Change a pitch         | Always allowed (D7)        | Refused if the next note is no longer higher                                |
| Insert                 | Side chosen by the gesture | Refused between a quilisma and its next note, unless the new note is higher |
| Delete the note itself | Boundary stays             | Its form goes with it                                                       |
| Delete the next note   | Unaffected                 | Refused unless the new next note is valid                                   |
| Split                  | The cut replaces it        | Refused right after a quilisma                                              |
| Merge                  | Both groups' breaks kept   | Kept                                                                        |
| Undo and redo          | Exact                      | Exact                                                                       |

Today a pitch change that would turn one named figure into another is refused.
That rule is not part of CN-6 and stays.

## 8. Drawing work this implies

- **New**: a standalone quilisma head; a Clivis and a Porrectus without the
  left stem after it; a virga after a column.
- **Reused**: the quilismatic Podatus, every other element and the general
  junctions, in new pairs. The [sweep](results/constraints.md#shape-pairs-that-need-a-new-or-reviewed-junction)
  lists every pair.
- **Unchanged**: all current drawings.
- Pointer targets, sign placement and obstacles need rules for each new part.
- **Named contours drawn from parts.** Mora and episema placement is keyed by
  figure name. A Torculus that starts with a quilisma keeps its name but is
  drawn from two parts, so its signs must be placed by part, as in unnamed
  groups (section 4.5).
- **Descending boundaries**, explicit and implicit (section 2.6).
