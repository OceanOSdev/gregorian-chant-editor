# CN-5B-4 preflight: rhythmic-sign placement

The owner authorized this on 2026-12-20, after the review of PR #199. Before
the domain opens to groups with no figure, this record establishes whether
every requested horizontal episema, vertical episema and mora is placed. It
separates four things:

1. what is established by argument;
2. what is supported by bounded evidence;
3. what was fixed;
4. what remains uncertain.

Groups with no figure are still unreachable in production. Nothing here
changes the domain, commands, persistence or command pins.

## Files

- **`README.md`.** This record, written by hand.
- **`README.generated.md`, `extremes.generated.json`, `svg/`.** Written by
  the audit `scripts/verification/sign-placement/` on the fixed tree. A
  rerun reproduces them, because every sweep is exhaustive or seeded.
- **`preflight/before-*.log`.** The original preflight sweeps B–H on
  `ae3b54c`, before any fix. Only F shows losses. The pre-fix logs of A
  and I were not kept. The audit repeats both with the same generators
  and seed, and the 51 groups of I that now take a further row are the
  51 the preflight found lost.
- **`preflight/experiment.diff`, `preflight/experiment-*.log`.** The
  remedy as first tried in the preflight, and its sweeps.
- **`preflight/*.scratch.ts.txt`.** The preflight's scratch tests, kept
  as text: the original generators, the minimizer and the named-figure
  check.

Regressions run in `npm test`. They are in
[`sign-placement-totality.test.ts`](../../../src/editor/layout/sign-placement-totality.test.ts):

- every recorded loss case, including the three minimized ones;
- the use of a further row;
- determinism;
- both mora invariants.

## 1. Defects resolved

### Horizontal episema silently omitted (fixed)

`addNoteModifiers` tried five distances (16 to 40 units) above and below
the note, then one outer pair shared by the whole group: 16 units above
the body (and the staff) and 14 below it. When three crowded notes had all
taken those, the loop ended and drew nothing. No error was thrown.

**Measured loss before the fix:**

- 27 of 6,900 groups in sweep F;
- 51 of 40,000 groups of 6–12 notes in sweep I, about 0.13%;
- none in the exhaustive sweeps of 2–5 notes.

**Three minimized repros.** The notation lists the pitches, then the marks:
H is a horizontal episema, V a vertical one, M a mora and - no mark.

| Case                               | Group               | Marks             | Lost         |
| ---------------------------------- | ------------------- | ----------------- | ------------ |
| [minimized-1](svg/minimized-1.svg) | 3,6,7,9,12,3        | - H H H - -       | one of three |
| [minimized-2](svg/minimized-2.svg) | 5,0,2,3,4,7,3       | - H H H H - -     | one of four  |
| [minimized-3](svg/minimized-3.svg) | 3,2,3,4,7,8,10,11,3 | - - - H H H - - - | one of three |

Every case is lost on a group with no figure. No named figure lost a sign
in any sweep of the preflight.

**The fix** (design section 4.1, refined; `note-modifiers.ts`):

- The existing candidates, and their order, are unchanged.
- Only when all of them fail does the rule try further pairs, outward
  from the outer pair, 6 units apart. With N episemata already placed in
  the group, it tries at most 2N + 1 pairs.
- One pair is always free (section 2). The invariant error after the
  loop is therefore unreachable; it stands only behind the argument.

**After the fix:**

- 0 losses in every sweep;
- the same 27 cases of sweep F and 51 of sweep I now take a further row.

**Compatibility.** Placements made before the fix are unchanged, because
the new rows come only after every old one fails:

- The 295,090-case geometry baseline is IDENTICAL against both `3623ba7`
  and `ae3b54c`. It covers every named figure and mark combination.
- The 58-case layout baseline is IDENTICAL against both.

**Flag for review.** The fallback is written for every group, not only
groups with no figure, because the predicate does not know the kind. No
named figure reaches it in any sweep or baseline. Its geometry stays
identical, as above.

### Mora silently omitted (fixed as invariants)

The mora pass had three silent paths:

- three or more marked notes (no branch);
- a pair with no common column;
- a single mark with no column.

Each now throws an `Invariant:` error. These are invariants, not validity
rules. The cases are as follows:

- Named mora scopes mark at most two notes.
- Groups with no figure accept a mora only on the final note (design
  section 4.2).
- Columns cannot run out (section 2).

