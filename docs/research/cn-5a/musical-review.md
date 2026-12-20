# CN-5A.3 musical review appendix

Status: **for review.** Nothing here is decided. It accompanies the
[design proposal](design.md) and proposed
[ADR 0031](../../adrs/0031-open-ended-note-groups-as-neumatic-elements.md).

It sets out the musical choices that are still open, so that they can be
reviewed with the owner: three provisional rules, three adopted
conventions shown for information, and the drawings of the new junctions.
The first release does not wait for this review. Until a rule is
reviewed, its notes are drawn as the “first release” row of each figure
shows.

How to read it:

- **Print** excerpts are from the 1908 Vatican Graduale, which is the
  only source whose images are committed. Dominican and Solesmes sources
  are referenced by link, not copied. The Dominican scans are 480 pixels
  wide; a reading from them is not definitive.
- **Drawings** are from the research harness. They use the production
  element builders with experimental junctions. They show a construction,
  not approved geometry: distances have had no visual review.
- **Transcription counts** are GregoBase encodings
  ([counts](results/gregobase-mining.md)). They say how transcribers
  encoded a pattern, not what a book prints, and were not checked in
  print except for the examples named.
- A rule’s agreement with the example it was written from is not
  evidence for it. Each item says which examples those are.
- Part names in labels: `pu` Punctum, `pes` Podatus, `cl` Clivis, `tor`
  Torculus, `por` Porrectus, `cli` stemmed head and diamonds, `tail`
  diamonds after a square part. Letters are staff positions, `d` the
  bottom line.

Vatican page images: Internet Archive item `gradualesacrosan0000cath`,
leaf = page + 25, for example
<https://archive.org/download/gradualesacrosan0000cath/page/n268_w2400.jpg>
for page 243. Digests are in
[`fetch-sources.sh`](../../../scripts/research/cn-5a/fetch-sources.sh).

## Provisional rules

### R1. G11a: Porrectus with diamonds

**Notes.** Down, up to the starting pitch, then two or more down.

**Question.** Is a Porrectus followed by diamonds the default for these
notes in the Vatican and Solesmes convention, or a Clivis followed by a
stemmed head and diamonds?

![G11a: print above, the rule and the first-release drawing below](comparisons/review-g11a.png)

