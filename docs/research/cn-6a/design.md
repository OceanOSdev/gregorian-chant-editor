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

| Case                           | Behaviour                                                                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Adjacent breaks, `e\|f\|g`     | Valid. Each note between them is a shape of its own                                                                                                           |
| Redundant break                | Kept, shown as on, never tidied (section 4.4)                                                                                                                 |
| Pitch change                   | Never invalidates a break. The shapes on each side are derived again                                                                                          |
| Moving a group                 | Moves every pitch alike; breaks and forms are unaffected                                                                                                      |
| Copy and paste                 | The clipboard copies whole groups only, so no copy crosses a break today. Breaks travel with the group, with fresh IDs                                        |
| Copying part of a group        | Does not exist. If added: a break inside the copied notes is kept, and one at the copy's left edge ends, by the rule of section 2.1                           |
| Moving notes between groups    | Does not exist. Split and merge are the way to do it                                                                                                          |
| Break before a lower note (D7) | Structurally fine, but no print reading exists. After diamonds the existing join serves. Otherwise only plain spacing is available, and that looks like a cut |

On D7: allowing it keeps “a pitch change never invalidates a break” true. But
the existing plain spacing equals the space between two groups of a syllable, so
a break drawn with it would look like a cut. We advise allowing it only if a
drawing that is visibly different from a cut is approved at gate G2; the
[decision record](decisions.md#d7-a-break-before-a-lower-note) gives the test.
If none is, such a break is refused.

## 3. Quilisma

### 3.1 Two different things

- A **musical quilisma** is a note with that form. It always belongs to the
  rise towards its next note.
- A **standalone quilisma head** is a drawing: the jagged head printed on its
  own, before the shape that holds the next note (rules Q2 to Q4).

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

A quilisma always starts a new shape. What follows its next note decides:

| Rule | After the next note            | Drawn as                                              | Evidence                                                      |
| ---- | ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------- |
| Q1   | Nothing, same pitch, or higher | Quilisma under the next note: the quilismatic Podatus | Print, both kinds of source count                             |
| Q1a  | One last, higher note          | Q1, then a virga                                      | Print; 402 of 412 Vatican and 315 of 370 Liber transcriptions |
| Q2   | One lower note                 | Quilisma head, then a Clivis without its left stem    | Print                                                         |
| Q3   | Two or more lower notes        | Quilisma head, then stemmed head and diamonds         | Print; all 626 Vatican, 641 of 804 Liber transcriptions       |
| Q4   | Lower, then higher             | Quilisma head, then a Porrectus without its left stem | Print                                                         |

“Lower notes” stop at a break or at the next quilisma.

- **Q3 follows the Vatican form**, as our other defaults do. The Liber's second
  form (QP-13) can be authored with explicit diamonds in CN-6C.
- **Q1a derives a virga; it does not author one.** No form is stored, and the
  note's form stays “Default”. The counts show what transcribers wrote; print
  confirms it in two readings. No group valid today meets the rule. The alternative is a plain head until the author can
  choose a virga (CN-6C), which would be wrong for most printed cases. The cost
  is that a plain head cannot be chosen there until an explicit square exists.
- **Withheld rules stay withheld.** The notes after a quilisma are read by the
  adopted rules only.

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
   rules Q1 to Q4 when a run starts with a quilisma. Join all parts with the
   general junctions.

An unconstrained unnamed group is one run, so it gives exactly today's result.
There is no parallel resolver: the existing cursor loop gains run limits and
one more row. It must take a run directly, because today's entry function
refuses a run whose contour has a name.

Example, `ef|ghg` (VA-2):

- today: `e`, `fg`, `hg`, that is Punctum, Podatus, Clivis;
- with the break: run `ef` is a Podatus and run `ghg` a Torculus, as printed.
  Rule G12 stays withheld.

Example, `g i(w) j i j` (PN-3): run `g`, then a quilisma run whose next notes
`jij` fall and rise, so by Q4 a quilisma head and a Porrectus, as printed.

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

## 5. What the model cannot express

Breaks only separate. They cannot join notes that automatic rules separate, or
replace one drawing of the same notes by another.

| Wanted                                                                                  | Status                                                 |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Porrectus followed by diamonds (VA-5, OP-1, QP-5); the Liber's Q3                       | CN-6C, explicit diamonds                               |
| A virga inside a group, other than by a derived rule                                    | CN-6C                                                  |
| A square where the default is a diamond, with the same shapes                           | Not planned. BD-1-alt needs only a break               |
| The fitted Scandicus, or a Porrectus flexus, inside a longer group                      | Not expressible: a run does not use whole-figure rules |
| Three squares instead of a Porrectus stroke; the Liber's four-square Torculus resupinus | Not expressible                                        |
| A Clivis or Porrectus with or without its left stem                                     | Not expressible; derived                               |
| Width of a cut; a space inside a group                                                  | Not expressible; a separate question                   |
| Oriscus, salicus, stropha forms, pressus as such                                        | Outside the vocabulary                                 |
| A mora on other notes, liquescence in longer groups, accidentals inside a group         | CN-6D, CN-6E, CN-6F                                    |

If several of the “not expressible” rows prove necessary, a further authored
relationship, such as “draw these notes as one shape”, would need its own
decision. Nothing in this model blocks it.

## 6. Persistence

### 6.1 The risk

The v11 reader decides validity with `validateGroup`, and the v1 to v10 readers
with `isValidNeume`. Both use the live rule tables in `note-forms.ts`,
`mora.ts` and `liquescence.ts`. Widening a table for CN-6 would make old
versions accept files they reject today. So would CN-6D and CN-6E.

### 6.2 Isolation (D8)

| Option                                             | Assessment                                                                                                                                                                                        |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Pass a version into the domain rules            | Puts file history into the domain model, for good                                                                                                                                                 |
| B. Widen, then subtract new features per version   | Every later milestone must remember to add a subtraction. One omission silently widens old readers                                                                                                |
| **C. A frozen copy for the old readers** (advised) | A small module under `persistence/` holds the form, mora and liquescence rules exactly as at `f93c2a7`. Only the v1 to v11 readers (with the draft-v2 recovery check) import it. It never changes |

With C the duplication is deliberate: the module describes the past. The domain
rules become free to change. The figure classifier stays shared, because its
vocabulary is closed; its tests pin it.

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
  groups.