Named outcomes are unchanged (both baselines IDENTICAL), and so is the
final-only rule for groups with no figure. Tests show that three marks
throw, both on a group with no figure and on a named Torculus. They also
show that a single mora on any note of every short group with no figure
is placed.

## 2. Established by argument

### Horizontal episema: always placed

These facts come from the predicates in `note-modifiers.ts`.

**The rows clear the body, ledgers and staff.** The outer pair is
`above = min(body top − 16, bottom line − 88)` and
`below = max(body bottom + 14, bottom line + 16)`. A row is a 12 × 2
rectangle at that height.

- _Body and ledgers._ An above row ends at least 14 units above the
  body's top. A below row begins at least 14 below its bottom. The
  `clear` predicate inflates by 2, so neither touches body ink. Ledger
  strokes lie between the staff and their note, so they lie within the
  body's height, and neither row touches them.
- _Staff._ The top line is at bottom − 72. An above row ends at least 14
  units above it, and a below row begins at least 16 below the bottom
  line. Both are outside the ±1 band of `clear`.
- _Further rows_ only move outward, so all of this holds for them too.

**Free rows are always left.** Before the episema pass there are no signs.
Mora and vertical ticks are placed after it, and accidentals later still.
So when an episema is placed, the only signs are the N episemata already
placed.

- An episema at height y₀ blocks a candidate row at y only if
  |y − y₀| < 4. That is a 2-unit stroke plus the 2-unit clearance.
- Rows 6 units apart can have at most two inside an open interval of
  length 8. So N episemata block at most 2N above rows.
- The above rows alone, 2N + 1 of them, include a free one. This holds
  whatever the horizontal positions are, and the row's own x never
  matters.

**Bounds.** The worst case is N = 254 on a 255-note group: 509 rows, the
last 3,048 units beyond the outer pair. The canvas and music band rules
are unchanged and contain this; see section 3 for what is actually
reached. The 6-unit step is the smallest step for which each episema
blocks at most two rows: a 2-unit stroke plus 2 × 2 units of clearance.

### Mora: never exhausted

- The candidate columns run from occupied right edges plus 3. The last
  column is 3 units right of all ink and every sign placed so far, so it
  is always clear horizontally.
- The dot's row is the note's space, or the space beside its line
  (`row()`). Its 4-unit dot then sits 12 units from any line or ledger
  stroke.
- So a single mark and a pair always find the last column, and the new
  column errors cannot fire. The three-mark error is the only reachable
  one, and only on input that validity already forbids.

### Same-column ownership

The rule that a vertical tick never passes another note's head in its
column is enforced by the predicate. It is not an argument about
availability. Every sweep checks two things about ownership:

- each note carries sign bounds exactly when it is marked;
- each kind is placed once per marked note.

The audit does not check that a sign is drawn nearest its own note.

## 3. Supported by bounded evidence

The audit drew 7,980,743 groups with production geometry (sweeps A–N).
It then laid out 180 documents twice (M). Full tables are in
[README.generated.md](README.generated.md).

**Failures after the fix: none.** This covers every check:

- a sign lost;
- an overlap with ink, ledger, staff line or another sign;
- a horizontal episema on no candidate row;
- a marked note without sign bounds, or an unmarked note with them;
- non-determinism.

**Exhaustive sweeps.** Every mark subset (H, V, M) was tried on:

- 2–5 notes, steps −2..+2 (A);
- 2–4 notes, ±4 (B);
- 2–3 notes, ±8 (C);
- six registers (D);
- six notes of repeated pitches (E);
- 2–4 notes, ±3, and five notes, ±2, in five registers (N).

No further row is ever needed in these sweeps.

**Seeded sweeps.** The preflight's generators and seeds are unchanged:

- F: 6–255 notes, seed 20261220;
- G: repeated units through 255 notes, every mark at once;
- H: accidentals, seed 4242;
- I: 40,000 groups of 6–12 notes, seed 777.

**Adversarial sweeps.**

- J: every fallback case, with V added to every note and with V alone.
- K: 24 hill-climbs, seed 5151, maximizing the latest vertical candidate
  used.

**Further-row extent.** No case needs more than one row beyond the outer
pair (row 1). The furthest further-row episema is 269 units from its
note, on a 46-note group (F and J). The furthest outer-pair (row 0)
episema, a placement already made before the fix, is 359 units from its
note.

**Vertical episema.**