| Source                                                                                                                                 | Reading                                           | Confidence |
| -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ---------- |
| VA-5. Graduale 1908, p. 243, system 6. Alleluia _Dominus in Sina_, “du-”, first element (GregoBase chant 1399). Shown above            | Porrectus `hfh`, diamonds `ge`                    | Medium     |
| OP-1. Graduale O.P. 1950, p. 58. Tract _De profundis_, verse 1 (GregoBase chant 4725). [Scan](https://gregobase.net/sources/14/71.png) | Porrectus `hgh`, diamonds `fe`                    | Medium     |
| SL-1. Gregorio structure document, figure `struct-long`, no edition named                                                              | Porrectus `hgh`, diamonds `gfe`, after a quilisma | Low        |
| VA-3, for contrast (R5 below): third note above the first                                                                              | Clivis, then stemmed head and diamonds            | High       |

Transcriptions, third note level with the first, “Porrectus and diamonds
/ Clivis and stemmed Climacus”: Vatican 1908 171 / 150; Liber Usualis
135 / 118; Dominican Graduale 245 / 4.

- **For the rule.** Three print readings in two traditions.
- **Against making it a default.** In the Vatican and Solesmes
  transcriptions the two forms are about equally common for the same
  contour. Nothing read explains which a book chooses.
- **Written from.** The rule’s condition (third note level with the
  first) was shaped by VA-5, OP-1 and VA-3. They are not a test of it.
- **First release.** Clivis, then stemmed head and diamonds, by the
  adopted rules G4 and G3.

Choices: adopt G11a as proposed; leave Clivis and Climacus as the default
for every such contour; or wait for more print readings.

### R2. G12: Podatus and Torculus

**Notes.** Four ascending notes, then one down.

**Question.** Is a Podatus followed by a Torculus the default?

![G12: print above, the rule and the first-release drawing below](comparisons/review-g12.png)

| Source                                                                                                             | Reading                      | Confidence |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------- | ---------- |
| VA-2. Graduale 1908, p. 282, system 3. Offertory _Illumina_, “ne-”, a whole syllable (GregoBase chant 1594). Above | Podatus `ef`, Torculus `ghg` | High       |

Transcriptions of exactly four ascending notes and one lower, all
sources: 143 of 173 are encoded as two notes, a separation, three notes;
26 are unseparated and 4 otherwise. All 45 Vatican ones are the first
form.

- **For the rule.** One clear print reading; the transcriptions agree
  with it, most strongly for the Vatican book.
- **Against.** One print reading. No example was found with five or more
  ascending notes and one down, so the rule says nothing about them.
- **Written from.** VA-2.
- **First release.** Punctum, Podatus, Clivis: the plain fallback. This
  is the construction the first research report extrapolated, and VA-2
  does not show it. It is a placeholder.

Choices: adopt G12; or keep the fallback.

### R3. G13: Clivis and Porrectus

**Notes.** Down, up, down, up.

**Question.** Is a Clivis followed by a Porrectus the default?

![G13: print above, the rule and the first-release drawing below](comparisons/review-g13.png)

| Source                                                                                                                                   | Reading                      | Confidence |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ---------- |
| VA-6. Graduale 1908, p. 63, system 1. Gradual _Sciant gentes_, “stí-” (GregoBase chant 1784). Above: the first two shapes after the clef | Clivis `hg`, Porrectus `hfg` | Medium     |

The excerpt is at the top edge of the page image. The two shapes touch,
with no space between them.

Transcriptions cannot help here: most encode the contour without any
separation, which does not say how it is drawn.

- **For the rule.** The one print example found.
- **Against.** It is the only one, at medium confidence.
- **Written from.** VA-6.
- **First release.** Clivis, Clivis, then whatever follows: the plain
  fallback.
- **Junction.** The rule needs the rising-Porrectus join after a Clivis.
  See J2 below.

Choices: adopt G13; keep the fallback; or read two or three more
passages first. The transcription search lists candidates by book and
page (`mine-gregobase.mjs --list D`).

## Adopted conventions, for information

These are defaults of the first release. They are shown so that the
review can confirm or question them.

### R4. G10: odd ascent with a tail

**Notes.** Three or five ascending notes, then two or more down.

**Adopted.** Podatus columns, then a stemmed head and diamonds: the
Vatican and Solesmes convention.

![G10: Vatican print above, the adopted drawing below](comparisons/review-g10.png)

| Source                                                                                                                                                | Reading                                       | Confidence |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ---------- |
| VA-4. Graduale 1908, p. 154, system 3. Gradual _Tenuisti_, “(glóri)-a” (GregoBase chant 1398). Above                                                  | Podatus `eg`, stemmed head and diamonds `hfd` | High       |
| PN-8. Graduale 1908, p. 203, Alleluia _Pascha nostrum_ ([comparison](comparisons/immolatus-1.png))                                                    | Podatus `il`, stemmed head and diamonds `mlk` | High       |
| OP-2. Graduale O.P. 1950, p. 70. Officium _Misereris omnium_, “(pœnitén)-ti-” (GregoBase chant 4279). [Scan](https://gregobase.net/sources/14/83.png) | Punctum `h`, Podatus `ij`, diamonds `ih`      | Low        |

The Dominican reading is from a low-resolution scan; a stem on the top
note cannot be excluded. The Dominican transcriptions support it (`s!ssdd`
and `s!ssdds`, 488 among the commonest encodings, against 63 for the
Vatican form). It is documented as an alternative and is not drawn by default.
Both forms on the pitches of OP-2:

![G10 on the pitches of OP-2: adopted form above, Dominican reading below](results/svg/review-g10-op.svg)

### R5. G11b: Clivis and Climacus

**Notes.** Down, up to a pitch other than the first, then two or more
down.

**Adopted.** Clivis, then a stemmed head and diamonds.

![G11b: Vatican print above, the adopted drawing and the alternative below](comparisons/review-g11b.png)

| Source                                                                                               | Reading                                      | Confidence |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------- | ---------- |
| VA-3. Graduale 1908, p. 154, system 3. Gradual _Tenuisti_, “(gló)-ri-” (GregoBase chant 1398). Above | Clivis `fd`, stemmed head and diamonds `gfe` | High       |

Transcriptions, “Porrectus and diamonds / Clivis and stemmed Climacus”:
third note above the first, Vatican 6 / 42, Liber 3 / 39, Dominican
28 / 3; third note below the first, Vatican 2 / 85, Liber 1 / 44,
Dominican 24 / 4. The Dominican books prefer the Porrectus here as well.

### R6. G6c: five ascending notes inside a longer group

**Adopted as a continuation.** Podatus, Punctum, Podatus: the
construction of our approved five-note figure (ADR 0024, after
Mocquereau’s Fig. 34), applied to the same notes inside a longer group.

No print example of five ascending notes inside a longer element was
read. This is a continuation of our own approved construction, not a
historically confirmed generalization. The same pattern is used for
seven or more odd ascending notes, of which no example exists in 1.46
million transcribed elements.

![G6c: the adopted continuation above, the other placement of the Punctum below](results/svg/review-g6.svg)

## Junction drawings

A junction is how one part is placed against the part before it. The
constructions above are a question of which parts; these are a question
of how the parts meet. None of these drawings has had visual review, and
the distances restate production arithmetic outside the figures it was
approved for.

### Pairs with a print example

| #   | Pair                         | Junction         | Print and drawing                                                                          | What to look at                                                           |
| --- | ---------------------------- | ---------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| J1  | Podatus, then Torculus       | adjacent column  | [VA-2](comparisons/ascent-then-one.png)                                                    | Needed only with G12                                                      |
| J2  | Clivis, then Porrectus       | rising Porrectus | [VA-6](comparisons/clivis-porrectus.png)                                                   | The stroke should rise from the Clivis’s lower head with no separate stem |
| J3  | Clivis, then stemmed head    | adjacent column  | [VA-3](comparisons/clivis-climacus.png), first shape                                       | The stem of the second part beside the Clivis’s lower head                |
| J4  | Podatus, then stemmed head   | adjacent column  | [VA-4](comparisons/clivis-climacus.png), second shape; [PN-8](comparisons/immolatus-1.png) | Whether the stemmed head stands as close to the Podatus as in print       |
| J5  | Porrectus, then diamonds     | diamond tail     | [VA-5](comparisons/porrectus-diamonds.png)                                                 | Needed only with G11a. The first diamond’s distance from the stroke       |
| J6  | A square note after diamonds | after diamonds   | [VA-5](comparisons/porrectus-diamonds.png), last element                                   | The gap after the last diamond                                            |
| J7  | Podatus, then Podatus        | adjacent column  | [VA-1](comparisons/ascent-six.png)                                                         | Six ascending notes as three columns                                      |

J2 collided in the first experiment: the Porrectus’s ordinary left stem
ran through the corner of the Clivis’s lower head. The drawing now
lengthens the stem to the underside of the preceding head, as production
does for the Torculus resupinus.

### Pairs with no print example in the corpus

The first-release grammar can produce 74 combinations of preceding part,
next part and pitch relation. 16 occur in a corpus drawing. The other 58
are drawn once each, one sheet per junction
([inventory](results/junctions.md)):

- [After diamonds](results/svg/review-junction-after-diamonds.svg): 20
  combinations. Any square part after a stemmed head and diamonds, or
  after a tail.
- [Unison gap](results/svg/review-junction-unison.svg): 25. Any part that
  begins on the pitch the part before it ended on.
- [Adjacent column](results/svg/review-junction-column.svg): 12. A part
  that starts higher than the part before it ended.
- [Rising Porrectus](results/svg/review-junction-punctum-porrectus.svg):
  1. A Porrectus after a Porrectus.

They are there to be looked over for anything that reads wrongly:
touching ink, a stem through a head, a gap that separates what should be
one element. No source is claimed for any of them.

## Not covered

- Exact distances at any junction. No print geometry was measured.
- Rhythmic signs on unnamed groups. Placement is specified by rule in the
  design proposal and has not been drawn.
- Authored forms inside unnamed groups, which the first release does not
  allow.
