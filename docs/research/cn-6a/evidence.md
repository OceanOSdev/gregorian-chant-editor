# CN-6A evidence

Three kinds of statement are kept apart here and in the design:

- **Print**: read from a page image. The strongest evidence, but few.
- **Transcription**: counted in the GregoBase export. It shows what
  transcribers encoded, and how common a case is. It is not print evidence.
- **Application rule**: a restriction we choose. Not a claim about chant.

GABC letters name pitches; `w` is a quilisma, `v` a stem, a capital a
diamond, `!` a new shape without a cut, `/` a cut.

## 1. Print readings

Shapes use the CN-5A corpus notation, plus `qpes`: a quilisma directly under
the next note, in one column.

| Id    | Source                     | GABC                | Printed shapes                   | Confidence |
| ----- | -------------------------- | ------------------- | -------------------------------- | ---------- |
| QP-1  | Graduale 1908, p. 49       | `ih!iwj`            | `cl:ih qpes:ij`                  | High       |
| QP-2  | p. 49                      | `gf!gwhg`           | `cl:gf q:g cl:hg`                | High       |
| QP-3  | p. 49                      | `hg!hwih`           | `cl:hg q:h cl:ih`                | High       |
| QP-4  | p. 12                      | `f!gwh!iv`          | `pu:f qpes:gh vi:i`              | High       |
| QP-5  | p. 12                      | `ijijHFgwhf`        | `pu:i por:jij tail:hf q:g cl:hf` | High       |
| QP-6  | p. 154                     | `gd!ewf!gv`         | `cl:gd qpes:ef vi:g`             | High       |
| QP-7  | p. 154                     | `ig!hwihi`          | `cl:ig q:h por:ihi`              | High       |
| QP-8  | p. 144                     | `i!jw!kvJIHiw!jvIH` | `pu:i q:j cli:kjih q:i cli:jih`  | High       |
| QP-9  | p. 21                      | `cd!ewff`           | `pes:cd qpes:ef pu:f`            | High       |
| QP-10 | p. 21                      | `fh!iwjj`           | `pes:fh qpes:ij pu:j`            | High       |
| QP-11 | p. 241                     | `d!ewf!gvFE`        | `pu:d qpes:ef cli:gfe`           | High       |
| QP-12 | p. 241                     | `fwgfg`             | `q:f por:gfg`                    | High       |
| QP-13 | Liber Usualis 1961, p. 758 | `e!fwhGF'g`         | `pu:e qpes:fh tail:gf pu:g`      | Medium     |

![Crops of QP-1 to QP-12 from the 1908 Graduale](comparisons/quilisma-1908.png)

Limits of these readings:

- The passages were found through the transcriptions, so their GABC was known
  before the page was read. They are not blind readings.
- They cover two related books, Vatican and Solesmes. No Dominican source was
  read; the two Dominican books counted in CN-5A have almost no quilismata.
- The Liber scan is black and white and coarse, hence “Medium” for QP-13.
- No distance was measured. They support which shapes are drawn, not where.

### What they show

- **Q1.** When the melody then stops, repeats or rises, the quilisma stands
  directly under the next note (QP-1, 4, 6, 9, 10, 11). This is ChantPad's
  existing quilismatic Podatus.
- **Q1a.** A single last note above that column is a virga (QP-4, QP-6).
- **Q2.** Before one lower note, the quilisma is a head of its own, then a
  Clivis without its left stem (QP-2, 3, 5).
- **Q3.** Before two or more lower notes, it is a head of its own, then a
  stemmed head and diamonds (QP-8, twice).
- **Q4.** Before a Porrectus, it is a head of its own touching the stroke
  (QP-7, QP-12; PN-3 and PN-11 in the CN-5A corpus).
- **The Liber has a second form of Q3.** In QP-13 the quilisma stands under an
  unstemmed head, with diamonds after it.
- **Two quilismata in one uncut element** are printed (QP-8).
- **A quilisma can open an element** (QP-12) or follow diamonds (QP-5, QP-8).

## 2. Transcription counts

From the [generated counts](results/transcription-counts.md).

|                                              | Vatican 1908   | Liber 1961     |
| -------------------------------------------- | -------------- | -------------- |
| Elements with a quilisma                     | 3,185          | 3,974          |
| Cannot be written today                      | 2,587          | 3,047          |
| Of those, contours that have a figure name   | 896            | 945            |
| Quilismata with a higher next note           | 3,231 of 3,231 | 4,077 of 4,080 |
| Next note exactly one step higher            | 3,231          | 4,065          |
| Elements with two or more quilismata         | 46             | 106            |
| Q1a: the last higher note is a virga         | 402 of 412     | 315 of 370     |
| Q3: stemmed / unstemmed head before the fall | 626 / 0        | 641 / 163      |

So the first request, “forms in unnamed groups”, was too narrow. About a third
of the missing Vatican quilismata, and of the Liber's, sit in contours that
have a name, such as a Torculus.

### When the next note is not higher

Of 33,394 quilismata in all sources:

- 3 have a lower next note and 1 the same pitch. None is in the Vatican
  Graduale or the Liber. None was checked in print, and an encoding error is
  possible.
- 33 end their element. The 3 in the Liber are two places in one chant
  on p. 927 and one on p. 1841. There the transcription writes a cut between
  the quilisma and a higher note. The pages were not read.

An earlier, cruder count showed more exceptions. They were St Gall neume codes
and a test entry, now excluded.

The research therefore finds **no documented printed convention for a quilisma
without a higher next note.** It does not show that none exists in other
sources.

## 3. Other findings

- **A mora before the final note, inside an uncut element, is printed.** Liber
  p. 758, “no-(ctem)”, `h.g!hwihi`, has a dot after its first note. CN-5A had
  no such example. This supports CN-6D.
- **A break before a lower note is rare in the Vatican and Liber
  transcriptions**: 15 and 54, against 4,734 and 4,198 before a higher note.
  **None was read in print, so D7 has no supporting print evidence.**
- **`!` right after a quilisma is common** (667 Vatican, 721 Liber). It mostly
  marks the glyph boundary of Q3. A later GABC importer must not read it as an
  authored break (design, section 3.2).

## 4. The constrained-resolution experiment

A [prototype](results/constraints.md) adds constraints around the production
resolver.

- **Corpus**: 12 of 22 examples are exact today, 19 with quilismata and
  breaks, 22 with explicit diamonds too.
- **Readings**: all 13 agree; QP-5 and QP-13 need explicit diamonds.
- **Sweep**: every contour of one to seven notes, with every valid set of
  breaks and quilismata (124,285 combinations), gives a flat cover of all
  notes and starts a shape at every break. With no constraint the prototype
  equals production.

What this does **not** show:

- The corpus constraints were chosen from the answer, and Q1 to Q4 were
  written from the readings. Agreement is not independent validation.
- It compares shapes, not drawings. It is not visual acceptance.
- 22 examples do not establish that the model covers chant notation. The
  design lists [what it cannot express](design.md#5-what-the-model-cannot-express).

## 5. Still missing

- A print reading of a break before a lower note (D7).
- A print reading of a quilisma followed by a longer descent inside a
  Dominican book, or of any quilisma outside Vatican and Solesmes books.
- Print readings for liquescence in longer groups (CN-6E) and accidentals
  inside an element (CN-6F).
