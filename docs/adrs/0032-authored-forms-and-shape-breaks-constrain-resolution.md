# 32. Authored forms and shape breaks constrain engraving resolution

Date: 2026-12-24

## Status

Proposed (CN-6A), for owner review. The owner agreed the direction in
principle on 2026-12-24. Ten [decisions](../research/cn-6a/decisions.md) are open.
Nothing is implemented, and acceptance would not
authorize implementation or activation.

If accepted, it extends
[ADR 0019](0019-authored-note-forms-and-neume-contours.md) (where a quilisma is
valid), [ADR 0030](0030-resolve-neume-engraving-as-explicit-constructions.md)
and [ADR 0031](0031-open-ended-note-groups-as-neumatic-elements.md) (what
resolution reads), and takes up the unjoined construction that
[ADR 0029](0029-derive-neume-figures-from-open-note-groups.md) deferred. All
stay Accepted.

## Context

Resolution reads pitches, plus a few authored forms tied to named figures. Ten
of the 22 corpus examples are printed with shapes it does not choose. The
missing facts are of two kinds: the form of a note, and where one shape ends
and the next begins.

The [CN-6A evidence](../research/cn-6a/evidence.md) adds thirteen print
readings. They show that a quilisma belongs to the rise towards its next note,
in contours with and without a figure name.

## Decision

1. **Two authored facts.** A note may carry a `form`, as today, and may start a
   new shape inside its group (a **shape break**). Constructions, shapes and
   junctions stay derived and are never stored.
2. **A break is a boundary between two adjacent notes.** It is stored on the
   note that follows it. Storage does not make it a property of that note.
   - It survives an edit while a note remains on both sides.
   - Deleting the note that stores it moves the storage to the next note of
     that shape. This is not the transfer of a mark that ADR 0029 forbids: the
     boundary does not change.
   - Insertion at a break says on which side the new note belongs.
   - A split at a break replaces it with the cut. A merge does not restore it.
3. **Validity is local.** Whether a form or break is allowed depends on the
   note and its neighbours in the group, not on a figure name and never on the
   drawing. A quilisma needs a higher next note in its group, with no break
   between, that is not itself a quilisma.
4. **No constraint is ignored or ranked.** Conflicting constraints are
   invalid. An edit that would create a conflict is refused with a reason and
   changes nothing. A redundant break stays stored.
5. **One resolver.** Approved whole figures resolve as today when their exact
   authored case is in the approved table. Otherwise the group is cut into runs
   at the constraints, and each run is read by the open procedure of ADR 0031,
   extended with the quilisma rules Q1 to Q4 of the
   [design](../research/cn-6a/design.md#33-how-it-is-drawn-d5-d6).
   Unconstrained groups resolve exactly as before.
6. **ADR 0031 decision 6 is qualified.** Automatic resolution still never
   starts a part below the one before it, except a diamond tail. An authored
   constraint may. For a break before a lower note this depends on an approved
   drawing that differs visibly from a cut; no print example is known.
7. **Withheld rules stay withheld.** An author may produce the shapes of G11a,
   G12 and G13 by constraints. That does not adopt those rules as defaults.
8. **Old readers are isolated.** The v1 to v11 readers judge authored notation
   by a frozen copy of the rules in force before CN-6. Later domain rules
   cannot widen them.
9. **Native v12** adds the shape break and the wider quilisma rule. The writer
   writes v12 for every document.

## Consequences

### Positive

- Authors can correct the shapes automatic rules get wrong, with two small
  facts that survive ordinary editing.
- No new neume kind and no second engraving engine.
- Domain rules can change later without touching old file versions.

### Negative

- Commands must treat breaks as boundaries. Copying note objects unchanged is
  not enough, and each command needs tests for it.
- Split then merge is not a round trip for a break. Undo is.
- A pitch change can be refused because of a neighbouring quilisma.
- The frozen rules duplicate small tables on purpose.
- Documents saved as v12 do not open in older builds.
- Breaks only separate. The
  [design](../research/cn-6a/design.md#5-what-the-model-cannot-express) lists
  constructions that stay out of reach.

## Alternatives considered

- **Forms only.** Cannot express five of the ten corpus examples.
- **A stored list of shapes per group.** Rejected again, as in ADR 0029: every
  note edit would have to repair it.
- **A break that is an ordinary property of its note.** Rejected: deleting the
  note would silently join two shapes.
- **Keeping an invalid override, inactive.** Rejected: it hides authored state.
- **Dropping it with a notice.** Rejected: it loses authored notation.

## Deferred

Explicit diamonds and virgae inside groups, mora on other notes, liquescence in
longer groups, accidentals inside a group, an explicit square, cut widths, a
relationship that joins notes, and GABC interchange.
