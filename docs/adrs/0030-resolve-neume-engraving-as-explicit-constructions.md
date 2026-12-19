# 30. Resolve neume engraving as explicit constructions

Date: 2026-12-19

## Status

Accepted on 2026-12-19 (owner, in the final review of PR #186 at
`d78b4d1`, which merged CN-4a as `886831e`). The acceptance covers the
architectural decision below and authorizes CN-4b to route production
geometry through resolution. CN-4c, CN-4d and CN-4e still need their own
authorization.

Amended on 2026-12-19 (owner, in the review of PR #191, the CN-4
closeout). Decision 7 now distinguishes the preserved public geometry
façade from internal exported helpers, and records the export and
signature deviations the owner accepted during CN-4. CN-4b to CN-4e
implemented this decision; see the
[CN-4e record](../verification/compositional-neume-architecture/README.md#cn-4e-closeout).

ADRs [0007](0007-share-derived-neume-engraving-geometry.md) and
[0029](0029-derive-neume-figures-from-open-note-groups.md) are unchanged.
This record realizes ADR 0029's layer 3, "Engraving resolution", within
ADR 0007's shared geometry contract.

## Context

ADR 0029 separates stored semantics, classification, engraving resolution
and geometry. CN-3 implemented the first two. Engraving resolution, the
choice of which approved elements are drawn over which notes and how they
join, is still implicit. It lives in the `switch (kind)` of
`buildNeumeGeometry`, the interval test inside the Scandicus recipe, the
authored-form override, composite recipes that call each other, and
pointer-ownership code repeated in each composite
([CN-4 plan, section 2](../plans/cn-4-compositional-engraving-resolution.md#2-architectural-audit)).

The current constructions fall into three groups:

- **elements**: approved builders reused unchanged (Punctum, Podatus,
  Clivis, Porrectus, Climacus, the descending diamond tail);
- **composites** of elements: repeated heads, the Scandicus at (1,1), the
  extended Scandicus, Pes subpunctis, Scandicus flexus, Torculus resupinus
  and Climacus resupinus;
- **specialized** constructions that trace fitted or authored contours: the
  other Scandicus constructions, Torculus, Porrectus flexus, the quilismatic
  and liquescent figures, and the authored virga and inclinatum.

Each composite places its parts and partitions pointer ownership with its
own rule. The rules differ in detail (assigned versus clamped edges,
one-sided versus two-sided ownership, dependencies on the preceding part's
pitches and built geometry). They are not interchangeable.

## Decision

1. **A construction is explicit data.** A pure resolver
   (`layout/engraving/resolve-engraving.ts`) maps the figure key, pitches
   and authored appearance to an `EngravingConstruction`: an ordered,
   non-empty list of parts, each over a contiguous span of notes. A part is
   an approved **element** or a **specialized** construction. Every part
   after the first has a **junction**. The construction carries no
   coordinates; geometry decides where.
2. **Hybrid, flat and closed.** Elements, specialized constructions and
   junctions are closed unions handled by exhaustive switches. Nothing
   nests. Fitted and authored constructions stay whole: compositional
   resolution does not mean generic geometry (ADR 0029), and no
   generalized glyph framework is introduced (ADR 0007).
3. **One junction per existing rule.** Each junction is one existing
   placement and pointer-ownership rule, moved unchanged. Junctions are not
   merged, even where their arithmetic agrees on current inputs. A junction
   runs on built geometry and may rule the parts before it; for repeated
   heads the 18-unit band applies to every head, the first included.
4. **Profiles are derived identifiers.** Each construction has a profile
   name for regression evidence and diagnostics. It is not a semantic
   taxonomy, and it is never persisted or rendered.
5. **The resolver describes the final construction.** How geometry executes
   a construction may be transitional (CN-4b delegates composites to their
   current recipes); the construction itself does not change between
   milestones.
6. **Invariants are tested.** Resolution is total over valid figures,
   covering, transposition-invariant, interval-dependent only for the
   documented Scandicus choice, pure, and keeps the dispatcher's precedence
   (liquescence, authored form, contour). Execution equivalence is
   established by the geometry baseline and the supplemental geometry pins,
   not by construction tests.
7. **Compatibility.** The public geometry façade,
   `layout/neume-geometry.ts`, keeps its signatures and module path. This
   covers:
   - `buildNeumeGeometry`, `buildNeumeBodyGeometry` and
     `NeumeGeometryOptions`;
   - its re-exports: `engravingStaffStep`, `interNeumeInkGap`,
     `getInkBounds`, `firstHeadHalfWidth`, `geometryKindFor`,
     `semanticGeometryKind` and the geometry types.

   The other exports of the layout modules (element builders, recipes,
   sign placement) are internal helpers. They may evolve as
   responsibilities move between resolution, execution and sign placement,
   with no compatibility wrappers and no obsolete functions kept. During
   CN-4 the owner accepted these changes to them:
   - **CN-4b:** `buildAuthoredGeometry` (`neumes/authored-forms.ts`) was
     removed. Construction selection and authored-form guards belong to
     resolution, and drawing belongs to `buildVirga`, `buildInclinatum`
     and `buildQuilismaticFigure`.
   - **CN-4c:**
     - The composite recipes `buildRepeatedNotes`,
       `buildExtendedScandicus`, `buildPesSubpunctis` and
       `buildCompoundDirectional` were removed, with
       `neumes/repeated-notes.ts`, `neumes/scandicus-extended.ts` and
       `neumes/pes-subpunctis.ts`.
     - `extendedScandicusElements` moved to
       `layout/engraving/extended-scandicus-partition.ts`.
     - `buildScandicusOrTorculus` rejects (1,1) Scandicus input, which
       resolution draws as Punctum + Pes.
   - **CN-4d:** `addNoteModifiers` (`note-modifiers.ts`) gained a fifth
     parameter, `construction`. Its only caller is the façade.

   Validation stays with `isValidNeume` and `validateGroup`: the resolver
   assumes a valid figure. It keeps the dispatcher's own guards but does
   not validate malformed requests comprehensively, which is appropriate
   for this layer.

## Consequences

### Positive

- One place decides constructions. CN-5A can design constructions for
  contours with no named figure as resolution rules over approved elements,
  without touching element geometry.
- Pointer ownership between parts is named and isolated per junction.
- Profiles give ADR 0029's engraving-stability mechanisms (documented
  defaults, alternatives, version-aware defaults) a handle without adding
  stored data.

### Negative

- Every new composite must define its junctions explicitly. Each junction
  is used by one construction today, so the layer adds explicitness rather
  than reuse until CN-5A decides which rules generalize.
- Until CN-4b, the dispatcher and the resolver both encode the construction
  choice, and nothing yet checks that they agree. CN-4b establishes it,
  when geometry is built from the resolved construction and the geometry
  baseline and supplemental pins stay unchanged.
- Sign placement still re-derives some construction facts per kind until
  CN-4d, which proceeds only if exact equivalence holds. CN-4d established
  that equivalence: vertical-episema obstacles now come from the parts and
  junctions. Mora rows, the Clivis first-note rule and the left-of-ink
  fallback remain notation rules keyed by kind.
