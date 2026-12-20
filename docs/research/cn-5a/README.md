# CN-5A research: open-ended note groups

Status: **research spike, merged (PR #193, `9b8c8a0`).** Accepted by the
owner as research evidence, not as an engraving specification. Baseline
`65864bf` (CN-4 complete). The design that follows from it is proposed in
the [CN-5A.3 design](design.md), accepted with ADR 0031.
Nothing here changes production code, the native format, validation, note
entry or any geometry pin. Nothing here is a decision: the proposals are
inputs for the owner and for the next design milestone. CN-5B is not
started or planned here.

- [Reference corpus](corpus.md): sources, reading method, findings.
- [Strategy evaluation](results/evaluation.md),
  [enumeration check](results/enumeration.md) and
  [GregoBase pattern counts](results/gregobase-mining.md): generated.
- [Results as first reviewed](results/history/): kept as evidence.
- [CN-5A.3 design](design.md), accepted with
  [ADR 0031](../../adrs/0031-open-ended-note-groups-as-neumatic-elements.md)
  and the [musical review appendix](musical-review.md).
- [Junction inventory and long-group widths](results/junctions.md):
  generated, added for the design proposal.

**Changed in the harness since the merge**, for the design proposal. The
results as merged are in the history of PR #193.

- A Porrectus is now chosen only when no descent follows it (rules G8 and
  G13 defer it). Before, a Porrectus could be followed by a lower part, a
  join no junction was designed for. No result given the printed cuts
  changes. With pitches only the grammar now reproduces 62 of 107 shapes
  where it reproduced 60, and the share of enumerated contours that take
  the fallback is 14% where it was 12%.
- The notes before the apex of a fallback ascent use the same pattern as
  any other ascent.
- The rising-Porrectus join applies after any square part
  (see “Junctions”).
- [Experimental drawings](results/svg/) and
  [print comparisons](comparisons/).
- Tools: [`scripts/research/cn-5a/`](../../../scripts/research/cn-5a/README.md).

## Findings in brief

1. **A group should be one neumatic element.** Given the printed neumatic
   cuts as group boundaries, the grammar adds no cut of its own and
   reproduces 90 of 107 printed shapes, and 98 of 107 once authored virgae
   and quilismas are also given. The existing authored group boundary can
   carry this.
2. **Cuts are not recoverable from pitches.** The best pitch-only segmenter
   finds 28 of the 40 printed cuts and predicts 58: fewer than half of its
   cuts are in the print. Cuts must be authored.
3. **Segmenting into current figures is the wrong model for an element.**
   Even with every printed cut given, strategies 1 and 2 add 23 to 26 cuts
   that are not in the print, because they can only draw what is a current
   figure and space the rest apart.
4. **Neither minimising figure count nor avoiding isolated Puncta is
   supported.** Both score as longest-prefix does, or barely better.
5. **A small grammar over the existing elements covers the printed
   constructions**, and stays flat. Its rules are not all of one standing:
   some hold in every source read, two depend on the edition, and both
   rules that the first version of this report extrapolated without a
   source were contradicted by the first print examples found for them.
6. **Unsourced contours need a plain fallback, not a guessed figure.** The
   revised grammar has one: 14% of all short contours take it.
7. **The existing builders are sufficient for almost everything seen.** The
   one missing shape is a standalone quilisma head. What does not
   generalize yet is the junctions, and the new examples need junction
   pairs that no current figure has.

### What changed after the first review

The first version of this report is PR #193 at `d0ef900`; its generated
results are kept under [`results/history/`](results/history/).

- **The boundary metric was misnamed.** “Boundaries found” compared every
  part start with every printed boundary, cut or not. It did not measure
  cut recovery, and the statement that the contour search “finds 76% of
  the printed boundaries”, read as cuts, was wrong. The evaluation now
  reports neumatic cuts and construction boundaries separately, and says
  where a strategy predicts no cuts. The old metric is kept, named for what
  it is, in the generated evaluation.
- **Changed conclusion: the pitch-only default.** The first report called
  the contour search “right about three times in four” and a reasonable
  automatic default. Measured as cuts, it recovers 70% of them at 48%
  precision. It is not a reasonable source of stored boundaries.
- **New conclusion: figure segmentation adds cuts.** Not visible in the old
  metric; see finding 3.
- **Shape comparison is reported twice**, normalised and strict.
- **The drawings now space each strategy as it intends**: strategies 1 and
  2 are drawn with a gap at every figure boundary they choose.
- **BD-1 and BD-1-alt.** The first report said nothing in pitches or cuts
  distinguishes them. The corpus records different cuts. Corrected under
  [strategy 3](#strategy-3-construction-grammar).
- **The corpus grew by eight examples** from 14 to 22, with a second
  printed tradition. Rules `G12?` and `G13?` were replaced; G10 and G11
  were re-graded. The numbers in this report are for the 22 examples and
  are not comparable with the earlier tables.

## Method

The corpus holds 22 examples, 230 notes, 107 printed shapes and 40 printed
cuts, from the 1908 Vatican Graduale, the 1950 Dominican Graduale and the
Gregorio structure document. Each example records the printed shapes and
cuts, read from page images
([corpus](corpus.md#how-the-examples-were-read)).

Each strategy maps pitches and optional authored constraints to a flat list
of parts. It is run three ways:

- **pitches only**: nothing but the note sequence of the syllable member;
- **with cuts**: the printed cuts are given as hard boundaries, so each
  segment is one neumatic element;
- **with cuts and forms**: authored virgae and quilismas are given too.

The comparison with the print keeps four things apart:

- **Neumatic cuts.** Strategies 1 and 2 predict a cut wherever they start a
  new figure, because ChantPad spaces separate figures of one syllable
  apart. Strategy 3 predicts none: it draws whatever lies between two given
  cuts as one element. Where cuts are given, a strategy can only add wrong
  ones, and those are counted.
- **Construction boundaries**: boundaries between shapes with no cut.
- **Shapes, normalised**: same notes and same shape, where a virga or
  quilisma counts as a square head unless forms were given and a
  liquescent Podatus counts as a Podatus.
- **Shapes, strict**: the same without those allowances.

Rendering limitations and substitutions are listed separately in the
[evaluation](results/evaluation.md#rendering-limitations-and-substitutions).

The tool also resolves all 19,531 pitch sequences of one to seven notes
with steps from −2 to +2, checks that every strategy tiles every group,
gives the same result twice and is transposition-invariant, and draws
every grammar result.

## Part 2: the three strategies

Strategies 1 and 2 use the production vocabulary through production code:
a run of notes is a figure when `classifyContour` names it, and it is drawn
as `resolveEngraving` constructs it. Strategy 3 keeps that for a segment
that is a current figure and adds rules for the rest.

| Given               | Strategy                        | Cut recall    | Cut precision | Construction-boundary recall | Construction-boundary precision | Shapes, normalised | Shapes, strict | Examples exact |
| ------------------- | ------------------------------- | ------------- | ------------- | ---------------------------- | ------------------------------- | ------------------ | -------------- | -------------- |
| pitches only        | 1 longest-prefix                | 14/40 (35%)   | 14/50 (28%)   | 21/45 (47%)                  | 21/38 (55%)                     | 41/107             | 40/107         | 2/22           |
| pitches only        | 2 search, fewest figures        | 14/40 (35%)   | 14/50 (28%)   | 21/45 (47%)                  | 21/38 (55%)                     | 41/107             | 40/107         | 2/22           |
| pitches only        | 2 search, avoid isolated Puncta | 15/40 (38%)   | 15/50 (30%)   | 19/45 (42%)                  | 19/33 (58%)                     | 44/107             | 43/107         | 4/22           |
| pitches only        | 2 search, contour boundaries    | 28/40 (70%)   | 28/58 (48%)   | 13/45 (29%)                  | 13/22 (59%)                     | 66/107             | 66/107         | 7/22           |
| pitches only        | 3 grammar                       | not predicted | not predicted | 35/45 (78%)                  | 35/81 (43%)                     | 62/107             | 61/107         | 9/22           |
| with cuts           | 1 longest-prefix                | given         | 23 added      | 24/45 (53%)                  | 24/26 (92%)                     | 71/107             | 67/107         | 6/22           |
| with cuts           | 2 search, contour boundaries    | given         | 26 added      | 14/45 (31%)                  | 14/17 (82%)                     | 78/107             | 74/107         | 10/22          |
| with cuts           | 3 grammar                       | given         | none added    | 37/45 (82%)                  | 37/41 (90%)                     | 90/107             | 86/107         | 15/22          |
| with cuts and forms | 3 grammar                       | given         | none added    | 40/45 (89%)                  | 40/42 (95%)                     | 98/107             | 97/107         | 18/22          |

“Examples exact” is the normalised count; the strict counts and the other
rows are in the [evaluation](results/evaluation.md#summary).

How to read it:

- Strategy 3’s low pitch-only construction-boundary precision is the cost
  of not predicting cuts: it joins across every printed cut, so many of its
  joins fall where the print has a space.
- The corpus is small. Two of its sources are editions of one tradition and
  two examples come from a second. The numbers rank the strategies; they
  are not accuracy estimates.
- Rules G12 and G13 were written after reading two of the new examples.
  The grammar exactly as first reviewed reproduces five of the eight new
  examples
  ([table](results/evaluation.md#examples-added-after-the-first-review-given-cuts-and-forms));
  that is the fairer measure of how the rules generalize.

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

Without cuts it also merges across them wherever a longer figure fits:
it finds 14 of 40 cuts, and 36 of its 50 are not in the print. With every
cut given it still starts 23 further figures inside printed elements. It is
deterministic and cheap, and it is not adequate as a default.

### Strategy 2: whole-group partition search

Every partition of a segment into current figures is scored; the cheapest
wins, and ties go to the longer earlier figure. The cost is a sum of
documented weights
([`partition-search.ts`](../../../scripts/research/cn-5a/strategies/partition-search.ts)):
per figure, per isolated Punctum, and per boundary by where it falls
(at a unison, inside a descent, straight after a peak, inside an ascent,
straight after a low point).

- **Fewest figures** scores exactly as longest-prefix does on this corpus.
- **Avoid isolated Puncta** gains three shapes. The print isolates single
  notes freely: the virga that opens three members, the Punctum before a
  Porrectus, the Punctum `h` between a diamond and a Clivis.
- **Contour boundaries** is the best pitch-only result. It makes a unison
  boundary free, a boundary after a low point free, and a boundary after a
  peak or inside a run expensive. It finds 28 of the 40 printed cuts, but
  30 of its 58 cuts are not printed ones: where the print joins shapes
  inside an element, it spaces them. It reproduces seven examples exactly
  in shape, among them PN-7, whose six elements are all cut where the
  melody turns upward.

Its limit is the vocabulary: it can only cut, never build. With cuts given
it still cannot draw a six-note element, it adds 26 cuts of its own, and
it cannot respect a form.

### Strategy 3: construction grammar

A segment that is a current figure keeps its approved construction. Any
other segment is read left to right as melodic arcs, each drawn by one rule
from existing elements (next section).

- **With cuts and forms** it reproduces 18 of 22 examples exactly. The four
  misses are informative:
  - PN-1: the print draws `e` `fh` as Punctum + Podatus. ChantPad’s approved
    engraving of that contour is the fitted Scandicus, which rule G0 keeps.
    This is a difference between an approved ChantPad figure and the
    Vatican print, not something resolution should change silently.
  - BD-1-alt: BD-1 and BD-1-alt differ in two recorded ways. BD-1 has a
    cut after the fifth note and BD-1-alt has none, so the cut does
    distinguish them. What the cut does not supply is BD-1-alt’s fifth
    note: a square Punctum joined to the Porrectus, where the grammar,
    given no cut, continues the diamonds (`pes:jk tail:jig por:hfg`). The
    reference records that square, but the forms a strategy is given are
    virga and quilisma only. It needs an authored square form.
  - VA-3: the print draws down, up and a descent as a Clivis and a stemmed
    Climacus; the grammar draws a Porrectus with diamonds (rule G11). The
    stem on the third note is an authored form that the reference notation
    folds into the Climacus, so it is not passed to the strategy. Both
    constructions are common in the Vatican transcriptions.
  - OP-2: the Dominican print draws three ascending notes and a tail as
    Punctum, Podatus and diamonds; the grammar follows the Vatican print
    (rule G10). A low-confidence reading.
- **With pitches only** it predicts no cuts and so draws a whole member as
  one element: `i j i j g` becomes Punctum + Porrectus where the print has
  Torculus, cut, Clivis. The grammar is a constructor for one element, not
  a segmenter for a syllable.

### What the comparison supports

- Use authored cuts as hard boundaries, and construct inside them.
- Do not segment an element into current figures. It adds cuts.
- Do not maximise figure length, minimise part count or avoid isolated
  Puncta as goals. The corpus contradicts each.
- Do not store cuts chosen from pitches. The best heuristic found is wrong
  about more than half of the cuts it makes.
- Exact reproduction needs, beyond cuts: authored virga, quilisma and
  square-versus-diamond forms, and a way to choose between constructions
  that the sources themselves draw differently.

## Proposed engraving rules

Rules of the experimental grammar
([`grammar.ts`](../../../scripts/research/cn-5a/strategies/grammar.ts)),
applied inside one cut-free segment. “Corpus” is the number of printed
shapes the rule produced when given cuts and forms.

“Standing” separates what the sources confirm from what is extrapolated:

- **Confirmed**: read in print in more than one passage, with no print
  example against it.
- **Edition-dependent**: read in print, and another print or the
  transcriptions show a different construction for the same notes.
- **Single source**: one print example, or one formula.
- **None**: no source; a fallback, not a proposal.

An example of a construction shows that it is legitimate. It does not show
that it is the right default, and no row below claims that.

| Rule | Statement                                                                                          | Print evidence                                                                                                       | Other evidence                                                                                                                                                | Corpus | Standing                                                        |
| ---- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------- |
| G0   | A segment that is a current figure keeps its approved construction                                 | Not a claim about print; PN-1 differs from it                                                                        | CN preservation contract; ADR 0030                                                                                                                            | 49     | Project contract                                                |
| G1   | A repeated pitch starts a new part, at repeated-head spacing, with no cut                          | `kk`+`ki`, `H`+`h`+`hf`, `gf`+`fe`, `igi`+`igi`                                                                      | Gregorio’s state machine does the same                                                                                                                        | 3      | Confirmed                                                       |
| G2   | An authored quilisma or virga is its own part                                                      | PN-3, PN-4, PN-5, PN-9, PN-11                                                                                        | Gregorio starts a new glyph at a quilisma                                                                                                                     | 6      | Confirmed                                                       |
| G3   | A descent of three or more notes is a stemmed head and diamonds                                    | `jvIG`, `ivHF`, `fvEDC`, `gvFE`                                                                                      | Existing Climacus                                                                                                                                             | 2      | Confirmed                                                       |
| G4   | Two descending notes are a Clivis                                                                  | Throughout                                                                                                           | Existing Clivis                                                                                                                                               | 8      | Confirmed                                                       |
| G5   | Down and up again is a Porrectus                                                                   | `igi`, `jij`, `hfh`, `hgh`                                                                                           | Existing Porrectus                                                                                                                                            | 8      | Confirmed                                                       |
| G6   | An ascent is a staircase of Podatus columns; an odd note is a Punctum before the last Podatus      | Six notes as three Podatus (VA-1); `g` `hi`, `e` `fh`                                                                | ADR 0024 (Mocquereau) for four and five notes; structure document                                                                                             | 8      | Even counts confirmed to six notes. Odd counts above five: none |
| G7   | Up one, down one is a Torculus                                                                     | `iji`, `hih`, `efd`, `fhf`                                                                                           | Existing Torculus                                                                                                                                             | 1      | Confirmed                                                       |
| G8   | Up one, down one, up again is a Punctum and a Porrectus (when no descent follows the Porrectus)    | `i` `jij`, `g` `hgj`                                                                                                 | ADR 0025 (Liber p. 1002)                                                                                                                                      | 0      | Confirmed                                                       |
| G9   | An even ascent that then falls two or more notes: Podatus columns, then a diamond tail             | `jkJIG`, `giGFE`, `jkIH`, `cd` `ef` `EC`, `fhFD`                                                                     | ADR 0023                                                                                                                                                      | 5      | Confirmed                                                       |
| G10  | An odd ascent that then falls two or more notes: Podatus columns, then a stemmed head and diamonds | Vatican: `il` `mLK`, `eg` `hvFD` (VA-4). Dominican differs: Punctum, Podatus, diamonds (OP-2)                        | Transcriptions: Vatican and Liber overwhelmingly `ss!svdd`; Dominican books mostly `s!ssdd`                                                                   | 6      | Edition-dependent                                               |
| G11  | A Porrectus that then falls two or more notes takes a diamond tail                                 | Vatican `hfhGE` (VA-5); Dominican `hghFE` (OP-1); SL-1. Against: Vatican `fd` `gvFE` (VA-3), a Clivis and a Climacus | Transcriptions: Vatican splits 171 to 150 when the third note returns to the first and prefers Clivis + Climacus otherwise; Dominican almost always Porrectus | 4      | Edition-dependent                                               |
| G12  | Four ascending notes that fall one note are a Podatus and a Torculus                               | `ef` `ghg` (VA-2)                                                                                                    | Transcriptions: 143 of 173 encoded this way, 26 with no separation written and 4 as `s!s!sss`                                                                 | 2      | Single source, supported by transcriptions                      |
| G13  | Down, up, down, up is a Clivis and a Porrectus (when no descent follows the Porrectus)             | `hg` `hfg` (VA-6)                                                                                                    | None                                                                                                                                                          | 2      | Single source                                                   |
| F    | Fallback: Podatus, Clivis and Punctum only                                                         | None                                                                                                                 | None                                                                                                                                                          | 0      | None                                                            |

G8 is exercised only through G0 here, because every instance is a current
figure. The transcription counts are in the
[GregoBase pattern counts](results/gregobase-mining.md); they count
encodings, not prints
([how they may be used](corpus.md#corpus-extension)).

Limits of the rule set:

- **Both extrapolated rules of the first report were wrong.** `G12?` drew
  a longer ascent that falls one note as a staircase and a Clivis; the
  print draws a Podatus and a Torculus. `G13?` drew down–up–down inside a
  longer segment as a Porrectus flexus; the one print example draws a
  Clivis and a Porrectus. The sample is two, but it is the whole sample.
- **The fallback is not a proposal.** F uses the plainest elements so that
  resolution is total and nothing is invented. It applies to a longer
  ascent that falls one note (other than four notes up), to three
  ascending notes and one down inside a longer segment, and to
  down–up–down that does not turn up again. 2,704 of the 19,531 enumerated
  contours (14%) contain such a stretch. The enumeration is not weighted
  by how often contours occur in chant.
- **G6 above six notes has no source.** No purely ascending element longer
  than six notes was found in 1.46 million transcribed elements, and five
  of the six six-note ones are a single formula. Where the single Punctum of an odd
  staircase goes above five notes is a guess.
- **G6 conflicts with an approved figure at three notes.** The staircase
  gives Punctum + Podatus for every three-note ascent; the print agrees at
  (1,2); ChantPad’s approved fitted Scandicus differs. G0 resolves it in
  favour of the approved figure.
- **Diamonds are a resolution choice here, not authored.** Gregorio and
  GABC author them. Deriving them matches ChantPad’s Climacus and Pes
  subpunctis and every print example read, but BD-1-alt shows that a
  square note after diamonds is also legitimate, and G10 and G11 show
  that which head precedes the diamonds varies between editions.

## Part 3: experimental engraving

The drawings place each part with its production builder, unchanged, and
join parts with experimental junctions that restate production arithmetic
outside its original figure
([`render.ts`](../../../scripts/research/cn-5a/render.ts)). Each example has a
[drawing](results/svg/) of the reference and of several strategies. Nine
passages are set against the 1908 print, the grammar’s drawing below each
crop:

![Immolatus, first member: print above, experiment below](comparisons/immolatus-1.png)

![Immolatus, second and third members](comparisons/immolatus-2.png)

![Immolatus, fourth member, and “-tus”](comparisons/immolatus-3.png)

![Jubilus, first and second members](comparisons/jubilus.png)

![Six ascending notes (VA-1)](comparisons/ascent-six.png)

![Four ascending notes and one down (VA-2)](comparisons/ascent-then-one.png)

![Clivis and Climacus; Podatus and Climacus (VA-3, VA-4)](comparisons/clivis-climacus.png)

![Porrectus with diamonds, and a flat between elements (VA-5)](comparisons/porrectus-diamonds.png)

![Clivis and Porrectus (VA-6)](comparisons/clivis-porrectus.png)

The VA-3 comparison shows a disagreement, not a match: the experiment
draws a Porrectus with diamonds where the print has a Clivis and a
Climacus. In VA-6 the experimental Clivis and Porrectus collided as
merged in PR #193: the Porrectus’s ordinary left stem ran through the
Clivis’s lower head. For the
[design proposal](design.md#34-junction-selection) the harness now
lengthens that stem to the underside of the preceding head whenever the
preceding part ends below the stroke, as production does after a Punctum
in the Torculus resupinus. The comparison above shows the result. The
same change redrew the quilisma-then-Porrectus joins of PN-3, PN-11 and
SL-1. No evaluation number depends on it.

In the experiment a long red tick marks a part after a given cut, a
medium blue tick a figure that strategy 1 or 2 starts and spaces apart,
and a short grey tick a part joined without space. In the per-example
drawings, strategies 1 and 2 are now drawn with the gap ChantPad puts
between separate neumes of one syllable at each of their figure
boundaries; the first version drew them joined, which made them look
closer to the print than they are. Ledger lines, signs, accidentals and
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

| Experimental junction | Restates                              | Generalizes?                                                                                                                                                                                                              |
| --------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| tail                  | `subpunctis-tail`                     | Yes, with one change. Production places the tail in the neume’s frame (first pitch, `leftX`), which assumes the Podatus is the first part. Placed in the frame of the preceding column, it serves any square apex.        |
| after-diamonds        | `resupinus-gap`                       | Yes for placement: last diamond centre + 7 + 6. Production checks four pitches and joins only a Punctum.                                                                                                                  |
| unison                | `repeated-head`                       | Partly. The 18-unit advance fits head after head. After a Clivis or Porrectus the harness uses the part’s right edge plus the same 6-unit gap, which is new.                                                              |
| punctum-porrectus     | `resupinus-stem`                      | Yes for placement. Production requires four pitches and a first part that is the Punctum. Since CN-5A.3 the harness applies it after any square part that ends below the stroke.                                          |
| column                | `staircase-column`, `flexus-column`   | Placement only: the next part starts at the previous part’s right edge. Production indexes columns from `leftX` in 12-unit steps, which holds only while every earlier part is one column wide.                           |
| figure                | derived intra-syllable gap (ADR 0026) | Not a junction of an element: the 6-unit ink gap between separate figures, used only to draw strategies 1 and 2 as they would appear.                                                                                     |
| cut                   | none                                  | New. The harness uses 12 and 24 units. The print’s cuts look wider; the structure document gives “half a square note to two square notes” depending on the book. This overlaps derived intra-syllable spacing (ADR 0026). |

Pairs the new examples need that no current figure contains: Podatus then
Torculus (VA-2), Clivis then Porrectus (VA-6), Clivis then Climacus
(VA-3), and a square note after diamonds other than the Resupinus Punctum
(VA-5). Generalizing the existing junctions does not produce these; they
are new junctions, each needing its own print comparison.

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

Every construction in the 22 examples, and every one of the 19,531 enumerated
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
- With cuts given as group boundaries and nothing else, the grammar adds
  no cut and reproduces 90 of 107 printed shapes. The elements are short:
  the longest print-verified ones have six notes, the document’s
  illustrative one ten. In the transcriptions, 2.8% of elements are longer
  than five notes.
- Split and merge already exist as document transactions with the right
  preservation rules. They are the editing form of adding and removing a
  cut.

For faithful transcription, group boundaries are not enough. The corpus
shows the need for:

- **authored forms on any note**: virga and quilisma (6 shapes here), a
  stem that turns a Porrectus with diamonds into a Clivis and a Climacus
  (VA-3), and an explicit square where the default would be a diamond
  (BD-1-alt);
- **a choice between legitimate constructions** of the same notes
  (Punctum + Podatus versus the fitted Scandicus; Podatus + Climacus
  versus Punctum + Podatus + diamonds; Punctum + Porrectus
  versus the Liber’s four-square Torculus resupinus noted in the
  [CN-4 constraints](../../plans/compositional-neume-architecture.md#constraints-carried-from-cn-4));
- **cut size**, if `/` and `//` are to be distinguished (12 of the 40
  corpus cuts are encoded as the larger one);
- **marks on interior notes** of long groups: the Liber prints a vertical
  episema under the first diamond of a tail and a mora dot after its last
  (PN-12);
- **an accidental between two elements of one syllable** (VA-5), which
  group-owned accidentals already express if each element is a group;
- **liquescence on a longer group’s last shape**.

Each is authored information about appearance, the layer ADR 0029 reserves
for CN-6. None requires nesting.

## Preliminary design directions and the evidence

The owner’s review of PR #193 stated preferred directions for the design
milestone. They are not decisions and nothing here implements them. This
section sets each against the musical evidence and records where the two
disagree. The domain, persistence and modifier designs are deliberately
not worked out.

| Direction                                                                          | Evidence                                                                                                                     | Contradiction or tension                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A note group is one neumatic element                                               | Supported. With printed cuts as group boundaries the grammar adds none and reproduces 90 of 107 shapes                       | None found                                                                                                                                                                                                                                                                                                              |
| A syllable may contain several groups                                              | Supported; it is today’s model. 12 of the 22 examples are syllables or members of more than one element                      | None found                                                                                                                                                                                                                                                                                                              |
| Existing group boundaries are explicit neumatic cuts                               | Consistent with how they are already drawn (ADR 0026)                                                                        | Some existing boundaries exist only because a group could not exceed five notes or had to be a figure. Read as cuts they keep today’s appearance, but they are not all musical cuts. The print also has boundaries that are not cuts and must stay inside a group: a repeated pitch starts a new shape with no cut (G1) |
| Continuous pitch-first entry does not silently store group boundaries              | Supported strongly. The best pitch-only segmenter is wrong about 30 of its 58 cuts                                           | Uncut input is then one element, drawn by the grammar. From pitches alone it reproduces 60 of 107 shapes and no cut, so a long syllable will not resemble the print until cuts are authored                                                                                                                             |
| Automatic constructions may contain several flat parts                             | Supported. No example and no enumerated contour needed nesting                                                               | None found                                                                                                                                                                                                                                                                                                              |
| Existing approved figures keep their default engraving                             | A project contract, kept by rule G0                                                                                          | One contradiction with print: three ascending notes at intervals (1,2) are Punctum + Podatus in the Vatican print (PN-1), the fitted Scandicus in ChantPad. Other current figures were not checked against print here                                                                                                   |
| Diamonds may be derived by default, with authored overrides later                  | Supported for the Vatican and Dominican prints read: every fall of two or more notes below an apex is drawn with diamonds    | Two. BD-1-alt has a square after diamonds, so the override is needed for faithful transcription. And the head before the diamonds is edition-dependent (G10, G11), so “derived” still involves choosing an edition’s convention                                                                                         |
| Junctions may be generalized, subject to exact equivalence for existing figures    | No musical evidence bears on equivalence                                                                                     | Generalizing is not enough: four junction pairs in the new examples exist in no current figure                                                                                                                                                                                                                          |
| No arbitrary five-note maximum                                                     | Supported. Elements of six notes are read in print; 40,873 transcribed elements (2.8%) exceed five notes                     | No musical maximum was found either. A practical one may still be wanted for wrapping: whole-neume wrapping assumes a group fits a system                                                                                                                                                                               |
| Cut-size overrides may be deferred                                                 | Acceptable on this evidence: no rule depends on cut size                                                                     | The prints do have two sizes (12 of 40 cuts here, by the encoding). Deferring loses that distinction; widths were not measured                                                                                                                                                                                          |
| Unsupported or weakly sourced patterns take a deterministic, conservative fallback | Supported by experience: both unsourced rules of the first report were contradicted by print. The grammar now has fallback F | “Weakly sourced” needs a threshold. G12 and G13 rest on one print example each; G10 and G11 are well sourced but edition-dependent. The fallback itself is unsourced: conservative here means plain, not correct                                                                                                        |

The directions agree with the evidence wherever the evidence speaks. The
points for the design milestone to weigh are the PN-1 conflict under “keep
approved figures”, the meaning of pre-existing boundaries, and the
threshold between a default rule and the fallback.

One requirement of the original brief holds in the experiment: identical
pitches and constraints give an identical result, checked on every corpus
example and every enumerated contour, and resolution depends on nothing
else.

### Examples that most need independent musical review

1. **VA-3 against VA-5 and OP-1** (G11): when a down–up–descent is a
   Porrectus with diamonds and when a Clivis and a Climacus.
2. **VA-4 against OP-2** (G10): whether the Dominican books really draw an
   odd ascent with a tail without a stemmed head. OP-2 is a
   low-resolution reading.
3. **VA-6** (G13): the only print example of its contour.
4. **VA-2** (G12): one print example; and what a longer ascent that falls
   one note looks like, of which no example was found.
5. **PN-1** (G0): whether the approved fitted Scandicus should remain the
   default at (1,2).
6. **BD-1-alt and SL-1**: both read from a typeset reproduction, SL-1 with
   low confidence.
7. **VA-5’s flat**: whether an accidental inside a syllable always falls
   between elements. The transcriptions encode 551 accidentals after the
   first note of an element; none was checked in print.

## Open questions for the owner

1. **Is a group one neumatic element?** That is, is the boundary between
   two groups of a syllable the authored cut, with resolution working only
   inside a group? The evidence favours it. The alternative is a group per
   syllable with cuts stored inside it.
2. **What does continuous pitch-first entry do with cuts?** Options: never
   cut automatically (one growing group until the user cuts); suggest cuts
   by a contour heuristic that the user can change; or cut by a fixed rule.
   The best heuristic found recovers 70% of the printed cuts and is wrong
   about more than half of the cuts it makes. The owner’s preferred
   direction is the first option.
3. **Does a current figure always keep its approved construction (G0)?**
   It preserves existing documents. It also means the three-note ascent at
   (1,2) stays fitted where the Vatican print uses Punctum + Podatus.
4. **Are diamonds derived or authored in an open group?** Deriving them
   matches current figures and the print’s defaults. Faithful transcription
   also needs to override them.
5. **Where is the line between a default rule and the fallback?** G12 and
   G13 have one print example each; G10 and G11 are well attested but the
   editions disagree; the long odd staircase of G6 has no source. The
   experiment now falls back to plain shapes only where there is no source
   at all.
6. **May junctions be generalized in production**, and by what equivalence
   proof for current figures, given ADR 0030 decision 3?
7. **Is there a maximum group length**, for layout and wrapping, or does a
   group break at a part boundary?
8. **Is cut size authored?**
9. **What are mora, episema, form and liquescence rules for an unnamed
   group?** The current tables are per kind.
10. **Is the corpus enough?** It is one Alleluia, one melisma, one
    illustration and eight targeted passages, two of them Dominican and
    read at low resolution. The Dominican readings already show that two
    rules are edition conventions. Which edition’s conventions are
    ChantPad’s defaults is itself a question.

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

The corpus extension recommended in the first version has been done in
part (this revision). What it could not settle is listed under
[examples that most need independent musical review](#examples-that-most-need-independent-musical-review);
a reading of the Dominican Graduale from the printed book, not a
480-pixel scan, is the most useful next source.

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

- The corpus is small and partly read from a reproduction. The second
  tradition is two examples read from low-resolution scans. Two examples
  are low-confidence readings.
- The eight added examples were chosen by searching transcriptions for
  patterns the rules were unsure of. They are not a sample of chant, and
  two rules were then written from two of them.
- Transcription counts are evidence about encodings. Only the corpus
  examples were checked against print.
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
