# CN-6: authored forms and shape breaks

Status: **proposed** (2026-12-24). Only CN-6A, this design, is authorized.
Every later milestone needs its own go-ahead.

Design: [CN-6A package](../research/cn-6a/README.md). Owner decisions: [the ten decisions](../research/cn-6a/decisions.md). Decision record:
[ADR 0032, proposed](../adrs/0032-authored-forms-and-shape-breaks-constrain-resolution.md).
Parent: [compositional neume architecture](compositional-neume-architecture.md).

## Three separate approvals

1. **Design**: the ADR and rules are right. Permits planning only.
2. **Implementation**: one named milestone may be written and merged. It must
   not change what users can do or save.
3. **Activation**: users get it, and v12 files start to exist. This cannot be
   taken back once files are saved.

No approval implies the next.

## Milestones

One pull request each. The owner merges.

| Milestone                           | Content                                                                                                                     | User-visible change |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| CN-6A                               | Design, evidence, ADR 0032                                                                                                  | None                |
| **CN-6B-1** Reader isolation        | Audit of every reader dependency, then the frozen rules module for v1 to v11. Nothing else                                  | None                |
| **CN-6B-2** Constrained resolution  | Run limits and rules C, H and V in the resolver; no figure key bypasses a constraint; unreachable from documents            | None                |
| **CN-6B-3** Drawings                | Quilisma head, stemless joins, virga after a column, descending boundaries, targets, signs by resolved shape; review sheets | None                |
| **CN-6B-4** Domain and commands     | Local validity, `startsShape`, boundary-aware commands, behind the switch                                                   | None                |
| **CN-6B-5** Editor surfaces and v12 | Controls, labels, messages, the v12 reader and writer, behind the switch                                                    | None                |
| **CN-6B-6** Activation              | Switch removed, v12 written, transcription acceptance                                                                       | Yes                 |
| CN-6C                               | Explicit diamonds, then virga, inside groups                                                                                | Own plan            |
| CN-6D                               | Mora on other notes                                                                                                         | Own plan            |
| CN-6E, CN-6F                        | Liquescence in longer groups; accidentals inside a group. Print evidence first                                              | Own plan            |

### Why this order

- Reader isolation is first because it is small, useful by itself, and protects
  saved files from every later step. It must be merged before any rule table
  widens.
- Structure comes before drawing, so that shapes are settled before anyone
  judges ink.
- Drawing comes before commands, so that you can reject a drawing before
  anything depends on it.
- CN-6C precedes CN-6D, as you prefer. It completes the corpus shapes and the
  Liber's second quilisma form. CN-6D depends on neither CN-6B-2 nor CN-6C, so
  it can move earlier. The Liber transcriptions favour it: 2,124 of 5,747
  unnamed elements with a mora have one before the final note, and one is now
  read in print.

### The temporary switch (D9)

As in CN-5B: one constant that production leaves off, and tests can turn on.
While it is off, validation refuses every new fact, so none can enter a
document, the clipboard or a file. CN-6B-6 removes the switch itself.

## Gates

| Gate | After   | Owner approves                                                                          |
| ---- | ------- | --------------------------------------------------------------------------------------- |
| G1   | CN-6A   | ADR 0032 and the decisions still open. Separately, whether CN-6B-1 may start            |
| G2   | CN-6B-3 | Each new drawing, including the last-note virga (D6) and every descending boundary (D7) |
| G3   | CN-6B-4 | Editing results, case by case, for D1 to D3                                             |
| G4   | CN-6B-5 | The v12 shape and the editor wording                                                    |
| G5   | CN-6B-6 | Activation, after hands-on transcription                                                |

### What G2 must decide about descending boundaries

