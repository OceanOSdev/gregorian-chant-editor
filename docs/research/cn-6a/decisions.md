# CN-6A owner decisions

Ten decisions, all **open**. Final acceptance waits for independent review.
Where the owner has stated a preliminary preference (2026-12-24), it is recorded
as that and no more.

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
- **Owner.** No position stated. Design [2.2](design.md#22-deleting-the-note-that-stores-the-break-d1).

## D2. Inserting at a break

Example: `ef|gh`, a new note between `f` and `g`.

- **Alternatives.** (a) Always the left shape. (b) Always the right shape.
  (c) The gesture decides: “after f” is left, “before g” is right.
- **Evidence.** None from sources. In today's code both gestures reach the
  command as the same target, so the choice is lost.
- **Recommendation.** (c), with left as the default when a gesture cannot tell.
- **Limitations.** The insertion target gains a value. Pointer insertion
  stays ambiguous and takes the default.
- **Owner.** No position stated. Design [2.3](design.md#23-inserting-next-to-a-break-d2).

## D3. Splitting at a break, then merging

Example: `ef|ghg` split into `ef` and `ghg`, then merged.

- **Alternatives.** (a) The cut replaces the break and merging gives `efghg`.
  (b) Keep the break, unseen, on the new first note. (c) Every merge makes a
  break.
- **Evidence.** None from sources. (c) would change what merge does today.
- **Recommendation.** (a). Undo restores the break exactly.
- **Limitations.** Split then merge is not a round trip.
- **Owner, preliminary.** Agrees with (a): no hidden state only to make split
  and merge inverses. Design [2.4](design.md#24-splitting-merging-and-undo-d3).

## D4. When a quilisma is valid

- **Alternatives.** (a) Only today's two figures. (b) Any note of any group.
  (c) Wherever the next note is in the same group, higher, not itself a
  quilisma, and not separated by a break.
- **Evidence.** Print: the next note is higher in all 13 new readings.
  Transcription: higher in 3,231 of 3,231 Vatican and 4,077 of 4,080 Liber
  cases; the other 3 have a cut after the quilisma. Two adjacent quilismata
  never occur.
- **Recommendation.** (c).
- **Limitations.** Only “higher” rests on sources. “Same group”, “no break
  between” and “not adjacent” are application rules. The few exceptions were
  not checked in print, and no source outside the Vatican and Solesmes books
  was read.
- **Owner.** Asked for this evidence before a contract; no position stated.
  Design [3.2](design.md#32-when-it-is-valid-d4).

## D5. How a quilisma is drawn by default

- **Alternatives.** (a) Always a separate head. (b) Always under the next note.
  (c) Rules Q1 to Q4: under the next note, unless the melody then falls.
  Within (c), before two or more lower notes: the Vatican's stemmed head, or
  the Liber's second form with an unstemmed head.
- **Evidence.** Print: QP-1 to QP-12 for (c). QP-13 for the Liber's second
  form. Transcription, stemmed against unstemmed: Vatican 626 to 0, Liber 641
  to 163.
- **Recommendation.** (c), with the Vatican form. CN-6C makes the other form
  available through explicit diamonds.
- **Limitations.** The rules were written from these readings, so their
  agreement is not independent validation. No distance was measured. Each
  drawing still needs approval at gate G2.
- **Owner.** No position stated. Design [3.3](design.md#33-how-it-is-drawn-d5-d6).

## D6. A single last note above a quilisma column

Example: `f g(w) h i`, ending the group.

- **Alternatives.** (a) Derive a virga (rule Q1a). (b) A plain head until the
  author can choose a virga in CN-6C.
- **Evidence.** Print: a virga in QP-4 and QP-6. Transcription: 402 of 412
  Vatican and 315 of 370 Liber cases.
- **Recommendation.** (a).
- **Limitations.**
  - The counts show a transcription convention: transcribers wrote the stem
    explicitly. Print confirms it in two readings only.
  - A derived virga is **not** an authored form. Nothing is stored, the note's
    form stays “Default”, and it disappears if the context changes. An
    authored virga stays limited to a one-note group until CN-6C.
  - A plain head cannot be chosen there until an explicit square exists.
  - The 55 plain Liber cases were not read.
- **Preservation.** No group that is valid today meets this rule, so no
  approved engraving changes. CN-6B-2 must show that.
- **Owner, preliminary.** Favors (a), subject to the evidence and to preserving
  approved engraving. Design [3.3](design.md#33-how-it-is-drawn-d5-d6).

## D7. A break before a lower note

Example: `gf|e`.

- **Alternatives.** (a) Allow it. (b) Refuse it, so that lowering a note can be
  refused because of a break. (c) Allow it only after diamonds, where a join
  exists.
- **Evidence. No print example supports it.** Transcription: 15 Vatican and 54
  Liber, against 4,734 and 4,198 before a higher note.
- **Recommendation.** (a), if the drawing passes the test below; else (b).
- **Limitations.** The existing plain spacing (`clear-gap`) is 6 units, the
  same as the space between two groups of a syllable. Drawn with it, a break
  and a cut would look alike.
- **Test at gate G2.** A review sheet shows each case beside the same notes
  with a cut, and beside the uncut, unbroken group. The three must be
  distinguishable at normal size. The first candidate is adjacent columns that
  touch, as shapes do before a higher note (VA-6). If no drawing passes, (a)
  is withdrawn.
- **Owner, preliminary.** Allows it in principle, subject to that review and
  to staying distinct from a cut. Design [2.5](design.md#25-other-cases).

## D8. Isolating the old file readers

- **Alternatives.** (a) Pass a file version into the domain rules. (b) Widen
  the rules, then subtract new features for each old version. (c) A frozen
  copy of today's rules, used only by the v1 to v11 readers.
- **Evidence.** Code: those readers call `validateGroup` and `isValidNeume`,
  which read the live rule tables. Widening a table widens every old reader.
- **Recommendation.** (c), before any rule changes. Native v12 then adds the
  new facts.
- **Limitations.** Deliberate duplication of small tables. Files saved as v12
  do not open in older builds.
- **Owner, preliminary.** v12 accepted in principle for quilisma and breaks.
  The isolation method was requested, not chosen. Design
  [6](design.md#6-persistence).

## D9. Keeping unfinished work out of production

- **Alternatives.** (a) One temporary switch, off in production, removed at
  activation. (b) A long-lived branch. (c) Activate each step as it lands.
- **Evidence.** (a) worked in CN-5B and was removed at CN-5B-8.
- **Recommendation.** (a).
- **Limitations.** Tests must cover both states until the switch is removed.
- **Owner.** No position stated. [Plan](../../plans/cn-6-authored-forms-and-shape-breaks.md#the-temporary-switch-d9).

## D10. What acceptance would mean

- **Alternatives.** (a) Accept ADR 0032 alone, and authorize CN-6B-1 later.
  (b) Accept it and authorize CN-6B-1 together. (c) Ask for changes.
- **Evidence.** The owner asked that design approval, implementation approval
  and production activation stay separate.
- **Recommendation.** (a), after independent review.
- **Limitations.** Accepting the design approves no drawing, no file version
  and no activation.
- **Owner.** Final acceptance pending independent review.
