# CN-6A: authored forms and shape breaks

Design milestone, 2026-12-24. Status: **proposed, for owner review.**
Nothing here is implemented, and no production code, schema, default rule or
approved baseline changes.

CN-5B lets a group hold any notes, and draws them by automatic rules. CN-6
lets an author say what those rules cannot know: that a note is a quilisma,
or that a new shape starts at a note without a visible cut.

## The package

- [Owner decisions](decisions.md): the ten open decisions, one by one.
- [Design](design.md): the model, editing behaviour, constraint resolution,
  validity tables, limits and persistence.
- [Evidence](evidence.md): thirteen new print readings, transcription counts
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
4. **A break to a lower note has no print reading.** It is a real open
   question, not a detail.

## Decisions for the owner

All ten are open. The [decision record](decisions.md) gives the alternatives,
evidence, limitations and recommendation for each.

| #   | Decision                                  | Recommendation                                                       | Owner's preliminary position         |
| --- | ----------------------------------------- | -------------------------------------------------------------------- | ------------------------------------ |
| D1  | Deleting the note that stores a break     | The boundary stays                                                   | –                                    |
| D2  | Inserting at a break                      | The gesture chooses the side                                         | –                                    |
| D3  | Splitting at a break, then merging        | The cut replaces the break; merging does not restore it; undo does   | Agrees                               |
| D4  | When a quilisma is valid                  | Higher next note in the same group, no break between, not a quilisma | –                                    |
| D5  | How a quilisma is drawn                   | Rules Q1 to Q4, Vatican form                                         | –                                    |
| D6  | A last note above a quilisma column       | Derive a virga                                                       | Favors, with conditions              |
| D7  | A break before a lower note               | Allow, if visibly distinct from a cut. **No print evidence**         | Allows in principle, with conditions |
| D8  | Isolating old file readers                | A frozen copy of today's rules                                       | v12 accepted in principle            |
| D9  | Keeping unfinished work out of production | One temporary switch                                                 | –                                    |
| D10 | What acceptance means                     | The ADR only; CN-6B-1 separately                                     | Pending independent review           |
