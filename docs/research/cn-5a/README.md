# CN-5A research: open-ended note groups

Status: **research spike, in review.** Baseline `65864bf` (CN-4 complete).
Nothing here changes production code, the native format, validation, note
entry or any geometry pin. Nothing here is a decision: the proposals are
inputs for the owner and for the next design milestone. CN-5B is not
started or planned here.

- [Reference corpus](corpus.md): sources, reading method, findings.
- [Strategy evaluation](results/evaluation.md) and
  [enumeration check](results/enumeration.md): generated.
- [Experimental drawings](results/svg/) and
  [print comparisons](comparisons/).
- Tools: [`scripts/research/cn-5a/`](../../../scripts/research/cn-5a/README.md).

## Findings in brief

1. **A group should be one neumatic element.** When each strategy is given
   the printed neumatic cuts as group boundaries, the construction inside a
   group is recoverable from pitches: the grammar reproduces 72 of 84 printed
   shapes, and 80 of 84 once authored virgae and quilismata are also given.
   The existing authored group boundary can carry this.
2. **Cuts are not recoverable from pitches.** Given pitches alone, no
   strategy finds more than 76% of the printed boundaries, and the same eight
   pitches have two legitimate engravings in one source. Cuts must be
   authored; a default can only be a starting point.
3. **Longest-prefix segmentation is the weakest strategy** and fails in the
   characteristic ways: it cannot draw any element longer than five notes
   and it breaks staircases and tails at the five-note limit.
4. **Partition search is the best pitch-only segmenter, but only with a
   contour-aware cost.** Minimising figure count, with or without a penalty
   for isolated Puncta, does no better than longest-prefix. Neither
   assumption is supported by the corpus.
5. **A small grammar over the existing elements covers the printed
   constructions**, and stays flat. Ten rules have print evidence; three are
   extrapolations needed for totality, used by 18% of all short contours.
6. **The existing builders are sufficient for almost everything seen.** The
   one missing shape is a standalone quilisma head. What does not generalize
   yet is the junctions: each is written for one figure.

## Method

