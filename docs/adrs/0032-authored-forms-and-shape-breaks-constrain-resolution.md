# 32. Authored forms and shape breaks constrain engraving resolution

Date: 2026-12-24

## Status

Proposed (CN-6A). The owner accepted the direction in principle, and most of the
ten [decisions](../research/cn-6a/decisions.md), on 2026-12-25. Final acceptance
waits for review of the revised package. Nothing is implemented, and acceptance
would not authorize implementation or activation.

It qualifies four Accepted records, listed under
[Earlier decisions qualified](#earlier-decisions-qualified). They stay Accepted.
Each gets a “Subsequent evolution” note only when this record is accepted.

## Context

Resolution reads pitches, plus a few authored forms tied to named figures. Ten
of the 22 corpus examples are printed with shapes it does not choose. The
missing facts are of two kinds: the form of a note, and where one shape ends
and the next begins.

The [CN-6A evidence](../research/cn-6a/evidence.md) adds fifteen print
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
5. **One resolver.** An approved whole figure resolves as today when the notes
   match an approved case exactly: no break, and only the forms that case has.
   Otherwise the group is cut into runs at the constraints, and each run is read
   by the open procedure of ADR 0031. Three rules are added for a quilisma: it
   stands under the next note, or is a head of its own when the melody then
   falls, and a last higher note that ends the **group** is a virga. The
   procedure decides every other shape
   ([design](../research/cn-6a/design.md#33-how-it-is-drawn-d5-d6)).
   Unconstrained groups resolve exactly as before.
6. **The figure name does not decide the drawing of a constrained group.**
   Classification stays derived from pitch. A supplied figure key cannot bypass
   a constraint, and whatever depends on geometry follows the resolved shapes.
   Names, mora choices, movement rules and playback keep their present basis
   ([audit](../research/cn-6a/design.md#45-groups-that-keep-a-figure-name)).
7. **A boundary may descend, if it does not look like a cut.** Automatic
   resolution still never starts a part below the one before it, except a
   diamond tail. A break, or a quilisma without a break, may. Every such
   boundary needs an approved drawing that is visibly different from a cut. If
   none is found, the alternatives return to the owner. A redundant break stays
   invisible on purpose; that is a comparison with the unbroken group, not with
   a cut.
8. **Withheld rules stay withheld.** An author can produce the shapes of G12 and
   G13 with breaks, and later those of G11a with explicit diamonds. That does
   not adopt those rules as defaults.
9. **Old readers are isolated.** The v1 to v11 readers judge documents by a
   frozen copy of the rules in force before CN-6. This covers their whole
   validation path, audited dependency by dependency, not only the form, mora
   and liquescence tables. Later domain rules cannot widen them.
10. **Native v12** adds the shape break and the wider quilisma rule. The writer
    writes v12 for every document.

## Earlier decisions qualified

| Record and clause                                                                        | It says                                                                                                                     | Under this record                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [ADR 0019](0019-authored-note-forms-and-neume-contours.md), decision 3                   | A quilisma is valid on the first note of a Podatus and the middle of a three-note Scandicus; other forms are not authorable | The quilisma row is replaced by decision 3 here. The virga and inclinatum rows stay. Its rule against dropping or moving a form stays                                                                                                                                                                                                                 |
| [ADR 0029](0029-derive-neume-figures-from-open-note-groups.md), editing policy           | Authored marks are never silently transferred between notes                                                                 | Unchanged for forms and marks. A break is not a mark: moving its storage keeps the same boundary                                                                                                                                                                                                                                                      |
| ADR 0029, deferred decisions                                                             | The representation of an unjoined construction is open                                                                      | The shape break is that representation                                                                                                                                                                                                                                                                                                                |
| [ADR 0030](0030-resolve-neume-engraving-as-explicit-constructions.md), decisions 1 and 6 | The resolver maps a figure key, pitches and appearance; precedence is liquescence, form, contour                            | Authored constraints come before the figure key. For unconstrained figures the precedence is unchanged                                                                                                                                                                                                                                                |
| [ADR 0031](0031-open-ended-note-groups-as-neumatic-elements.md), decision 6              | A valid current figure resolves exactly as in ADR 0030; no part starts below the one before, except a diamond tail          | The first holds for the exact approved cases. The second holds for automatic resolution                                                                                                                                                                                                                                                               |
| ADR 0031, decision 10                                                                    | Forms stay limited to the figures that allow them today                                                                     | Widened for the quilisma only                                                                                                                                                                                                                                                                                                                         |
| ADR 0031, decision 13                                                                    | “Constructions, profiles, rule names and breaks are never stored”                                                           | Still true of **derived** breaks: where a system wraps, or where a wide group might be divided. A **shape break** is an authored relationship between two notes. It is stored, says nothing about systems, and is not a place where a line may wrap (decision 12 and [ADR 0010](0010-derive-wrapping-from-music-and-lyric-geometry.md) are unchanged) |

ADR 0031 decision 7 (withheld rules) and ADR 0027 (no quilisma on a liquescent
pair) are not changed.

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

- **Forms only.** Cannot express five of the ten corpus examples that differ
  today: those that need a break.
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
