# CN-5A musical reference corpus

Part of the [CN-5A research report](README.md). The corpus itself is data:
[`scripts/research/cn-5a/corpus.ts`](../../../scripts/research/cn-5a/corpus.ts).
The generated [evaluation](results/evaluation.md#per-example) lists every
example with its source, pitches, printed constituents, reading confidence
and uncertainty. This page records where the examples come from, how they
were read and what was found while reading them.

All sources were retrieved on 2026-12-19.

## Three kinds of boundary

The sources distinguish three boundaries, and the corpus keeps them apart.

- **Syllable boundary.** Where the sung text changes. One corpus example is
  the music of one syllable, or one member of a long syllable between two
  division marks.
- **Neumatic cut.** A visible space inside a syllable. The Gregorio structure
  document calls the run of notes between two cuts a _neumatic element_ and
  says the cuts are musically meaningful: the typographer “needs to respect
  his model, taking care of the neumatic cuts he sees”. The reference
  notation writes a cut as `/`, or `//` where the encoding marks a larger one.
- **Graphical construction boundary.** Where one drawn shape ends and the
  next begins inside an element, with no cut: a Podatus followed by diamonds,
  a Punctum followed by a Porrectus. The document calls these shapes _glyphs_.
  In the reference notation they are tokens separated by a space.

They are not interchangeable. The first eight notes of the Benedicamus
melisma are one syllable, two elements and three constructions; the same
eight pitches appear in the same document as one element of four
constructions (examples BD-1 and BD-1-alt).

## Sources

Printed editions are the musical references. Software is comparative
evidence about how an implementation decides, not an authority.

### Printed editions

| Source                                                                    | Used for                                                     | Access                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| _Graduale Sacrosanctae Romanae Ecclesiae_ (Typis Vaticanis, 1908), p. 203 | Alleluia _Pascha nostrum_: every PN example                  | Internet Archive item `gradualesacrosan0000cath`, leaf 228 at 2400 px: <https://archive.org/download/gradualesacrosan0000cath/page/n228_w2400.jpg>, SHA-256 `6377e7cf…` (full digest in [`fetch-sources.sh`](../../../scripts/research/cn-5a/fetch-sources.sh))                       |
| _The Liber Usualis_ (Desclée, 1961), p. 779                               | The same Alleluia with the Solesmes rhythmic signs           | Internet Archive item `TheLiberUsualis1961`, leaf 964: <https://archive.org/download/TheLiberUsualis1961/page/n964_w2400.jpg>, SHA-256 `f58ff33f…`                                                                                                                                    |
| _Antiphonale Monasticum_ (Solesmes, 2005), vol. I, pp. 542–543            | The 32-note _Benedicamus Domino_ melisma and its alternative | Not consulted directly. Read from the illustrations of the Gregorio structure document: `struct-1.png` (SHA-256 `f10801fd…`), `struct-7.png` (`ee1ca032…`), `struct-change1.png` (`a3251263…`), `struct-change2.png` (`a9d054e7…`), under <https://gregorio-project.github.io/illus/> |
| “Extremely long neumatic element”, no edition named                       | One element with no cut (SL-1)                               | Gregorio structure document, `struct-long.png` (`878cd93b…`)                                                                                                                                                                                                                          |

Only crops of the 1908 Vatican edition are committed
([comparisons](comparisons/)). The other images are referenced, not copied.

### Documents and software

| Source                                                                                                                                                                                         | What it contributes                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gregorio, [Structure of Gregorian Chant notation](https://gregorio-project.github.io/structure.html) (SHA-256 `1884f08d…`)                                                                     | The neume / element / glyph distinction, the meaning of cuts, the statement that a long Scandicus is composed by “put[ting] together some puncta and some podatuses”, and the decision not to name elements                                                                                   |
| GregoBase [chant 1612](https://gregobase.net/chant/1612), GABC by Andrew Hinkley (SHA-256 `846c041a…`)                                                                                         | A transcription to check against the print. It agrees with the 1908 print except for one note (see below)                                                                                                                                                                                     |
| Thomae and Rizo et al., [A Preliminary Proposal for a Systematic GABC Encoding of Gregorian Chant](https://martha-thomae.github.io/assets/papers/thomae_2024_dlfm_gabc_publication.pdf) (2024) | Four GABC renderers disagree on automatic stems and on `@` ligatures (their Table 4), so the authors encode stems explicitly; `/` is the neume boundary inside a syllable; MEI keeps a flat `syllable > neume > nc` structure                                                                 |
| [ECHOES from the Past](https://echoes.fcsh.unl.pt/project-outcomes/)                                                                                                                           | About a hundred GABC files and their MEI Neumes conversions, with a conversion table (<https://github.com/ECHOES-from-the-Past/GABCtoMEI>). Not mined here; a candidate for a larger corpus                                                                                                   |
| Gregorio source, `gabc-glyphs-determination.c` and `gabc-elements-determination.c`, `master` at `261cb0f8` (2026-04-19)                                                                        | Glyph determination is a left-to-right state machine: each note either joins the current glyph or starts a new one. Shapes are authored in the GABC; Gregorio never chooses a diamond from pitches. A repeated pitch always starts a new glyph                                                |
| Gregorio 6.0.0, run locally                                                                                                                                                                    | The glyphs it determines for each example’s GABC: [`results/gregorio-glyphs.json`](results/gregorio-glyphs.json)                                                                                                                                                                              |
| [Chant the Hours GABC editor](https://chantthehours.org/gabc-editor/)                                                                                                                          | Accessible. It renders GABC in the browser with the Exsurge library (`exsurge.min.js`) and plays it with abcjs. It is a GABC text editor: grouping and shapes come from the typed GABC, so it gives no evidence about pitch-first resolution. Its neume determination was not studied further |

## How the examples were read

1. Each page scan was cropped system by system and enlarged.
2. Staff lines were located in the crop, and each head was assigned the
   staff letter of the line or space it sits on (GABC letters, `d` for the
   bottom line). Shapes (square, stemmed, diamond, quilisma, oblique stroke)
   and visible spaces were noted.
3. Only then was the reading compared with the GregoBase GABC.

The Benedicamus examples were read the same way from the Gregorio
illustrations; their clef comes from the full-score figure.

The reference notation records what is printed. It was not produced by any
of the strategies under test, and the diamonds, virgae and quilismata in it
are the edition’s choices.

## Findings from the reading

- **One discrepancy in GregoBase chant 1612.** In the melisma on
  “immo-lá-(tus)”, the member after the first division begins with a virga.
  GregoBase encodes it as `kv`. Both the 1908 Graduale and the 1961 Liber
  Usualis print it on the ledger line, level with the virga of the later
  `lvKJ`: it is `l`. The first image under
  [comparisons](comparisons/immolatus-2.png) shows the passage. Every other
  note and shape checked on p. 203 agrees with GregoBase. The reference
  follows the prints. Confidence: high.
- **Three ascending notes at intervals (1,2) are a Punctum and a Podatus in
  the 1908 print** (`e!fh`, example PN-1), not a single fitted figure.
  ChantPad draws that contour with its fitted Scandicus and uses Punctum +
  Podatus only at (1,1).
- **Unisons never share a shape.** Wherever a pitch repeats, a new shape
  starts, at the close spacing of repeated heads, with no cut: `kk` + `ki`,
  diamond `h` + Punctum `h` + Clivis `hf`, Clivis `gf` + Clivis `fe`,
  Porrectus `igi` + Porrectus `igi`.
- **An ascent that then falls takes diamonds from its apex.** An even number
  of ascending notes ends in a Podatus followed by diamonds (`jkJIG`,
  `cd` `ef` `EC`); an odd number ends in a stemmed head followed by diamonds
  (`il` then `mLK`).
- **Rhythmic signs sit inside long groups.** The Liber Usualis adds a mora
  dot after the isolated virga that opens PN-9, vertical episemata under
  single heads in the middle of elements and under diamonds, and a mora dot
  on the last note of a member. Which note each vertical episema belongs to
  could not be read reliably from the scan.
- **Liquescence appears on the last shape of a group** (`gi~`, PN-1).

## Not covered

- **Accidentals inside a long group.** The Alleluia has none. The Gradual
  _Haec dies_ on the same page opens with a flat before the first element of
  its opening melisma; it was looked at but not transcribed. No example with
  an accidental between two elements of one syllable was collected.
- **Long purely ascending elements.** The longest ascent in the corpus is
  four notes (`cdef`). The structure document says five- and six-note
  Scandicus forms exist and are composed of Puncta and Podatus, without
  showing one.
- **The printed Antiphonale Monasticum** and any manuscript source.
- **Cut widths.** `/` and `//` follow the GregoBase encoding. Only the
  presence of each cut was checked against the print.