The corpus holds 14 examples, 179 notes and 84 printed shapes from the 1908
Vatican Graduale and the Gregorio structure document. Each example records
the printed shapes and cuts, read from page images
([corpus](corpus.md#how-the-examples-were-read)).

Each strategy maps pitches and optional authored constraints to a flat list
of parts. It is run three ways:

- **pitches only**: nothing but the note sequence of the syllable member;
- **with cuts**: the printed cuts are given as hard boundaries, so each
  segment is one neumatic element;
- **with cuts and forms**: authored virgae and quilismata are given too.

The result is compared with the print by boundary (recall and precision)
and by shape (same notes, same shape). The tool also resolves all 19,531
pitch sequences of one to seven notes with steps from −2 to +2, checks that
every strategy tiles every group, gives the same result twice and is
transposition-invariant, and draws every grammar result.

## Part 2: the three strategies

Strategies 1 and 2 use the production vocabulary through production code:
a run of notes is a figure when `classifyContour` names it, and it is drawn
as `resolveEngraving` constructs it. Strategy 3 keeps that for a segment
that is a current figure and adds rules for the rest.

| Given               | Strategy                        | Boundaries found | Boundaries in the print | Shapes reproduced | Examples exact |
| ------------------- | ------------------------------- | ---------------- | ----------------------- | ----------------- | -------------- |
| pitches only        | 1 longest-prefix                | 63%              | 63%                     | 36/84             | 2/14           |
| pitches only        | 2 search, fewest figures        | 63%              | 63%                     | 36/84             | 2/14           |
| pitches only        | 2 search, avoid isolated Puncta | 63%              | 65%                     | 38/84             | 3/14           |
| pitches only        | 2 search, contour boundaries    | 76%              | 83%                     | 56/84             | 5/14           |
| pitches only        | 3 grammar                       | 67%              | 72%                     | 45/84             | 4/14           |
| with cuts           | 1 longest-prefix                | 90%              | 89%                     | 63/84             | 6/14           |
| with cuts           | 2 search, contour boundaries    | 89%              | 93%                     | 68/84             | 8/14           |
| with cuts           | 3 grammar                       | 93%              | 97%                     | 72/84             | 9/14           |
| with cuts and forms | 3 grammar                       | 97%              | 100%                    | 80/84             | 12/14          |

The corpus is small and comes from two editions of one tradition. The
numbers rank the strategies; they are not accuracy estimates.

### Strategy 1: longest-prefix over current figures

Agrees with the print where an element is already a current figure, which
is most elements once cuts are given. It differs where:

- an element is longer than five notes: `cd` `ef` `EC` becomes Podatus,
  Podatus, Clivis, losing the diamonds;
- an element is not a current contour: `il` `mLK` (two up, two down) becomes
  Podatus + Clivis + Punctum, and the one-element SL-1 reproduces none of
  its five shapes;
- unisons meet a direction: `kk` `ki` becomes a tristropha and a stray
  Punctum.

Without cuts it also merges across them wherever a longer figure fits.
It is deterministic and cheap, and it is not adequate as a default.

### Strategy 2: whole-group partition search

Every partition of a segment into current figures is scored; the cheapest
wins, and ties go to the longer earlier figure. The cost is a sum of
documented weights
([`partition-search.ts`](../../../scripts/research/cn-5a/strategies/partition-search.ts)):
per figure, per isolated Punctum, and per boundary by where it falls
(at a unison, inside a descent, straight after a peak, inside an ascent,
straight after a low point).

- **Fewest figures** scores exactly as longest-prefix does on this corpus.
- **Avoid isolated Puncta** gains two shapes. The print isolates single
  notes freely: the virga that opens three members, the Punctum before a
  Porrectus, the Punctum `h` between a diamond and a Clivis.
- **Contour boundaries** is the best pitch-only result. It makes a unison
  boundary free, a boundary after a low point free, and a boundary after a
  peak or inside a run expensive. It reproduces five examples exactly from
  pitches alone, among them PN-7, whose six elements are all cut where
  the melody turns upward.

Its limit is the vocabulary: it can only cut, never build. With cuts given
it still cannot draw a six-note element, and it cannot respect a form.

### Strategy 3: construction grammar

A segment that is a current figure keeps its approved construction. Any
other segment is read left to right as melodic arcs, each drawn by one rule
from existing elements (next section).

- **With cuts and forms** it reproduces 12 of 14 examples exactly. The two
  misses are informative, not defects of the rule set:
  - PN-1: the print draws `e` `fh` as Punctum + Podatus. ChantPad’s approved
    engraving of that contour is the fitted Scandicus, which rule G0 keeps.
    This is a difference between an approved ChantPad figure and the
    Vatican print, not something resolution should change silently.
  - BD-1-alt: the alternative engraving turns the third diamond into a
    square Punctum joined to the next shape. Nothing in pitches or cuts
    distinguishes it from BD-1. It needs an authored square form.
- **With pitches only** it is worse than the contour search. Reading
  greedily, it prefers the longer arc: `i j i j g` becomes Punctum +
  Porrectus where the print has Torculus, cut, Clivis. The grammar is a
  constructor for one element, not a segmenter for a syllable.

### What the comparison supports

- Use authored cuts as hard boundaries, and construct inside them.
- Do not maximise figure length, minimise part count or avoid isolated
  Puncta as goals. The corpus contradicts each.
- If a pitch-only default must exist for uncut input, a contour-aware
  search is the best candidate found, at roughly three boundaries in four.
  That is a reasonable automatic default, not source reproduction.
- Exact reproduction needs, beyond cuts: authored virga, quilisma and
  square-versus-diamond forms, and a way to choose an alternative
  construction.

## Proposed engraving rules

Rules of the experimental grammar
([`grammar.ts`](../../../scripts/research/cn-5a/strategies/grammar.ts)),
applied inside one cut-free segment. “Corpus” is the number of printed
shapes the rule produced when given cuts and forms; all were correct.
Confidence reflects the evidence, not the implementation.

| Rule | Statement                                                                                          | Evidence                                                                                                                       | Corpus | Confidence |
| ---- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------ | ---------- |
| G0   | A segment that is a current figure keeps its approved construction                                 | CN preservation contract; ADR 0030                                                                                             | 44     | High       |
| G1   | A repeated pitch starts a new part, at repeated-head spacing, with no cut                          | Print: `kk`+`ki`, `H`+`h`+`hf`, `gf`+`fe`, `igi`+`igi`; Gregorio’s state machine does the same                                 | 3      | High       |
| G2   | An authored quilisma or virga is its own part                                                      | Print: PN-3, PN-4, PN-5, PN-9, PN-11; Gregorio starts a new glyph at a quilisma                                                | 6      | High       |
| G3   | A descent of three or more notes is a stemmed head and diamonds                                    | Existing Climacus; print `jvIG`, `ivHF`, `fvEDC`                                                                               | 2      | High       |
| G4   | Two descending notes are a Clivis                                                                  | Existing Clivis; print throughout                                                                                              | 8      | High       |
| G5   | Down and up again is a Porrectus                                                                   | Existing Porrectus; print `igi`, `jij`                                                                                         | 5      | High       |
| G6   | An ascent is a staircase of Podatus columns; an odd note is a Punctum before the last Podatus      | ADR 0024 (Mocquereau) for four and five notes; structure document (“some puncta and some podatuses”); print `g` `hi`, `e` `fh` | 5      | Medium     |
| G7   | Up one, down one is a Torculus                                                                     | Existing Torculus; print `iji`, `hih`, `efd`, `fhf`                                                                            | 1      | High       |
| G8   | Up one, down one, up again is a Punctum and a Porrectus                                            | ADR 0025 (Liber p. 1002); print `i` `jij`, `g` `hgj`                                                                           | 0      | High       |
| G9   | An even ascent that then falls two or more notes: Podatus columns, then a diamond tail             | ADR 0023; print `jkJIG`, `giGFE`, `jkIH`, `cd` `ef` `EC`                                                                       | 5      | High       |
| G10  | An odd ascent that then falls two or more notes: Podatus columns, then a stemmed head and diamonds | Print `il` `mLK` (one instance)                                                                                                | 2      | Medium     |
| G11  | A Porrectus that then falls two or more notes takes a diamond tail                                 | SL-1 only, a low-confidence reading                                                                                            | 1      | Low        |
| G12? | A longer ascent that falls one note ends in a Clivis                                               | None in the corpus; extends the Scandicus flexus (ADR 0025)                                                                    | 0      | Low        |
| G13? | Down, up, down inside a longer segment is a Porrectus flexus                                       | None in the corpus; the figure itself is approved (ADR 0025)                                                                   | 0      | Low        |

G8 is exercised only through G0 here, because every instance is a current
figure.

Limits of the rule set:

- **G6 beyond five notes is a guess.** Even counts are unambiguous. For
  seven or more notes, where the single Punctum goes has no source.
- **G6 conflicts with an approved figure at three notes.** The staircase
  gives Punctum + Podatus for every three-note ascent; the print agrees at
  (1,2); ChantPad’s approved fitted Scandicus differs. G0 resolves it in
  favour of the approved figure.
- **Diamonds are a resolution choice here, not authored.** Gregorio and
  GABC author them. Deriving them matches ChantPad’s Climacus and Pes
  subpunctis and every print example, but BD-1-alt shows that a square
  note after diamonds is also legitimate.
- **Extrapolated rules matter.** G12? and G13? are needed by 3,440 of the
  19,531 enumerated contours (18%). They need sources before they are
  defaults.

## Part 3: experimental engraving

The drawings place each part with its production builder, unchanged, and
join parts with experimental junctions that restate production arithmetic
outside its original figure
([`render.ts`](../../../scripts/research/cn-5a/render.ts)). Each example has a
[drawing](results/svg/) of the reference and of several strategies. Four
passages are set against the 1908 print:

![Immolatus, first member: print above, experiment below](comparisons/immolatus-1.png)

![Immolatus, second and third members](comparisons/immolatus-2.png)

![Immolatus, fourth member, and “-tus”](comparisons/immolatus-3.png)

![Jubilus, first and second members](comparisons/jubilus.png)

In the experiment a long red tick marks a part after an authored cut and a
short grey tick marks a part joined without one. Ledger lines, signs and
lyrics are not drawn: the harness draws bodies only.

### Elements

- **Sufficient as they are:** Punctum, authored virga, Podatus, Clivis,
  Torculus, Porrectus, Porrectus flexus, Climacus and the diamond tail. The
  drawings read like the print: shapes, stems, diamond slopes and the
  order of constituents match.
- **Sufficient with a lifted limit:** the Climacus builder rejects more
  than four diamonds, although its spacing function does not. No corpus
  example needs more; the enumeration does.
- **Missing:** a standalone quilisma head. Production draws a quilisma only
  inside the quilismatic Podatus and Scandicus. The print joins a quilisma
  to a following Porrectus (PN-3, PN-11) and to a Torculus-like stroke
  (SL-1). The harness draws a Punctum in its place.
- **Not explored:** liquescent endings on longer groups, and forms other
  than virga and quilisma.

### Junctions

| Experimental junction | Restates                            | Generalizes?                                                                                                                                                                                                              |
| --------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| tail                  | `subpunctis-tail`                   | Yes, with one change. Production places the tail in the neume’s frame (first pitch, `leftX`), which assumes the Podatus is the first part. Placed in the frame of the preceding column, it serves any square apex.        |
| after-diamonds        | `resupinus-gap`                     | Yes for placement: last diamond centre + 7 + 6. Production checks four pitches and joins only a Punctum.                                                                                                                  |
| unison                | `repeated-head`                     | Partly. The 18-unit advance fits head after head. After a Clivis or Porrectus the harness uses the part’s right edge plus the same 6-unit gap, which is new.                                                              |
| punctum-porrectus     | `resupinus-stem`                    | Yes for placement. Production requires four pitches and a first part that is the Punctum.                                                                                                                                 |
| column                | `staircase-column`, `flexus-column` | Placement only: the next part starts at the previous part’s right edge. Production indexes columns from `leftX` in 12-unit steps, which holds only while every earlier part is one column wide.                           |
| cut                   | none                                | New. The harness uses 12 and 24 units. The print’s cuts look wider; the structure document gives “half a square note to two square notes” depending on the book. This overlaps derived intra-syllable spacing (ADR 0026). |

What stays specific to current figures:

- **Frames.** `subpunctis-tail`, `staircase-column`, `flexus-column` and
  `resupinus-stem` compute from the neume’s `leftX` or first pitch. A part
  in the middle of a longer group needs the preceding part’s geometry
  instead.
- **Guards.** `flexus-column`, `resupinus-stem` and `resupinus-gap` call
  `fourPitches`; `scandicus-adjacent-pes` requires three.
- **Pointer ownership and obstacles.** Every junction rules targets for
  its own pair, and three own obstacle shafts. The harness draws ink only,
  so none of this was generalized or tested. It is the larger part of the
  work.
- **`scandicus-adjacent-pes`** reapplies the Scandicus vertical split and
  was not reused.

The harness reaches the look of the print without changing a builder, but
it does so by writing new junction code beside the production junctions.
Under ADR 0030 a junction reused outside its pair, or merged with another,
changes approved geometry unless proven equivalent. Generalizing them in
production is therefore a design decision with an equivalence obligation,
not a refactor.

### Flat or nested

Every construction in the corpus, and every one of the 19,531 enumerated
groups, resolved to a flat list of parts over contiguous notes and was
drawn part by part. No case needed a part made of parts. The one thing a
flat list does not express is the difference between a junction inside an
element and a cut between elements; in the harness that is a property of
the boundary (an authored cut), not a level of nesting.

## Part 4: architectural gap analysis

What stops an open-ended group today, by area. “Decision” names what the
design milestone must settle; none is settled here.

| Area                 | Current assumption                                                                                                                                                         | Decision needed                                                                                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain validation    | `GroupNotes` is a tuple of one to five notes; `groupNotes` returns null beyond five; `isValidNeume` accepts only the 14 figures                                            | What a valid open group is: any non-empty sequence, or a bounded one; whether validity depends on resolvability                                                                     |
| Classification       | `classifyContour` knows 19 signatures and returns null above five notes; a group with no figure is invalid                                                                 | Whether an unnamed group has a derived identity at all, and what the 14 names remain for (labels, forms, mora)                                                                      |
| Structural editing   | Insert, split and merge reject a result with no current figure (`unsupported-contour`)                                                                                     | Whether these become total; split and merge are the natural “add cut” and “remove cut” operations                                                                                   |
| Note entry           | Appending rejects at five notes and at an unsupported contour, and tells the user to start a new group                                                                     | When continuous entry starts a new group: never automatically, at a default suggestion, or by an explicit gesture                                                                   |
| Engraving resolution | `resolveEngraving` switches on the kind and is total only over current figures; layout throws otherwise                                                                    | The default construction rules, their sources, and G0-style precedence for current figures                                                                                          |
| Geometry             | Junctions use the neume’s frame and guard on note count; the Climacus builder stops at four diamonds                                                                       | Which junctions are generalized, under what equivalence proof; new junction for a cut-free join of arbitrary parts                                                                  |
| Hit testing          | Each junction partitions pointer targets for its own pair                                                                                                                  | A general ownership rule between adjacent parts that reduces to today’s for current figures                                                                                         |
| Selection            | Neume and range selection bounds come from whole-group geometry                                                                                                            | Likely unaffected; confirm for groups wider than a few columns                                                                                                                      |
| Playback             | One sounding note per authored note, in score order                                                                                                                        | None found. Playback does not read the figure                                                                                                                                       |
| Rhythmic marks       | Mora choices and scope are a table by kind and count; vertical-episema placement has per-kind rules; the Clivis first-note rule and left-of-ink fallback are per kind      | Mora and episema validity for an unnamed group. The Liber shows mora and vertical episemata on interior notes of long groups, which the current tables do not allow                 |
| Authored forms       | `allowedNoteForms` is keyed by kind, index and count: virga and inclinatum only on a one-note group, quilisma only in Podatus and three-note Scandicus; one form per group | Forms on any note of an open group; an explicit square form; several forms in one group                                                                                             |
| Liquescence          | Neume-level, Podatus and Clivis only, folded into the geometry kind                                                                                                        | Liquescence on the last shape of a longer group                                                                                                                                     |
| Accidentals          | Owned per neume, scope per neume (ADR 0021)                                                                                                                                | Whether scope should follow the group when a group becomes a long element; split and merge already guard accidental meaning                                                         |
| Accessibility        | Note labels use five ordinals and figure names; descriptions name the figure                                                                                               | Names and ordinals for an unnamed group of any length                                                                                                                               |
| Lyric anchoring      | Lyrics, divisions and clef changes anchor on neume IDs; two anchor rules (`first-part`, `centre-of-heads`)                                                                 | Unchanged if a syllable remains a run of groups. Confirm the anchor of a long group                                                                                                 |
| Wrapping             | Whole-neume wrapping assumes a group fits a system (ADRs 0010, 0026, 0028)                                                                                                 | Whether a group may break at a part boundary. If a group is one element, the longest seen is ten notes, and the question is less urgent than for a 32-note syllable                 |
| Spacing              | Spacing between groups of one syllable is derived (ADR 0026)                                                                                                               | Whether a cut has an authored size (`/` versus `//`), or stays derived                                                                                                              |
| Serialization        | Native v10 stores a kind and a strict tuple per kind; the reader rejects a kind that is not the figure of its notes                                                        | A v11 group shape without a kind and without the five-note bound; what is never stored (constructions) and what must be (cuts, forms, alternatives)                                 |
| Performance          | Resolution is a constant-size switch                                                                                                                                       | None pressing. The grammar is linear; the search is linear with a constant of five; the whole enumeration of 19,531 groups, five strategies and drawing runs in about three seconds |
| Verification         | The geometry baseline enumerates by kind; supplemental pins cover wider cases                                                                                              | Evidence for each new rule and junction; an inventory for unnamed contours                                                                                                          |

### Are existing group boundaries sufficient?

For an initial implementation, yes, on this evidence.

- Today a syllable is a run of groups (lyric anchors are on group IDs), and
  a group is one figure. If a group is allowed to be any neumatic element,
  the boundary between two groups of one syllable is exactly a neumatic
  cut. No new boundary type is needed to express the corpus.
- With cuts given as group boundaries and nothing else, the grammar
  reproduces 72 of 84 printed shapes, and the unconstrained elements are
  short: the longest print-verified element has six notes, the document’s
  illustrative one ten.
- Split and merge already exist as document transactions with the right
  preservation rules. They are the editing form of adding and removing a
  cut.

For faithful transcription, group boundaries are not enough. The corpus
shows the need for:

- **authored forms on any note**: virga and quilisma (6 shapes here), and
  an explicit square where the default would be a diamond (BD-1-alt);
- **a choice between legitimate constructions** of the same notes
  (Punctum + Podatus versus the fitted Scandicus; Punctum + Porrectus
  versus the Liber’s four-square Torculus resupinus noted in the
  [CN-4 constraints](../../plans/compositional-neume-architecture.md#constraints-carried-from-cn-4));
- **cut size**, if `/` and `//` are to be distinguished;
- **marks on interior notes** of long groups;
- **liquescence on a longer group’s last shape**.

Each is authored information about appearance, the layer ADR 0029 reserves
for CN-6. None requires nesting.

## Open questions for the owner

1. **Is a group one neumatic element?** That is, is the boundary between
   two groups of a syllable the authored cut, with resolution working only
   inside a group? The evidence favours it. The alternative is a group per
   syllable with cuts stored inside it.
2. **What does continuous pitch-first entry do with cuts?** Options: never
   cut automatically (one growing group until the user cuts); suggest cuts
   by a contour heuristic that the user can change; or cut by a fixed rule.
   The best heuristic found is right about three times in four.
3. **Does a current figure always keep its approved construction (G0)?**
   It preserves existing documents. It also means the three-note ascent at
   (1,2) stays fitted where the Vatican print uses Punctum + Podatus.
4. **Are diamonds derived or authored in an open group?** Deriving them
   matches current figures and the print’s defaults. Faithful transcription
   also needs to override them.
5. **How far may default rules run ahead of sources?** G11, G12? and G13?
   and the long-staircase case of G6 have little or no evidence. Options:
   find sources first; ship them as provisional defaults; or fall back to
   separate simple shapes where no sourced rule applies.
6. **May junctions be generalized in production**, and by what equivalence
   proof for current figures, given ADR 0030 decision 3?
7. **Is there a maximum group length**, for layout and wrapping, or does a
   group break at a part boundary?
8. **Is cut size authored?**
9. **What are mora, episema, form and liquescence rules for an unnamed
   group?** The current tables are per kind.
10. **Is the corpus enough?** It is one Alleluia, one melisma and one
    illustration. ECHOES offers about a hundred encoded chants; a second
    printed tradition (the bundled Dominican example’s sources, for
    instance) would test whether the rules are Vatican-specific.

## Recommendation

Next, a **design milestone, not implementation**: an ADR-level proposal
that answers questions 1 to 6, with this report as its evidence. Suggested
content:

1. The group-as-element contract and the entry behaviour for cuts.
2. The default construction rules as a reviewed table: adopt the
   high-confidence rules, and decide the fate of each low-confidence one.
3. A junction generalization plan: which production junctions are restated
   in the preceding part’s frame, with a proof obligation that current
   figures keep their geometry (the baseline and supplemental pins) and
   their pointer targets and obstacles.
4. The validity rules for marks, forms and liquescence on open groups, at
   least as far as “what an open group may carry in its first version”.

Before or alongside it, a short **corpus extension** would lower the risk
of the low-confidence rules: long ascents, ascents that fall one note,
Porrectus followed by diamonds, an accidental inside a syllable, and one
non-Vatican source.

Not recommended yet: any production change, a v11 schema, or CN-5B
planning.

## Reproducing

See the [tool README](../../../scripts/research/cn-5a/README.md). In short:

```sh
npx vitest run --config scripts/research/cn-5a/vitest.config.ts
```

rewrites `results/`. Gregorio is optional: without it the committed glyph
listing is reused.

## Limits of this research

- The corpus is small, from one tradition, and partly read from a
  reproduction. One example is a low-confidence reading.
- The reference shapes were read by the same agent that wrote the
  strategies. The reading was done from the page before the strategies
  existed and was not adjusted afterwards, but it has not been checked by
  a second reader.
- The comparison images were inspected by eye. No measurement of print
  geometry was made, and no production metric is claimed to match the
  print.
- Pointer targets, obstacles, signs, ledgers, lyrics, wrapping and
  accessibility were audited by reading code, not exercised.
- Cut sizes follow GregoBase, not the print.
