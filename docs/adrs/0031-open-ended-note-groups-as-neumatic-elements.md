# 31. Open-ended note groups as neumatic elements

Date: 2026-12-19

## Status

Accepted design (CN-5A.3). The owner accepted it on 2026-12-19, after
independent review of the second revision (PR #194 at `22e95e1`).
Implemented by CN-5B
([plan](../plans/cn-5b-open-ended-note-groups.md)) behind a temporary
activation switch from CN-5B-4 to CN-5B-7, and active in production since
CN-5B-8 (gate G-E), which removed the switch and made native v11 the only
version written. The CN-5B-9 closeout was accepted at gate G-F (owner, 2026-12-25, independent review of PR #212 at `64524a0`)
([closeout record](../verification/cn-5b-closeout/README.md)), with
the deferred CN-6 capabilities and open questions listed there.

It:

- completes the open-ended provisions that
  [ADR 0029](0029-derive-neume-figures-from-open-note-groups.md) deferred
  and extends
  [ADR 0030](0030-resolve-neume-engraving-as-explicit-constructions.md)’s
  resolver beyond the current figures. Both stay Accepted;
- amends one clause of
  [ADR 0022](0022-explicit-repeated-note-neumes.md) (decision 5 below).
  The rest of ADR 0022 stands.

Rules G11a, G12 and G13 remain provisional and withheld; the acceptance
approves no additional musical rule.

The details, the evidence for each choice and the open points are in the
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

Accepted. Items the owner decided at the review of the first revision
are marked “decided”.

1. **Domain** (decided). A note group is a non-empty ordered sequence of
   notes with a stable ID. It has no musical maximum length. A technical
   limit on notes per group exists as a resource bound, provisionally 255,
   to be verified for practicality before it is final. It is never
   presented as a rule of notation.
2. **Three separate questions** (decided). Semantic validity, figure
   classification and engraving resolution are separate functions.
   - _Validity_ checks structure and authored appearance. It no longer
     requires a figure.
   - _Classification_ stays the current closed vocabulary and may answer
     “not a named figure”. No kinds are added.
   - _Resolution_ is total over valid groups.
3. **Named figures remain.** The 14 figures stay as derived views: for
   authoring shortcuts, accessible names, the figure-specific rule tables
   and the approved constructions. They are not extended into a larger
   taxonomy.
4. **Boundaries are authored** (decided). Note entry appends to the
   active group until the user starts a new one. Insert, delete, split
   and merge no longer reject a result for having no named figure. Their
   identity, anchor and accidental rules (ADR 0029, CN-2) are unchanged.
5. **Deletion may leave a repeated-note group** (decided; amends
   ADR 0022). ADR 0022 says “Existing Torculus/Porrectus equal-outer-note
   deletion stays”, meaning that deleting the middle note is rejected
   because a directional figure must not become a repeated-note one. That
   rejection is removed. The deletion succeeds when the surviving notes
   are a valid group and every other invariant holds; the group and the
   survivors keep their IDs, order and marks. It is still rejected when a
   surviving note carries a mark the result does not allow. Every
   deletion that succeeds today has the same outcome.
6. **Resolution is a deterministic procedure** (decided in substance). A
   group that is a valid current figure, authored variants included,
   resolves exactly as ADR 0030 resolves it today. Any other group
   resolves by the
   [procedure of the design proposal](../research/cn-5a/design.md#2-default-engraving-grammar):
   a left-to-right reading in which exactly one rule applies at each
   position. The result is one flat `EngravingConstruction` that covers
   every note once. The procedure never starts a part below the part
   before it, except a diamond tail.
7. **Evidence and disposition are separate.** Every rule has an evidence
   class (existing approved construction, source-supported
   generalization, edition-dependent convention, weakly supported, no
   source) and, separately, a release disposition (adopt, continuation,
   provisional, plain fallback). Decided dispositions:
   - The odd ascent that falls two or more notes takes the Vatican and
     Solesmes convention. The Dominican form is documented and not drawn.
   - The five-note ascent inside a longer group continues our approved
     five-note construction. It is a documented continuation, not a
     historically confirmed generalization.
   - Rules G11a, G12 and G13 are provisional and withheld until reviewed.
     A provisional rule’s agreement with the examples it was written from
     is not validation.
   - Where no adopted rule applies, a conservative plain fallback of
     Podatus, Clivis and Punctum draws the notes.
   - Three ascending notes stay the fitted Scandicus as a whole group and
     are a Punctum and a Podatus inside a longer one. This is an accepted
     compatibility seam; existing figures are not redrawn.
     Adopting a rule is a statement about the construction, not about its
     exact geometry, which is approved separately.
8. **No fallback warning in the score** (decided). The engraved score
   does not mark fallback constructions. Internal diagnostics and
   development tooling may identify them. A user-facing diagnostic is
   deferred.
9. **Junctions** (decided). The seven existing junctions are kept
   unchanged and keep serving the current figures. Constructions of other
   groups use a small closed set of general junctions defined on the
   geometry of the preceding part, selected by a total function. The two
   families coexist temporarily. They share geometry primitives; no
   arithmetic is duplicated and no permanent parallel implementation is
   introduced. A general junction replaces an existing one only with an
   equivalence proof, and consolidation is not forced where the rules
   really differ. A combination no junction is defined for takes an
   explicit plain placement and never throws for a valid group.
10. **Authored appearance** (decided). Authored information is never
    silently discarded and never drawn as an approximation. In the first
    release an unnamed group may carry horizontal and vertical episemata
    on any note and a mora on its final note. Forms and liquescence stay
    limited to the figures that allow them today, and every existing
    valid decorated figure is preserved. An edit that would leave a mark
    on a surviving note where it is not supported is rejected with a
    reason and changes nothing. Deleting a note deliberately deletes what
    belongs to it. Wider authored-form support is a priority for CN-6.
11. **Accidentals.** ADR 0021 is unchanged: a sign is placed before the
    group that owns it. With a group as one element, that is the placement
    the sources show between two elements of a syllable.
12. **Layout** (decided, conditionally). A group remains the atom of
    wrapping in the first release, on the condition that oversized groups
    are demonstrated usable. A group wider than a system follows the
    existing isolated-oversize behaviour. Breaking a group at a part
    boundary is designed as a later derived, non-persisted layout step,
    not adopted now.
13. **Persistence** (decided). A new native version, v11, is required
    before unnamed groups can be saved. The writer always writes v11;
    there is no content-dependent choice of version. The v1 to v10
    readers stay strict and unchanged, including their rejection of
    records that are invalid today. Constructions, profiles, rule names
    and breaks are never stored.

## Consequences

### Positive

- Notes can be entered continuously and corrected without choosing a
  figure, and elements longer than five notes can be written.
- Existing documents keep their appearance: their groups are current
  figures and take the unchanged path.
- The engraving defaults are a reviewed table and a deterministic
  procedure, and a weak rule cannot become a default by accident.
- The proof obligation for existing geometry is small, because the
  approved junction code is not changed in behaviour.
- A usable release does not wait for the musical review of the
  provisional rules.

### Negative

- Two junction families coexist until an equivalence proof allows merging.
- Uncut input is drawn as one long element. It will not resemble the print
  until the user authors the cuts, and it can exceed a system: about 45
  notes fill one, and a group at the provisional limit is over five wide.
- With the provisional rules withheld, the first release reproduces fewer
  printed constructions than the research grammar did.
- The first release refuses some edits on decorated figures in order not
  to discard or misplace their marks.
- Promoting a provisional rule later changes how affected groups look.
  Changing an adopted default would need the version-aware mechanism
  ADR 0029 anticipates, which does not exist.
- Every document saved by the new build stops loading in older builds,
  including documents with no unnamed group.

## Deferred

Not decided by this record: the review of rules G11a, G12 and G13 and of
the general junction drawings
([review appendix](../research/cn-5a/musical-review.md)); the final value
of the technical limit; a user-facing fallback indication; authored forms
and explicit square or diamond choices in unnamed groups; a standalone
quilisma head; alternative constructions chosen per group; liquescence on
longer groups; accidentals inside a group; authored cut sizes; breaking a
group across systems; the exact native v11 shape; and GABC interchange.
The
[design proposal](../research/cn-5a/design.md#9-uncertainties-and-owner-decisions)
lists the decisions made and those still open.
