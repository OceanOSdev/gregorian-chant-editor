# CN-6: authored forms and shape breaks

Status: **proposed** (2026-12-24). Only CN-6A, this design, is authorized.
Every later milestone needs its own go-ahead.

Design: [CN-6A package](../research/cn-6a/README.md). Open questions: [ten owner decisions](../research/cn-6a/decisions.md). Decision record:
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

| Milestone                           | Content                                                                                           | User-visible change |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------- |
| CN-6A                               | Design, evidence, ADR 0032                                                                        | None                |
| **CN-6B-1** Reader isolation        | The frozen rules module for v1 to v11. Nothing else                                               | None                |
| **CN-6B-2** Constrained resolution  | Run limits and rules Q1 to Q4 in the resolver; structure only, unreachable from documents         | None                |
| **CN-6B-3** Drawings                | Quilisma head, stemless joins, virga after a column, new junctions, targets, signs; review sheets | None                |
| **CN-6B-4** Domain and commands     | Local validity, `startsShape`, boundary-aware commands, behind the switch                         | None                |
| **CN-6B-5** Editor surfaces and v12 | Controls, labels, messages, the v12 reader and writer, behind the switch                          | None                |
| **CN-6B-6** Activation              | Switch removed, v12 written, transcription acceptance                                             | Yes                 |
| CN-6C                               | Explicit diamonds, then virga, inside groups                                                      | Own plan            |
| CN-6D                               | Mora on other notes                                                                               | Own plan            |
| CN-6E, CN-6F                        | Liquescence in longer groups; accidentals inside a group. Print evidence first                    | Own plan            |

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

| Gate | After   | Owner approves                                                                                |
| ---- | ------- | --------------------------------------------------------------------------------------------- |
| G1   | CN-6A   | ADR 0032 and decisions D1 to D9. Separately, whether CN-6B-1 may start                        |
| G2   | CN-6B-3 | Each new drawing, including Q1a (D6), and a break before a lower note shown beside a cut (D7) |
| G3   | CN-6B-4 | Editing results, case by case, for D1 to D3                                                   |
| G4   | CN-6B-5 | The v12 shape and the editor wording                                                          |
| G5   | CN-6B-6 | Activation, after hands-on transcription                                                      |

## Verification

Every milestone runs the [testing guide](../testing.md)'s required checks, and:

| Milestone | Must show                                                                                                                                                                                                                                                             |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CN-6B-1   | Every v1 to v11 sweep case and committed old file gives the same acceptance, message and document as `f93c2a7`. With the domain rules widened inside a test, old readers still refuse what they refuse today                                                          |
| CN-6B-2   | Unconstrained groups resolve identically, over the full existing enumeration. Totality argued by cases, supported by a sweep of breaks and quilismata. All 13 readings and the 19 corpus examples give the printed shapes; QP-5 and QP-13 are listed as needing CN-6C |
| CN-6B-3   | Geometry and layout baselines: 0 changes. No pin regenerated. Every new junction pair on a review sheet beside its print crop, where one exists. Signs placed on every note of the new parts in a bounded sweep                                                       |
| CN-6B-4   | Every edit at every position of groups up to six notes, with every valid constraint set: the result matches the validity tables, or the document is unchanged with a reason. Break count changes only as section 2 of the design allows. Undo is exact                |
| CN-6B-5   | v12 round trip; v11 refuses both new facts; clipboard keeps both; labels and keyboard use checked in the browser suite                                                                                                                                                |
| CN-6B-6   | All of the above on the activated build. Transcription of the 22 corpus examples and 13 readings by hand in the editor. Existing files unchanged on screen                                                                                                            |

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
- New print evidence contradicts Q1 to Q4.

## Out of scope

Activating G11a, G12 or G13; GABC import or export; issues #211, #214 and #215;
new neume kinds; cut widths; breaking a group across systems; and changes to
approved engraving.
