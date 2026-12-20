# CN-5A musical reference corpus

Part of the [CN-5A research report](README.md). The corpus itself is data:
[`scripts/research/cn-5a/corpus.ts`](../../../scripts/research/cn-5a/corpus.ts).
The generated [evaluation](results/evaluation.md#per-example) lists every
example with its source, pitches, printed constituents, reading confidence
and uncertainty. This page records where the examples come from, how they
were read and what was found while reading them.

All sources were retrieved on 2026-12-19. The corpus was extended after the
first review of PR #193; the added examples are described under
[corpus extension](#corpus-extension).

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

| Source                                                                        | Used for                                                     | Access                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| _Graduale Sacrosanctae Romanae Ecclesiae_ (Typis Vaticanis, 1908), p. 203     | Alleluia _Pascha nostrum_: every PN example                  | Internet Archive item `gradualesacrosan0000cath`, leaf 228 at 2400 px: <https://archive.org/download/gradualesacrosan0000cath/page/n228_w2400.jpg>, SHA-256 `6377e7cf…` (full digest in [`fetch-sources.sh`](../../../scripts/research/cn-5a/fetch-sources.sh))                       |
| _Graduale Sacrosanctae Romanae Ecclesiae_ (1908), pp. 63, 154, 243, 282, 523  | Examples VA-1 to VA-6                                        | The same Internet Archive item, leaves 88, 179, 268, 307 and 548 (leaf = page + 25). URLs and digests in [`fetch-sources.sh`](../../../scripts/research/cn-5a/fetch-sources.sh)                                                                                                       |
| _Graduale juxta ritum Sacri Ordinis Praedicatorum_ (Suarez, 1950), pp. 58, 70 | Examples OP-1 and OP-2: a second printed tradition           | GregoBase page scans, 480 px wide: <https://gregobase.net/sources/14/71.png> and <https://gregobase.net/sources/14/83.png>. The Internet Archive copy (`gradualejuxtarit0000cath`) is restricted to lending and was not used                                                          |
| _The Liber Usualis_ (Desclée, 1961), p. 779                                   | The same Alleluia with the Solesmes rhythmic signs           | Internet Archive item `TheLiberUsualis1961`, leaf 964: <https://archive.org/download/TheLiberUsualis1961/page/n964_w2400.jpg>, SHA-256 `f58ff33f…`                                                                                                                                    |
| _Antiphonale Monasticum_ (Solesmes, 2005), vol. I, pp. 542–543                | The 32-note _Benedicamus Domino_ melisma and its alternative | Not consulted directly. Read from the illustrations of the Gregorio structure document: `struct-1.png` (SHA-256 `f10801fd…`), `struct-7.png` (`ee1ca032…`), `struct-change1.png` (`a3251263…`), `struct-change2.png` (`a9d054e7…`), under <https://gregorio-project.github.io/illus/> |
| “Extremely long neumatic element”, no edition named                           | One element with no cut (SL-1)                               | Gregorio structure document, `struct-long.png` (`878cd93b…`)                                                                                                                                                                                                                          |

Only crops of the 1908 Vatican edition are committed
([comparisons](comparisons/)). The other images are referenced, not copied.

Dominican sources looked for and not used: the 1950 Graduale at full
resolution (restricted, above); a _Completorii libellus_ O.P. of 1849
(`gtu_A32400005839273B`) and a _Processionarium_ O.P. of 1736
(`bub_gb_wimhQxO7TpsC`), both public but in older typefaces that are not
the modern square notation ChantPad targets.

### Documents and software

| Source                                                                                                                                                                                                                  | What it contributes                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gregorio, [Structure of Gregorian Chant notation](https://gregorio-project.github.io/structure.html) (SHA-256 `1884f08d…`)                                                                                              | The neume / element / glyph distinction, the meaning of cuts, the statement that a long Scandicus is composed by “put[ting] together some puncta and some podatuses”, and the decision not to name elements                                                                                   |
| GregoBase [chant 1612](https://gregobase.net/chant/1612), GABC by Andrew Hinkley (SHA-256 `846c041a…`)                                                                                                                  | A transcription to check against the print. It agrees with the 1908 print except for one note (see below)                                                                                                                                                                                     |
| Thomae and Rizo et al., [A Preliminary Proposal for a Systematic GABC Encoding of Gregorian Chant](https://martha-thomae.github.io/assets/papers/thomae_2024_dlfm_gabc_publication.pdf) (2024)                          | Four GABC renderers disagree on automatic stems and on `@` ligatures (their Table 4), so the authors encode stems explicitly; `/` is the neume boundary inside a syllable; MEI keeps a flat `syllable > neume > nc` structure                                                                 |
| GregoBase [open data export](https://gregobase.net/downloads/gregobase.json.gz), CC0, generated 2026-12-20T02:31:30Z (SHA-256 `57dfefa9…`; full digest in the [tool README](../../../scripts/research/cn-5a/README.md)) | 20,911 transcribed chants with their source books and pages. Searched for passages matching each pattern of the corpus extension, and counted: [pattern counts](results/gregobase-mining.md)                                                                                                  |
| [ECHOES from the Past](https://echoes.fcsh.unl.pt/project-outcomes/)                                                                                                                                                    | About a hundred GABC files and their MEI Neumes conversions, with a conversion table (<https://github.com/ECHOES-from-the-Past/GABCtoMEI>). Not mined here; a candidate for a larger corpus                                                                                                   |
| Gregorio source, `gabc-glyphs-determination.c` and `gabc-elements-determination.c`, `master` at `261cb0f8` (2026-04-19)                                                                                                 | Glyph determination is a left-to-right state machine: each note either joins the current glyph or starts a new one. Shapes are authored in the GABC; Gregorio never chooses a diamond from pitches. A repeated pitch always starts a new glyph                                                |
| Gregorio 6.0.0, run locally                                                                                                                                                                                             | The glyphs it determines for each example’s GABC: [`results/gregorio-glyphs.json`](results/gregorio-glyphs.json)                                                                                                                                                                              |
| [Chant the Hours GABC editor](https://chantthehours.org/gabc-editor/)                                                                                                                                                   | Accessible. It renders GABC in the browser with the Exsurge library (`exsurge.min.js`) and plays it with abcjs. It is a GABC text editor: grouping and shapes come from the typed GABC, so it gives no evidence about pitch-first resolution. Its neume determination was not studied further |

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

## Corpus extension

Added after the first review, to test the rules the first report was
least sure of.

### Method

1. The GregoBase export was searched for elements matching each wanted
   pattern
   ([`mine-gregobase.mjs`](../../../scripts/research/cn-5a/mine-gregobase.mjs)),
   restricted to books whose pages could be read.
2. Candidates were picked for clarity and variety, not at random.
3. Each was then read on the page image as before: shapes first, then
   compared with the transcription. All eight agree with GregoBase.

### What the transcription counts are

The [pattern counts](results/gregobase-mining.md) say how often
transcribers encoded a pattern in each book. They are useful for two
things: finding passages, and judging whether a print example is typical
or isolated. They are not print evidence. A stem, a diamond or a
separation in GABC is the transcriber’s reading; plain squares say nothing
about how the print joins them. Transcribers also differ in habits. Only
the corpus examples were checked against a page.

### Coverage of the requested categories

| Category                                              | Print example                               | Result                                                                                                                                                                                                                                            | Standing                                                                                                                                                          |
| ----------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purely ascending element of six or more notes         | VA-1, Vatican p. 523                        | Three Podatus in a staircase. Six such elements exist in the whole export, five of them this formula; none is longer                                                                                                                              | One print reading of one formula                                                                                                                                  |
| Longer ascent followed by one descending note         | VA-2, Vatican p. 282                        | Four up and one down is a Podatus and a Torculus. The first report’s extrapolated rule drew a Punctum, a Podatus and a Clivis                                                                                                                     | One print reading; 143 of 173 transcriptions agree. No example with five or more ascending notes was found                                                        |
| Porrectus followed by descending diamonds             | VA-5, Vatican p. 243; OP-1, Dominican p. 58 | Confirmed in both traditions                                                                                                                                                                                                                      | Print, two traditions. But see VA-3                                                                                                                               |
| The same notes without a Porrectus                    | VA-3, Vatican p. 154                        | Down, up and a descent drawn as a Clivis and a stemmed Climacus                                                                                                                                                                                   | Print. The Vatican transcriptions use both forms about equally when the third note returns to the first, and this form otherwise; the Dominican ones almost never |
| Porrectus flexus embedded in a longer element         | VA-6, Vatican p. 63                         | Not found as such. The one embedded down–up–down read in print turns up again and is a Clivis and a Porrectus. As a whole element the Porrectus flexus is printed as ChantPad draws it (Vatican p. 58, “-ti-” of _Adjutor_, looked at, not added) | One print reading                                                                                                                                                 |
| Odd-length ascent with a descending tail              | VA-4, Vatican p. 154; OP-2, Dominican p. 70 | The two traditions differ: Podatus and stemmed Climacus (Vatican); Punctum, Podatus and diamonds (Dominican)                                                                                                                                      | Vatican: print and transcriptions. Dominican: one low-resolution reading, supported by transcriptions                                                             |
| Accidental inside or between elements of one syllable | VA-5, Vatican p. 243                        | A flat stands between two elements, before the element whose first note it alters, and takes its own width                                                                                                                                        | Print, between elements. Inside an element: 551 transcriptions, none checked                                                                                      |
| Interior rhythmic signs and authored forms            | PN-12 in the Liber Usualis, p. 779; VA-3    | A vertical episema under the first diamond of a tail and a mora dot after its last. A stem inside an element (VA-3)                                                                                                                               | Print. The Vatican and Dominican books carry no rhythmic signs; the Liber’s constructions are otherwise the Vatican’s in every passage compared                   |

### Findings

- **Two rules are edition conventions.** An odd ascent with a tail, and a
  down–up–descent, are drawn differently by the Dominican and Vatican
  books, and the second differs within the Vatican book. A default for
  either is a choice of convention, not a fact about the notes.
- **Both unsourced rules of the first report were wrong** (VA-2, VA-6).
- **Long ascents are rare.** Six notes is the most found, in one formula.
- **Long elements are not rare.** 40,873 transcribed elements (2.8%) have
  more than five notes; the longest transcribed in the Vatican Graduale
  has 18. Those lengths were not checked in print.
- **Rhythmic signs are an edition layer.** They are frequent inside long
  elements in the Liber transcriptions (9,584 elements) and absent from
  the Vatican and Dominican books.

## Not covered

- **Accidentals inside an element.** Only an accidental between two
  elements was read in print (VA-5).
- **An ascent of five or more notes that falls one note**, and an odd
  staircase longer than five notes. No example was found.
- **A Porrectus flexus inside a longer element** as such.
- **The printed Antiphonale Monasticum**, the Dominican Graduale at
  reading resolution, and any manuscript source.
- **Cut widths.** `/` and `//` follow the GregoBase encoding. Only the
  presence of each cut was checked against the print.
- **Liquescence and forms other than virga and quilisma** on longer
  elements.
