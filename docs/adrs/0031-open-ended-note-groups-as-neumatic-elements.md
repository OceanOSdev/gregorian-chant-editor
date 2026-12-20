# 31. Open-ended note groups as neumatic elements

Date: 2026-12-19

## Status

Proposed (CN-5A.3). Not accepted and not implemented. Nothing in production
changes with this record.

If accepted, it would complete the open-ended provisions that
[ADR 0029](0029-derive-neume-figures-from-open-note-groups.md) deferred and
extend [ADR 0030](0030-resolve-neume-engraving-as-explicit-constructions.md)'s
resolver beyond the current figures. Both stay Accepted. The details, the
evidence for each choice and the open points are in the
[design proposal](../research/cn-5a/design.md); this record states the
decisions only.

## Context

ADR 0029 made the stored neume a kind-less group and deferred everything
about groups that are not one of the 14 current figures. CN-4 (ADR 0030)
made engraving an explicit construction, total over the current figures
only. Today a group with no named figure is invalid: it cannot be entered,
stored or drawn, and a group cannot exceed five notes.

The [CN-5A research](../research/cn-5a/README.md) compared ways to draw
such groups against printed sources. Its findings relevant here:

- Neumatic cuts cannot be recovered from pitches. The best pitch-only
  segmenter was wrong about more than half of the cuts it made.
- Given the printed cuts as group boundaries, a small flat grammar over the
  existing elements reproduced most printed constructions and added no cut.
- Some constructions are confirmed in every source read, some depend on the
  edition, and some rest on one example. Both rules the research first
  extrapolated without a source were contradicted by print.
- The existing element builders suffice; the junctions do not generalize as
  written, and new part pairs are needed.

The owner reviewed that research (PR #193) and set the decisions this
record works from:

1. A note group represents one neumatic element.
2. A syllable may contain several note groups.
3. Existing group boundaries are preserved and serve as explicit neumatic
   cuts. Not every historical boundary reflects deliberate musical intent.
4. Continuous pitch-first entry does not silently introduce stored group
   boundaries. Starting, splitting and merging groups control them.
5. A group may resolve to several flat graphical parts. No nesting without
   demonstrated necessity.
6. Automatically resolved constructions are derived and not persisted.
7. Existing approved engraving, including valid authored variants, is
   unchanged by default.
8. Figure recognition is no longer a prerequisite for domain validity.
9. Diamonds may be derived by default, with authored overrides later.
10. There is no arbitrary musical five-note maximum.
11. Unsupported construction patterns take deterministic, conservative
    fallbacks.
12. The conventions stay those of traditional square notation as informed
    primarily by Vatican and Solesmes sources. Edition-dependent
    alternatives are documented; no second engraving engine is introduced.

## Decision

Proposed, for owner review:

1. **Domain.** A note group is a non-empty ordered sequence of notes with a
   stable ID. It has no musical maximum length. A documented technical
   limit on notes per group may exist as a resource bound.
2. **Three separate questions.** Semantic validity, figure classification
   and engraving resolution are separate functions.
   - _Validity_ checks structure and authored appearance. It no longer
     requires a figure.
   - _Classification_ stays the current closed vocabulary and may answer
     “not a named figure”. No kinds are added.
   - _Resolution_ is total over valid groups.
3. **Named figures remain.** The 14 figures stay as derived views: for
   authoring shortcuts, accessible names, the figure-specific rule tables
   and the approved constructions. They are not extended into a larger
   taxonomy.
4. **Boundaries are authored.** Note entry appends to the active group
   until the user starts a new one. Insert, delete, split and merge no
   longer reject a result for having no named figure. Their identity,
   anchor and accidental rules (ADR 0029, CN-2) are unchanged.
5. **Resolution order.** A group that is a valid current figure, authored
   variants included, resolves exactly as ADR 0030 resolves it today. Any
   other group resolves by the adopted rules of the
   [default engraving grammar](../research/cn-5a/design.md#2-default-engraving-grammar),
   and where no adopted rule applies, by the conservative fallback. The
   result is one flat `EngravingConstruction`.
6. **Rule standing is explicit.** Every grammar rule is classed as an
   existing approved construction, a source-supported generalization, an
   edition-dependent convention, a weakly supported hypothesis or a
   fallback. Only the first two classes, and edition-dependent conventions
   where the Vatican and Solesmes practice is established, are defaults.
   Hypotheses are not defaults until reviewed. Adopting a rule is a
   statement about the construction, not about its exact geometry, which
   is approved separately.
7. **Junctions.** The seven existing junctions are kept unchanged and keep
   serving the current figures. Constructions of other groups use a small
   closed set of general junctions defined on the geometry of the
   preceding part, not on the whole figure. A general junction may replace
   an existing one only after proven exact equivalence.
8. **Authored appearance.** Authored information is never silently
   discarded. In the first version an unnamed group may carry horizontal
   and vertical episemata on any note and a mora on its final note. Forms,
   liquescence and other mora positions stay limited to the figures that
   allow them today; an edit that would leave such a mark where it is not
   yet supported is rejected with a reason and changes nothing.
9. **Accidentals.** ADR 0021 is unchanged: a sign is placed before the
   group that owns it. With a group as one element, that is the placement
   the sources show between two elements of a syllable.
10. **Layout.** A group remains the atom of wrapping in the first version.
    A group wider than a system follows the existing isolated-oversize
    behaviour. Breaking a group at a part boundary is designed as a later
    derived, non-persisted layout step, not adopted now.
11. **Persistence.** A group that is not a current figure cannot be
    written in native v10, so a new native version is required before such
    groups can be saved. Every v1 to v10 document keeps loading unchanged.
    Constructions, profiles and breaks are never stored.

## Consequences

### Positive

- Notes can be entered continuously and corrected without choosing a
  figure, and elements longer than five notes can be written.
- Existing documents keep their appearance: their groups are current
  figures and take the unchanged path.
- The engraving defaults are a reviewed table with stated evidence, and a
  weak rule cannot become a default by accident.
- The proof obligation for existing geometry is small, because the
  approved junction code is not touched.

### Negative

- Two junction families coexist until an equivalence proof allows merging.
- Uncut input is drawn as one long element. It will not resemble the print
  until the user authors the cuts, and it can exceed a system.
- The first version refuses some edits on decorated figures in order not
  to discard or misplace their marks.
- Promoting a hypothesis to a default later changes how groups drawn by
  the fallback look. Changing an adopted default would need the
  version-aware mechanism ADR 0029 anticipates, which does not exist.
- Documents containing unnamed groups will not load in older builds.

## Deferred

Not decided by this record: authored forms and explicit square or diamond
choices in unnamed groups, a standalone quilisma head, alternative
constructions chosen per group, liquescence on longer groups, accidentals
inside a group, authored cut sizes, breaking a group across systems, the
exact native v11 shape, and GABC interchange. The
[design proposal](../research/cn-5a/design.md#9-uncertainties-and-owner-decisions)
lists the owner decisions still needed.