- The sheet covers **explicit** ones (at a break) and **implicit** ones (at a
  quilisma, with no break), for every pair of shapes in the
  [sweep](../research/cn-6a/results/constraints.md#shapes-that-start-below-the-shape-before),
  including after diamonds.
- Each is shown beside the same notes with a cut, and must be visibly different.
- A redundant break is shown beside the unbroken group, and must be identical.
- If any pair has no satisfactory drawing, the
  [alternatives](../research/cn-6a/design.md#26-boundaries-that-descend-d7) go
  back to the owner. CN-6B-4 does not start until the owner has chosen.

## Verification

Every milestone runs the [testing guide](../testing.md)'s required checks, and:

| Milestone | Must show                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CN-6B-1   | Every v1 to v11 sweep case and committed old file gives the same acceptance, message and document as `f93c2a7`. The complete dependency path is listed from the import graph, each entry marked frozen or shared. With **each** live rule widened in turn inside a test (forms, mora, liquescence, group limit, validators), old readers still refuse what they refuse today                                 |
| CN-6B-2   | Unconstrained groups resolve identically to results **recorded from `f93c2a7`**, over the full existing enumeration, not to a call of the same code. Totality argued by cases, supported by a sweep. The 20 representative cases, 19 corpus examples and 12 readings give their expected shapes; SL-1, VA-5, OP-1, QP-5 and QP-13 wait for CN-6C, and QP-14 is a known gap. The figure key obligations below |
| CN-6B-3   | Geometry and layout baselines: 0 changes. No pin regenerated. Every new junction pair on a review sheet beside its print crop, where one exists; the G2 sheet above. Every sign on every note of every constrained **named** contour, and of unnamed ones in a bounded sweep, finds a place without throwing                                                                                                 |
| CN-6B-4   | Every edit at every position of groups up to six notes, with every valid constraint set: the result matches the validity tables, or the document is unchanged with a reason. Break count changes only as section 2 of the design allows. Undo is exact. Named and unnamed validity agree on forms and breaks                                                                                                 |
| CN-6B-5   | v12 round trip; v11 refuses both new facts; clipboard keeps both; labels and keyboard use checked in the browser suite. The form control offers exactly what validation accepts. No message claims that an unnamed group has no forms                                                                                                                                                                        |
| CN-6B-6   | All of the above on the activated build. Transcription of the 22 corpus examples and 15 readings by hand in the editor, signs and liquescence included, with known differences listed. Existing files unchanged on screen                                                                                                                                                                                    |

### Constrained groups that keep a figure name

From the [audit](../research/cn-6a/design.md#45-groups-that-keep-a-figure-name).
`e(w)fe` is a Torculus by name and a head and a Clivis on the page.

| Obligation                                                             | Shown in     | How                                                                                                                                      |
| ---------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Classification ignores breaks and forms                                | CN-6B-2      | Same name with and without constraints, all 14 figures                                                                                   |
| A figure key cannot bypass a constraint                                | CN-6B-2      | For all 14 figures and every valid constraint set, resolving with the key and without it gives the same shapes. A break is never ignored |
| Only exact approved cases stay whole                                   | CN-6B-2      | A quilisma on the first note of a three-note Scandicus is not drawn on the middle one                                                    |
| Signs, targets and obstacles follow the shapes                         | CN-6B-3      | The sign sweep above                                                                                                                     |
| Score, system rebuild and entry preview agree                          | CN-6B-3      | Same geometry from each caller                                                                                                           |
| A redundant break moves nothing                                        | CN-6B-3      | Same ink, targets and lyric anchor as the unbroken figure                                                                                |
| Mora choices, names, note movement and mark ownership keep their basis | CN-6B-4      | Same result with and without constraints, or as the validity tables say                                                                  |
| Playback ignores forms and breaks                                      | CN-6B-4      | Same performance with and without them                                                                                                   |
| Unconstrained engraving is unchanged                                   | CN-6B-2 to 6 | Existing baselines and pins, 0 changes                                                                                                   |

Sweeps must stay near one second locally, because hosted runs are several times
slower. Split them rather than raising a timeout.

Corpus target at CN-6B-6: 19 of 22 examples with the printed shapes. This
measures shapes. Your visual approval is separate.

## Stop and ask

- An approved drawing, baseline or pin would change.
- An old reader's result would change.
- A withheld rule would be needed as a default.
- A conflict appears that a note and its neighbours cannot reveal.
- A second resolver, or a stored construction, seems necessary.
- New print evidence contradicts rules C, H or V, beyond the known gap at QP-14.
- No satisfactory drawing is found for a descending boundary.

## Out of scope

Activating G11a, G12 or G13; GABC import or export; issues #211, #214 and #215;
new neume kinds; cut widths; breaking a group across systems; and changes to
approved engraving.
