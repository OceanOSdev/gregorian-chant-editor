# CN-6A: authored forms and shape breaks

Design milestone, 2026-12-24. Status: **proposed, for owner review.**
Nothing here is implemented, and no production code, schema, default rule or
approved baseline changes.

CN-5B lets a group hold any notes, and draws them by automatic rules. CN-6
lets an author say what those rules cannot know: that a note is a quilisma,
or that a new shape starts at a note without a visible cut.

## The package

- [Owner decisions](decisions.md): the ten decisions, one by one.
- [Design](design.md): the model, editing behaviour, constraint resolution,
  validity tables, limits and persistence.
- [Evidence](evidence.md): fifteen new print readings, transcription counts
  and what each does and does not show.
- [Proposed ADR 0032](../../adrs/0032-authored-forms-and-shape-breaks-constrain-resolution.md):
  the decisions only.
- [Implementation plan](../../plans/cn-6-authored-forms-and-shape-breaks.md):
  milestones, gates and verification.
- Generated results: [transcription counts](results/transcription-counts.md)
  and [constrained resolution](results/constraints.md). The
  [tools](../../../scripts/research/cn-6a/README.md) reproduce them.

## What changed since the first proposal

1. **A shape break is a boundary, not a mark on a note.** Deleting the note
   that stores it must not delete the boundary. The first proposal said it
   did.
2. **A quilisma is not simply a head of its own.** In print it stands
   _under_ the next note unless the melody then falls. The first proposal
   would have drawn the commonest case wrongly.
3. **A break where a shape already starts can still matter.** It makes the
   notes after it read afresh (VA-6), so breaks are never tidied away.
4. **A boundary before a lower note has no print reading**, and today's joins
   would make it look like a cut. This includes a quilisma below the note before
   it, with no break.

## What the first review changed

- **Rules and outcomes are separated.** Only the quilisma's own drawing and the
  last-note virga are prescribed; the existing procedure decides the rest.
- **The virga needs the end of the group**, not of a run. The prototype was
  wrong and is corrected.
- **Two readings were added.** One agrees with the procedure. The other, QP-14,
  shows a Porrectus flexus that the model cannot produce.
- **Descending boundaries** have one test for explicit and implicit cases, and
  no automatic outcome if it fails.
- **Named contours** have an audit of the code that reads the figure name.
- **Results are asserted** for each stage separately, and the reader audit covers
  the whole validation path.

## Decisions for the owner

The [decision record](decisions.md) gives the alternatives, evidence,
limitations and recommendation for each.

| #   | Decision                                  | Recommendation                                                                   | Owner, 2026-12-25                       |
| --- | ----------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------- |
| D1  | Deleting the note that stores a break     | The boundary stays                                                               | Approved                                |
| D2  | Inserting at a break                      | The gesture chooses the side                                                     | Approved                                |
| D3  | Splitting at a break, then merging        | The cut replaces the break; undo restores it                                     | Approved                                |
| D4  | When a quilisma is valid                  | Higher next note in the same group, no break between, not a quilisma             | Approved as the application contract    |
| D5  | How a quilisma is drawn                   | Column, or a head when the melody then falls; the rest by the existing procedure | **Open**, clarified                     |
| D6  | A last note above a quilisma column       | A derived virga at the end of the group                                          | In principle; clarification and drawing |
| D7  | A boundary before a lower note            | Allow, if visibly different from a cut. **No print evidence**                    | On condition of the drawing             |
| D8  | Isolating old file readers                | A frozen copy of today's rules                                                   | Approved                                |
| D9  | Keeping unfinished work out of production | One temporary switch                                                             | Approved                                |
| D10 | What acceptance means                     | Design, implementation and activation separately                                 | Approved                                |
