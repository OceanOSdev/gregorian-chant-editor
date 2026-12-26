# CN-6A owner decisions

Ten decisions. Owner positions are those of 2026-12-25. **Final acceptance of
the package waits for review of this revision.**

| Decision                | Owner                                                                         |
| ----------------------- | ----------------------------------------------------------------------------- |
| D1, D2, D3, D8, D9, D10 | Approved                                                                      |
| D4                      | Approved as the initial application contract, not as a historical prohibition |
| D5                      | **Open.** Clarified below for review                                          |
| D6                      | Approved in principle, subject to the clarification below and to the drawing  |
| D7                      | Approved on condition that a drawing is approved                              |

“Print” means read from a page image. “Transcription” means counted in
GregoBase, which records what transcribers encoded. See the
[evidence](evidence.md). `|` is a shape break, `(w)` a quilisma.

## D1. Deleting the note that stores a break

Example: `ef|ghg`, delete the first `g`.

- **Alternatives.** (a) The break goes too: `efhg`. (b) The boundary stays:
  `ef|hg`. (c) Refuse the deletion.
- **Evidence.** None from sources; this is an editing question. ADR 0029
  forbids silently moving marks between notes.
- **Recommendation.** (b). A break is a boundary, and both sides still exist.
- **Limitations.** The stored field moves to another note, so ADR 0032 must
  say why that is not the transfer ADR 0029 forbids. If nothing is left on one
  side, the break ends, with a message.
