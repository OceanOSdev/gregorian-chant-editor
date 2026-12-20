# CN-5B-4 rhythmic-sign audit (generated)

Written by `scripts/verification/sign-placement/sign-placement.audit.ts`. Do not edit by hand; see [README.md](README.md).

## Sweeps

| Sweep | Cases                                                                                                                                                                                  | Groups | Drawings  | H placed  | V placed  | Mora placed | Outer pair (row 0) | Largest row-0 distance | Further rows (cases) | Largest row | Largest further-row distance | Left-of-ink V (by offset) | Latest V candidate | Notes per column | Least column spacing | Failures |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------- | --------- | --------- | ----------- | ------------------ | ---------------------- | -------------------- | ----------- | ---------------------------- | ------------------------- | ------------------ | ---------------- | -------------------- | -------- |
| A     | Every mark subset; 2–5 notes, steps −2..+2, from 0                                                                                                                                     | 654    | 1,218,048 | 3,026,432 | 3,026,432 | 609,024     | 1,536              | 87                     | 0 (0)                | –           | –                            | 2,560 (-9: 2,560)         | 98                 | 2                | 10.5                 | 0        |
| B     | Every mark subset; 2–4 notes, steps −4..+4, from 0                                                                                                                                     | 297    | 145,920   | 290,816   | 290,816   | 72,960      | 128                | 111                    | 0 (0)                | –           | –                            | 0                         | 39                 | 2                | 10.5                 | 0        |
| C     | Every mark subset; 2–3 notes, steps −8..+8, from 0                                                                                                                                     | 32     | 4,096     | 6,144     | 6,144     | 2,048       | 0                  | –                      | 0 (0)                | –           | –                            | 0                         | 35                 | 2                | 10.5                 | 0        |
| D     | Every mark subset; 2–4 notes, steps −2..+2, from −10, −5, −1, 6, 9 and 14                                                                                                              | 462    | 218,112   | 433,152   | 433,152   | 109,056     | 384                | 195                    | 0 (0)                | –           | –                            | 0                         | 44                 | 2                | 10.5                 | 0        |
| E     | Every mark subset; 6 notes, steps −1..+1 (repeated pitches), from 3                                                                                                                    | 243    | 1,990,656 | 5,971,968 | 5,971,968 | 995,328     | 1,024              | 59                     | 0 (0)                | –           | –                            | 0                         | 38                 | 2                | 10.5                 | 0        |
| F     | Seed 20261220; 6–255 notes, steps up to 1–7, four registers, mark densities 0.1–1                                                                                                      | 1,380  | 6,900     | 136,118   | 135,976   | 4,809       | 2,596              | 359                    | 27 (27)              | 1           | 269                          | 0                         | 44                 | 2                | 10.5                 | 0        |
| G     | Repeated units (21 shapes × 7, 12, 30, 255 notes × 3 registers); every mark at once, and every subset of a 3-note window over no marks or every mark                                   | 252    | 371,196   | 7,115,472 | 7,115,472 | 371,196     | 0                  | –                      | 0 (0)                | –           | –                            | 0                         | 39                 | 2                | 10.5                 | 0        |
| H     | Seed 4242; prefix and note-attached flats and naturals with random marks, 2–5 notes, and 24, 64 and 255 notes                                                                          | 657    | 15,765    | 59,470    | 59,467    | 10,830      | 91                 | 167                    | 0 (0)                | –           | –                            | 100 (-9: 100)             | 98                 | 2                | 10.5                 | 0        |
| I     | Seed 777; 40,000 groups of 6–12 notes, steps up to 3–8, within −6..12                                                                                                                  | 40,000 | 40,000    | 233,554   | 233,389   | 27,947      | 6,993              | 213                    | 51 (51)              | 1           | 135                          | 0                         | 47                 | 2                | 10.5                 | 0        |
| J     | Each fallback case of A–I with vertical episemata added to every note, and with vertical episemata alone                                                                               | 78     | 156       | 3,725     | 8,634     | 110         | 256                | 359                    | 78 (78)              | 1           | 269                          | 0                         | 44                 | 2                | 10.5                 | 0        |
| N     | Every mark subset; 2–4 notes, steps −3..+3, from −4, 0, 3, 6 and 10; and 5 notes, steps −2..+2, from −4, 3 and 8                                                                       | 2,561  | 3,947,008 | 9,662,720 | 9,662,720 | 1,973,504   | 8,832              | 147                    | 0 (0)                | –           | –                            | 2,560 (-9: 2,560)         | 98                 | 2                | 10.5                 | 0        |
| K     | Seed 5151; 24 hill-climbs of 1,000 steps on 3–12 notes, steps up to ±8, −10..18, every mark or episemata only; score: latest vertical candidate used (60+ is the left-of-ink fallback) | 24     | 22,886    | 179,315   | 179,315   | 12,008      | 17,272             | 333                    | 49 (49)              | 1           | 197                          | 394 (-9: 394)             | 98                 | 2                | 10.5                 | 0        |

## Failures

None.

## Extremes

