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
| QP-14 | Graduale 1908, p. 121      | `f!gwhghg`          | `pu:f q:g pf:hghg`               | High       |
| QP-15 | p. 12                      | `i!jwkjkvJIj`       | `pu:i q:j cl:kj cli:kji pu:j`    | High       |

![Crops of QP-1 to QP-12 from the 1908 Graduale](comparisons/quilisma-1908.png)

![Crops of QP-14 and QP-15 from the 1908 Graduale](comparisons/quilisma-1908-falls.png)

QP-14 and QP-15 were read after the rules were written, to test what follows a
quilisma when the melody falls, rises and falls again.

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
- **A further fall changes the shape.** With two or more notes down, the print
  has a Clivis and then a stemmed head with diamonds (QP-15); ChantPad's existing
  procedure gives the same. With one note down it has a Porrectus flexus
  (QP-14); the procedure gives two Clivis. That is a known gap (D5). SL-1, a
  low-confidence reading, has a Porrectus with diamonds instead of QP-15's
  shapes, so practice varies.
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

After a quilisma, a fall of one note and a rise are followed by no further fall
in 334 Vatican and 375 Liber elements, by one lower note in 1 and 2, and by two
or more in 33 and 81.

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
- **A quilisma below the note before it, in one element, does not occur** in the
  Vatican or Liber transcriptions, and twice in all sources.
- **`!` right after a quilisma is common** (667 Vatican, 721 Liber). It mostly
  marks the glyph boundary of Q3. A later GABC importer must not read it as an
  authored break (design, section 3.2).

## 4. The constrained-resolution experiment

A [prototype](results/constraints.md) adds constraints around the production
resolver.

- **Corpus**, the whole of it run once per stage and asserted: 12 of 22 examples
  are exact with no new constraints, 19 with breaks and quilismata (CN-6B), and
  22 with explicit diamonds as well (CN-6C). SL-1, VA-5 and OP-1 need diamonds.
- **Readings**: 12 of 15 are exact with CN-6B constraints and 14 with explicit
  diamonds. QP-14 is not expressible.
- **Representative cases**: 20, with expected shapes written by hand.
- **Sweep**: every contour of one to seven notes, with every valid set of
  breaks and quilismata (124,285 combinations), gives a flat cover of all
  notes and starts a shape at every break.

**“Exact” means an equal partition**: the same shapes over the same notes. It is
not fidelity to everything the print has authored:

- A virga or liquescent Podatus that is a whole group is compared as a Punctum
  or Podatus (PN-1, PN-4, PN-5 and PN-9). ChantPad can author both today, but
  the research input carries no such mark. The run fails if one is found inside
  a longer group.
- Mora, episemata, accidentals, spacing and drawing are not compared.

What this does **not** show:

- **It does not show that unconstrained groups stay the same.** With nothing
  authored the prototype calls production, so it cannot differ. A future
  implementation needs its own comparison, with results recorded from `f93c2a7`.
- The corpus constraints were chosen from the answer, and the quilisma rules were
  written from QP-1 to QP-13. Agreement is not independent validation.
- It compares shapes, not drawings. It is not visual acceptance.
- 22 examples do not establish that the model covers chant notation. The
  design lists [what it cannot express](design.md#5-what-the-model-cannot-express).

## 5. Still missing

- A print reading of any boundary before a lower note, by a break or a quilisma
  (D7).
- A second print reading of the contour of QP-14 (D5).
- A print reading of a quilisma followed by a longer descent inside a
  Dominican book, or of any quilisma outside Vatican and Solesmes books.
- Print readings for liquescence in longer groups (CN-6E) and accidentals
  inside an element (CN-6F).