| Property                             | Observed                                                 | Sweeps     |
| ------------------------------------ | -------------------------------------------------------- | ---------- |
| Notes in one 7-unit column           | at most 2                                                | all        |
| Least column spacing between anchors | 10.5 units                                               | all        |
| Latest candidate used, of 120        | 98: left of ink, 9 units left of the note, 18 above      | A, H, K, N |
| Left-of-ink ticks                    | 2,560 (A), 100 (H), 394 (K), 2,560 (N); all at offset −9 |            |
| Exhaustion (throw)                   | none, including 22,886 hill-climb groups                 | K          |

The −15 left-of-ink offset was never used. A separate search of 33,792
drawings, of 2–3 notes, steps ±6, in eleven extreme registers, found no
left-of-ink tick at all.

**Prefix accidentals beside left-of-ink ticks (L).** The audit drew 2,000
groups that have a left-of-ink tick, 60,288 drawings in all. Each was
drawn with a flat and with a natural, owned in turn by each pitch of the
group. Each was drawn alone and with a second prefix sign at each pitch.

- Overlaps: 0.
- Least separation: 4.25 units ([closest-prefix-accidental](svg/closest-prefix-accidental.svg),
  `0,1,2,0,-2 | - HV H - -` with a flat at position 1).

**Rendered containment (M).** 180 documents were each laid out twice:

- every fallback case from A–I;
- two groups each of 46, 64, 128 and 255 notes in three registers.

All of these hold:

- Layout is deterministic.
- No ink falls outside the music band (`canonicalMusicBand`, ±1,200
  around the staff), the system or the canvas.
- No sign falls below the lyric row's top.
- No sign is lost, and each lies on its own note.

Signs reach at most 201 units above the top staff line and 201 below the
bottom line, far inside the band. The pathological-pitch safeguards are
untouched.

## 4. Remaining uncertainty

**Vertical episema: not shown total.** Ticks have a fixed set of local
candidates (60, then the same 60 left of the ink). The same-column rule
can forbid both sides of a note between two others. No argument bounds
this, and the evidence above is all there is. It never fails silently:
it throws (`No local vertical episema placement`).

If a counterexample is found, the alternatives are these:

- **(a)** An outward ladder after both passes, as for the horizontal
  episema. It would be total by the same argument and leave every
  current placement unchanged.
- **(b)** A validity rule rejecting such groups. This is a notation
  judgement, which the owner would need to make.
- **(c)** Keep the throw. It is loud but blocks the edit.

None is implemented. The owner asked for no new algorithm here.

**Prefix accidental beside a left-of-ink tick: not guaranteed by
construction.** The prefix glyph's right edge is 8 units left of the body.
A tick at the −15 offset can end 0.25 to 1.75 units short of it, which is
inside the 2-unit clearance used elsewhere. That offset
was never observed, and every observed case keeps at least 4.25 units.
Nothing is changed without a concrete defect.

**Other limits:**

- The horizontal argument does not consider readability. It does not
  check whether an episema 269 units away still reads as belonging to its
  note. The drawings ([largest-further-row-distance](svg/largest-further-row-distance.svg),
  [largest-row-0-distance](svg/largest-row-0-distance.svg)) show the
  extremes for the owner's judgement. The row-0 distance predates this
  change.
- Named figures reach no new code path in any sweep or baseline. That is
  evidence, not proof, for kinds whose geometry might someday crowd.

## Drawings

Red: horizontal episemata. Blue: vertical. Green: mora. Purple:
accidentals.

- [minimized-1](svg/minimized-1.svg), [minimized-2](svg/minimized-2.svg),
  [minimized-3](svg/minimized-3.svg): the losses, now placed.
- [largest-row-1](svg/largest-row-1.svg), [largest-row-2](svg/largest-row-2.svg),
  [largest-row-3](svg/largest-row-3.svg): cases using further rows.
- [largest-further-row-distance](svg/largest-further-row-distance.svg),
  [largest-row-0-distance](svg/largest-row-0-distance.svg): the farthest
  episemata.
- [most-crowded-vertical](svg/most-crowded-vertical.svg): the latest
  vertical candidate used.
- [closest-prefix-accidental](svg/closest-prefix-accidental.svg): the least
  prefix separation.

## Protocol

```sh
npx vitest run --config scripts/verification/sign-placement/vitest.config.ts
```

This takes about 13 to 15 minutes locally and rewrites the generated
files. The runs on this tree reproduced the same counts. Corrections to
the audit's own bookkeeping were made before the final run:

- sign ownership is counted in placement order;
- row-0 and further-row distances are separated;
- the 6-unit row index is decoded exactly.

None of them changed a placement.