- A, largest row-0 distance 87: `0,-2,0,1,3 | - H H - -`
- A, latest vertical candidate 98: `0,1,2,0,-2 | - HV H - -`
- B, largest row-0 distance 111: `0,-4,-2,1 | - H H -`
- B, latest vertical candidate 39: `0,-3,-1,-1 | - - HV -`
- C, latest vertical candidate 35: `0,0,2 | - - HV`
- D, largest row-0 distance 195: `-10,-11,-9,-7 | - - H -`
- D, latest vertical candidate 44: `-5,-3,-3 | - HV -`
- E, largest row-0 distance 59: `3,4,5,6,7,8 | H H H - - -`
- E, latest vertical candidate 38: `3,2,2,3,4,3 | - - - HV - -`
- F, largest further row 1: `3,6,7,12,15,12,16,18,18 | - HV H H V H V V HM`
- F, largest further-row distance 269: `3,5,0,2,-1,-7,-10,-11,-12,-12,-10,-9,-10,-12,-11,-12,-12,-12,-12,-6,-11,-12,-11,-7,-9,-12,-12,-12,-11,-8,-12,-10,-12,-12,-12,-12,-8,-9,-6,-4,-2,1,-5,-… (762 characters)`
- F, largest row-0 distance 359: `3,2,5,3,1,3,4,6,5,8,10,12,12,12,11,14,13,15,15,14,15,15,16,17,18,18,18,16,13,13,15,14,11,8,7,9,11,12,10,10,12,14,16,13,14,14,16,18,17,18,18,15,12,12,1… (1353 characters)`
- F, latest vertical candidate 44: `3,-3,4,5,1,3,-2,-5,-6,-6,-6,-4,3,-1,-5,-6,-5,-6,-3,-6,-2,3,8,7 | HV HV HV - - - V HV V - V H V H V - - - H HV V - - M`
- G, latest vertical candidate 39: `-8,-7,-6,-8,-7,-6,-8,-7,-6,-8,-7,-6 | HV HV HV HV HV HV HV HV HV HV HV HVM`
- H, largest row-0 distance 167: `3,4,5,3,3,1,0,-2,-3,-1,0,-1,1,3,5,5,2,1,1,0,2,5,6,7,5,4,3,2,3,4,2,1,1,2,1,0,1,2,-1,2,4,4,4,3,1,3,5,3,6,8,6,7,10,9,7,9,10,10,12,10,12,12,12,12,9,9,10,8… (1207 characters)`
- H, latest vertical candidate 98: `0,1,2,0,-2 | HV HV HV HV HV`
- I, largest further row 1: `3,-1,-6,-6,0,-2,-1,0,3 | HV HV HV HV HV HV HV HV HVM`
- I, largest further-row distance 135: `3,-3,-2,1,3,4,11,12,5 | HV HV HV HV HV HV HV HV HVM`
- I, largest row-0 distance 213: `3,-2,-2,-6,-5,-4,2,7,12,12,9 | H HV HV HV H H HV HV V HV HV`
- I, latest vertical candidate 47: `3,5,6,-2,4,-3,5 | HV HV HV HV HV HV HVM`
- J, largest further row 1: `3,6,7,12,15,12,16,18,18 | V HV HV HV V HV V V HVM`
- J, largest further-row distance 269: `3,5,0,2,-1,-7,-10,-11,-12,-12,-10,-9,-10,-12,-11,-12,-12,-12,-12,-6,-11,-12,-11,-7,-9,-12,-12,-12,-11,-8,-12,-10,-12,-12,-12,-12,-8,-9,-6,-4,-2,1,-5,-… (762 characters)`
- J, largest row-0 distance 359: `3,-3,-8,-11,-10,-10,-9,-9,-12,-6,-1,-6,-3,-6,-12,-11,-12,-10,-9,-8,-12,-12,-11,-6,-12,-12,-12,-12,-5,-4,-1,2,0,4,-3,-4,1,-5,-7,-7,-7,-3,-5,-6,-3,-1,0,… (1450 characters)`
- J, latest vertical candidate 44: `-8,-9,-8,-5,-2,-3,-7,-11,-10,-14,-14,-12,-14,-14,-13,-14,-12,-7,-4,-2,-2,-3,-3,-6,-5,-2,-2,-6,-6,-7,-10,-10,-9,-12,-11,-13,-14,-14,-14,-10,-10,-10,-14… (1645 characters)`
- N, largest row-0 distance 147: `-4,-7,-5,-3 | - H H -`
- N, latest vertical candidate 98: `-4,-3,-2,-4,-6 | - HV H - -`
- K, largest further row 1: `16,2,7,12,14,3,16,17,10,13,14,2 | HV HV HV HV HV HV HV HV HV HV HV HVM`
- K, largest further-row distance 197: `2,2,18,-3,0,3,4 | HV HV HV HV HV HV HVM`
- K, largest row-0 distance 333: `7,3,7,-10,-8,-10,-9,5,8,-7,18 | HV HV HV HV HV HV HV HV HV HV HVM`
- K, latest vertical candidate 98: `-4,-3,-2,5,18,18,14 | HV HV HV HV HV HV HV`

## Prefix accidentals (L)

2,000 cases with a left-of-ink tick, 60,288 drawings (each group pitch as the owner, flat and natural, alone or with a second prefix sign at each group pitch). Overlaps: 0. Least separation between a left-of-ink tick and a prefix glyph: 4.25 units, `0,1,2,0,-2 | - HV H - - | [{"kind":"flat","staffPosition":1,"noteIndex":null}]`.

## Rendered containment (M)

180 documents (every fallback case kept from A–I, and two 46-, 64-, 128- and 255-note groups in each of three registers), each laid out twice. Signs reach at most 201 units above the top staff line and 201 below the bottom line. Failures: none.

## Drawings

- [minimized-1.svg](svg/minimized-1.svg)
- [minimized-2.svg](svg/minimized-2.svg)
- [minimized-3.svg](svg/minimized-3.svg)
- [largest-row-1.svg](svg/largest-row-1.svg)
- [largest-row-2.svg](svg/largest-row-2.svg)
- [largest-row-3.svg](svg/largest-row-3.svg)
- [largest-further-row-distance.svg](svg/largest-further-row-distance.svg)
- [largest-row-0-distance.svg](svg/largest-row-0-distance.svg)
- [most-crowded-vertical.svg](svg/most-crowded-vertical.svg)
- [closest-prefix-accidental.svg](svg/closest-prefix-accidental.svg)