- **Owner.** Approved, with the documented rules for when a boundary ends or two become
  one. Design [2.2](design.md#22-deleting-the-note-that-stores-the-break-d1).

## D2. Inserting at a break

Example: `ef|gh`, a new note between `f` and `g`.

- **Alternatives.** (a) Always the left shape. (b) Always the right shape.
  (c) The gesture decides: “after f” is left, “before g” is right.
- **Evidence.** None from sources. In today's code both gestures reach the
  command as the same target, so the choice is lost.
- **Recommendation.** (c), with left as the default when a gesture cannot tell.
- **Limitations.** The insertion target gains a value. Pointer insertion
  stays ambiguous and takes the default.
- **Owner.** Approved, with the documented default for ambiguous gestures. Design [2.3](design.md#23-inserting-next-to-a-break-d2).

## D3. Splitting at a break, then merging

Example: `ef|ghg` split into `ef` and `ghg`, then merged.

- **Alternatives.** (a) The cut replaces the break and merging gives `efghg`.
  (b) Keep the break, unseen, on the new first note. (c) Every merge makes a
  break.
- **Evidence.** None from sources. (c) would change what merge does today.
- **Recommendation.** (a). Undo restores the break exactly.
- **Limitations.** Split then merge is not a round trip.
- **Owner.** Approved: no hidden state that would restore the break on merging. Design [2.4](design.md#24-splitting-merging-and-undo-d3).

## D4. When a quilisma is valid

- **Alternatives.** (a) Only today's two figures. (b) Any note of any group.
  (c) Wherever the next note is in the same group, higher, not itself a
  quilisma, and not separated by a break.
- **Evidence.** Print: the next note is higher in all 15 new readings.
  Transcription: higher in 3,231 of 3,231 Vatican and 4,077 of 4,080 Liber
  cases; the other 3 have a cut after the quilisma. Two adjacent quilismata
  never occur.
- **Recommendation.** (c).
- **Limitations.** Only “higher” rests on sources. “Same group”, “no break
  between” and “not adjacent” are application rules. The few exceptions were
  not checked in print, and no source outside the Vatican and Solesmes books
  was read.
- **Owner.** Approved as the supported application contract, not as a universal
  historical prohibition.
  Design [3.2](design.md#32-when-it-is-valid-d4).

## D5. How a quilisma is drawn by default

- **Alternatives.** (a) Always a separate head. (b) Always under the next note.
  (c) Under the next note, unless the melody then falls; then a separate head.
  Within (c), before two or more lower notes: the Vatican's stemmed head, or
  the Liber's second form with an unstemmed head.
- **Clarified: what is prescribed.** Only the quilisma itself (column or head),
  the missing left stem after a head, and the virga of D6. The existing open
  procedure decides every other shape. Q1 to Q4 name outcomes.
- **Consequence.** A fall and a rise give a Porrectus only when no fall comes
  after them:

  | Notes       | Shapes                 | Print                                   |
  | ----------- | ---------------------- | --------------------------------------- |
  | `e(w)fef`   | Head, Porrectus        | Agrees (QP-7, 12)                       |
  | `e(w)fefed` | Head, Clivis, Climacus | Agrees (QP-15)                          |
  | `e(w)fefe`  | Head, Clivis, Clivis   | **Differs** (QP-14): a Porrectus flexus |

- **The gap at QP-14.** (i) Accept it for CN-6B. (ii) Add a rule for this one
  contour after a quilisma. (iii) Let runs use the whole Porrectus flexus. (ii)
  and (iii) would be new defaults from one reading, and (iii) would also
  change what follows a break. G13 does not help: it covers a
  different contour. Recommendation: (i).
- **Evidence.** Print: QP-1 to QP-12 and QP-15 for (c). QP-13 for the Liber's
  second form. Transcription, stemmed against unstemmed: Vatican 626 to 0, Liber
  641 to 163. The contour of QP-14 occurs once in the Vatican and twice in the
  Liber.
- **Recommendation.** (c), with the Vatican form. CN-6C makes the Liber's form
  available through explicit diamonds.
- **Limitations.** The rules were written from QP-1 to QP-13, so agreement there
  is not independent validation. QP-14 and QP-15 were read afterwards: one
  agrees and one does not. No distance was measured. Each drawing needs approval
  at gate G2.
- **Owner.** Pending this clarification. Design [3.3](design.md#33-how-it-is-drawn-d5-d6).

## D6. A single last note above a quilisma column

Example: `f g(w) h i`, ending the group.

- **Alternatives.** (a) Derive a virga at the end of the **group**. (b) Derive it
  at the end of any **run**, also before a break or another quilisma. (c) A plain
  head until the author can choose a virga in CN-6C.
- **Clarified.** The first version said “group” and its prototype did (b). Both
  now do (a).
- **Evidence.** All of it is at the end of an element. Print: a virga in QP-4 and
  QP-6. Transcription: 402 of 412 Vatican and 315 of 370 Liber cases. No source
  has the case that (b) adds: such a note followed by another quilisma.
- **Recommendation.** (a).
- **Limitations.**
  - The counts show a transcription convention: transcribers wrote the stem
    explicitly. Print confirms it in two readings only.
  - A derived virga is **not** an authored form. Nothing is stored, the note's
    form stays “Default”, and it disappears if the context changes. An authored
    virga stays limited to a one-note group until CN-6C.
  - There is no direct control for a plain head. A break before the note gives
    one as a side effect.
  - The 55 plain Liber cases were not read.
- **Preservation.** No group that is valid today meets this rule, so no approved
  engraving changes. CN-6B-2 must show that.
- **Owner.** Approved in principle, subject to this clarification and to the
  drawing. Design [3.3](design.md#33-how-it-is-drawn-d5-d6).

## D7. A boundary before a lower note

Examples: `gf|e` (an authored break) and `gf(w)g` (a quilisma, no break).

- **Alternatives.** (a) Allow it. (b) Refuse explicit breaks there, so that
  lowering a note can be refused because of a break. (c) Allow it only after
  diamonds or between some shapes.
- **Evidence. No print example supports it.** Transcription, for breaks: 15
  Vatican and 54 Liber, against 4,734 and 4,198 before a higher note. For a
  quilisma below the note before: none in either book.
- **Recommendation.** (a), if the drawing passes the test below.
- **Limitations.** Every junction available today leaves 6 units there, also
  after diamonds. That is exactly the space between two groups of a syllable, so
  a boundary drawn with it would look like a cut.
- **Test at gate G2**, for explicit **and** implicit boundaries. The review sheet
  shows each case beside the same notes with a cut. The two must be visibly
  different at normal size. The first candidate is columns that touch, as shapes
  do before a higher note (VA-6).
- **Redundant breaks are not affected.** They are compared with the unbroken
  group, and there an identical drawing is right. A break before a lower note is
  redundant only on a quilisma that already descends, and that boundary must
  itself differ from a cut.
- **If no drawing passes.** The validity and drawing alternatives return to the
  owner (design 2.6). Nothing is refused or accepted by default.
- **Owner.** Approved on condition of the drawing. Design
  [2.6](design.md#26-boundaries-that-descend-d7).

## D8. Isolating the old file readers

- **Alternatives.** (a) Pass a file version into the domain rules. (b) Widen
  the rules, then subtract new features for each old version. (c) A frozen
  copy of today's rules, used only by the v1 to v11 readers.
- **Evidence.** Code: those readers call `validateGroup`, `isValidNeume` and
  other live domain functions. Widening any of them widens every old reader. The
  design lists the whole path, not only the three rule tables.
- **Recommendation.** (c), before any rule changes. Native v12 then adds the
  new facts.
- **Limitations.** Deliberate duplication of small tables. Files saved as v12
  do not open in older builds.
- **Owner.** Approved: isolation by frozen rules. Design
  [6](design.md#6-persistence).

## D9. Keeping unfinished work out of production

- **Alternatives.** (a) One temporary switch, off in production, removed at
  activation. (b) A long-lived branch. (c) Activate each step as it lands.
- **Evidence.** (a) worked in CN-5B and was removed at CN-5B-8.
- **Recommendation.** (a).
- **Limitations.** Tests must cover both states until the switch is removed.
- **Owner.** Approved. [Plan](../../plans/cn-6-authored-forms-and-shape-breaks.md#the-temporary-switch-d9).

## D10. What acceptance would mean

- **Alternatives.** (a) Accept ADR 0032 alone, and authorize CN-6B-1 later.
  (b) Accept it and authorize CN-6B-1 together. (c) Ask for changes.
- **Evidence.** The owner asked that design approval, implementation approval
  and production activation stay separate.
- **Recommendation.** (a), after independent review.
- **Limitations.** Accepting the design approves no drawing, no file version
  and no activation.
- **Owner.** Approved: design, implementation and activation are authorized
  separately.
