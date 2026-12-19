# Plan: CN-4 compositional engraving resolution

Branch: `docs/cn-4-compositional-engraving-plan` (this plan and status
corrections only)
Target: `master`, baseline `cc3fa01f392ca26feae33dd3c1778966ffa19e4a` (the
TX-1 closeout, PR #184)
Status: **approved** at `4264450` (PR #185, merged as `7599739`), including
decisions O1–O7 and refinements R1–R7 (section 9). **CN-4a is merged**
(PR #186, `886831e`), and the owner accepted ADR 0030 on 2026-12-19.
**CN-4b** (PR #187, `22c48c8`), **CN-4c** (PR #189, `3819925`) and
**CN-4d** (PR #190, `e49c7d0`) are merged. **CN-4e, the closeout, is in
review** on `docs/cn-4e-closeout`. Evidence for each is in the
[verification record](../verification/compositional-neume-architecture/README.md#cn-4a-resolver-supplemental-pins-and-adr-0030).
CN-5A needs its own plan and authorization.

Decision records: [ADR 0029](../adrs/0029-derive-neume-figures-from-open-note-groups.md)
(layer 3, "Engraving resolution") and
[ADR 0030](../adrs/0030-resolve-neume-engraving-as-explicit-constructions.md),
proposed in CN-4a, accepted on 2026-12-19 and amended at the closeout.
Parent plan: [compositional neume architecture](compositional-neume-architecture.md),
milestone CN-4. Contracts: [ADR 0007](../adrs/0007-share-derived-neume-engraving-geometry.md),
the [layout and rendering guide](../layout-and-rendering.md#neume-geometry)
and the [drawing metrics](../engraving-metrics.md).

## Goal and scope

ADR 0029 separates four layers: stored semantics, classification, engraving
resolution and geometry. CN-3 delivered the first two. Engraving resolution
(which approved elements are drawn over which notes, joined how) is still
implicit: it is spread across the `buildNeumeGeometry` dispatcher, the
recipe modules and the rhythmic-sign placement code. CN-4 makes it an
explicit, pure, typed layer that geometry consumes. The goal is that CN-5A
can design open-ended groups as new resolution rules over approved elements,
without first having to untangle the geometry.

CN-4 is an **equivalence milestone**. For every document that exists today
it changes no output and no contract:

- all approved geometry: every case of the geometry baseline keeps the same
  hash of its serialized geometry (section 7.1), and every supplemental pin
  captured in CN-4a stays the same (section 7.2);
- the notation vocabulary: 14 kinds, the 19 contours, the two quilismatic
  figures, virga, inclinatum and the three liquescent figures, with the
  current one-to-five bound;
- native v10 bytes and every historical reader;
- semantic commands, accidentals, authored marks, system layout,
  interaction, accessibility, playback and TX-1 behaviour.

Out of scope: new contours, new engraving constructions or alternatives,
automatic segmentation, groups longer than five notes, wrapping inside a
group, a persistence version, authored overrides, any change to
`isValidNeume` (issue #163), and any change to existing tests' timeouts or
to the test named in issue #183. Existing verification pins are not
regenerated.

## 1. Baseline

All source facts below were read at `cc3fa01`. Line references are
indicative; the implementing PRs re-read the source.

## 2. Architectural audit

### 2.1 The current path from a stored group to ink

1. A stored `NoteGroup` (CN-3d) has an ID, a one-to-five note tuple and an
   optional `liquescence`. It has no kind.
2. `neumeFigure(group)` (`domain/neume.ts`) calls `classifyContour` and
   returns the classified figure, a `Neume` of one of the 14 kinds, or
   `null`.
3. `geometryKindFor(neume)` (`layout/neumes/shared.ts`) overlays liquescence:
   a liquescent Podatus or Clivis becomes `epiphonus`, `augmentative-pes` or
   `cephalicus`. The result is a `GeometryKind`.
4. `buildNeumeGeometry(kind, positions, leftX, bottomStaffY, modifiers,
accidentals, options)` (`layout/neume-geometry.ts`):
   - shifts right for prefix accidentals;
   - builds the **body**, by precedence: a liquescent figure goes to
     `buildLiquescent`; otherwise `buildAuthoredGeometry` handles any
     authored form (virga, inclinatum, quilisma) and returns `null` without
     one; otherwise `buildUnmodifiedGeometry` runs a `switch (kind)`, with a
     length test that sends four- and five-note Scandicus to the staircase;
   - adds derived ledger runs, and if a ledger overhangs the left edge,
     **builds the body a second time** further right;
   - adds rhythmic signs with `addNoteModifiers(…, kind)`;
   - adds accidentals;
   - if any ink still lies left of `leftX`, runs the whole build again,
     translated.
5. Layout, previews and icons consume the returned `NeumeGeometry`.

Resolution (step 4, the body choice) and geometry (the recipes) are fused.
That is the coupling ADR 0029 names.

### 2.2 Coupling points

| #   | Coupling                                                        | Where                                                                                                                                                                                                                                                      |
| --- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Construction chosen by a `switch` over the kind                 | `buildUnmodifiedGeometry`; the Scandicus length test                                                                                                                                                                                                       |
| C2  | Construction chosen by interval inside a recipe                 | `buildScandicusOrTorculus`: at intervals (1,1) a Scandicus is Punctum + Pes; otherwise a fitted construction                                                                                                                                               |
| C3  | Authored forms replace the whole construction                   | `buildAuthoredGeometry` validates forms again, throws on unsupported ones, and draws virga, inclinatum and the quilismatic Podatus and Scandicus                                                                                                           |
| C4  | Liquescence folded into a geometry discriminator                | `GeometryKind`, `geometryKindFor`, `semanticGeometryKind`                                                                                                                                                                                                  |
| C5  | Composite recipes call element recipes directly                 | `compound-directional.ts`, `scandicus-extended.ts`, `pes-subpunctis.ts`, `repeated-notes.ts`, the (1,1) Scandicus                                                                                                                                          |
| C6  | Element-boundary pointer ownership is re-implemented per recipe | section 2.5                                                                                                                                                                                                                                                |
| C7  | Element parameters derived from a preceding element             | `buildPorrectus(…, leftStemBottom)` for Torculus resupinus; the diamond tail's frame and first gap (section 2.5)                                                                                                                                           |
| C8  | Sign placement repeats construction knowledge                   | `note-modifiers.ts`: `verticalObstacles` re-derives joins and shafts per kind, imports `extendedScandicusElements` and `clivisStemLength`; mora rows and columns, the Clivis first-note rule and the left-of-ink fallback are keyed by kind and note count |
| C9  | Consumers pass a kind into geometry                             | `layout-chant.ts`, `horizontal-system-composition.ts`, `system-layout-assembly.ts`, `graphical-placement.ts` (entry ghosts), `interaction/incremental-note-entry.ts` (TX-1 preview), `NeumeFamilyMenu.tsx` (icons), the geometry baseline dump             |
| C10 | Per-kind constant lookups                                       | `firstHeadHalfWidth(kind)` is 6 for every kind                                                                                                                                                                                                             |

C1 to C7 are what CN-4 separates. C8 is the riskiest; CN-4d treats it as a
conditional milestone. C9 and C10 stay as a compatibility surface in CN-4
(section 5.5).

### 2.3 Inventory of current constructions

Every approved construction, by figure, with how it is built today.
"Element" means an existing approved builder that is reused unchanged.

| Figure                                  | Notes | Construction today                                                                                                                              | Classification for CN-4                           |
| --------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Punctum                                 | 1     | `buildPunctum`                                                                                                                                  | element                                           |
| Virga (authored)                        | 1     | own path, identical to the Climacus virga path; own hit bounds                                                                                  | specialized (authored form)                       |
| Inclinatum (authored)                   | 1     | own diamond, left edge at the origin                                                                                                            | specialized (authored form)                       |
| Podatus, Clivis                         | 2     | `buildPodatusOrClivis`; interval-dependent contact, stem and ownership split                                                                    | element                                           |
| Epiphonus, Cephalicus, Augmentative pes | 2     | `buildLiquescent`                                                                                                                               | specialized (ADR 0027)                            |
| Quilismatic Podatus                     | 2     | traced silhouette in `authored-forms.ts`                                                                                                        | specialized (ADR 0019)                            |
| Bistropha, Tristropha                   | 2, 3  | Punctum heads at 18-unit spacing, own hit bands and centred lyric anchor                                                                        | composite of Punctum elements (ADR 0022)          |
| Scandicus at (1,1)                      | 3     | Punctum + Podatus at the next column, unjoined                                                                                                  | composite                                         |
| Scandicus otherwise                     | 3     | fitted: one joined silhouette, or, with an adjacent first interval, a separate Punctum and a fitted upper pair that is not the approved Podatus | specialized                                       |
| Quilismatic Scandicus                   | 3     | traced silhouette                                                                                                                               | specialized (ADR 0019)                            |
| Torculus                                | 3     | one fitted joined silhouette                                                                                                                    | specialized                                       |
| Porrectus                               | 3     | ribbon and fitted terminal; optional `leftStemBottom` parameter                                                                                 | element                                           |
| Climacus                                | 3–5   | virga + detached diamond tail; Punctum selection head; polygon hit target                                                                       | element (ADR 0024)                                |
| Extended Scandicus                      | 4, 5  | Pes + Pes; Pes + Punctum + Pes in 12-unit columns (`extendedScandicusElements`)                                                                 | composite (ADR 0024)                              |
| Pes subpunctis                          | 4, 5  | Podatus + detached descending diamond tail                                                                                                      | composite (ADR 0023)                              |
| Scandicus flexus                        | 4     | Podatus + Clivis in the next column                                                                                                             | composite (ADR 0025)                              |
| Torculus resupinus                      | 4     | Punctum + Porrectus whose left stem reaches the Punctum underside                                                                               | composite with a derived join (ADR 0025)          |
| Climacus resupinus                      | 4     | Climacus + detached Punctum after an optical gap                                                                                                | composite (ADR 0025)                              |
| Porrectus flexus                        | 4     | Porrectus + a derived Clivis-like terminal and join                                                                                             | specialized: its join is figure-specific geometry |

The fitted constructions (the Scandicus outside (1,1), Torculus, the
quilismatic and liquescent figures) trace fitted contours across notes.
They are not compositions of smaller approved elements, and CN-4 keeps them
whole. That follows ADR 0029 ("compositional semantics does not mean
generic geometry") and ADR 0007's exclusion of a generalized glyph
framework.

### 2.4 Constraints found in the source

- Several geometry tests import element builders from their module paths
  (`neumes/punctum`, `neumes/podatus-clivis`, `neumes/porrectus`,
  `neumes/climacus`, `neumes/scandicus-extended`, `neumes/liquescent`,
  `neumes/shared`), and some assert that a composite equals its elements.
  Those modules and exported names stay where they are, so no existing test
  is edited. No test or script imports a composite builder
  (`buildCompoundDirectional`, `buildExtendedScandicus`,
  `buildPesSubpunctis`, `buildRepeatedNotes`), and no test asserts the
  authored-form or recipe error messages.
- The geometry baseline dump reaches geometry by name, as
  `buildNeumeGeometry(geometryKindFor(candidate) ?? kind, positions, …,
notes)`. If that signature and those exports are kept, the dump runs
  unchanged against both the base and the candidate, and both sides get the
  same case inventory by construction.
- The body is built two or three times for one geometry (ledger overhang and
  left translation). Resolution must be deterministic and cheap, and should
  run once per call.
- Serialized geometry depends on the order of `ink` and `notes`, on hit
  bounds that recipes mutate after building sub-elements, and on **property
  insertion order**. The baseline hashes `JSON.stringify` output, so an
  object rebuilt with the same values but its keys in a different order
  counts as changed. A move must keep the order of operations and of
  object construction, not only the final values.

### 2.5 Junction and pointer-ownership audit

Each composite places its later parts and partitions pointer ownership with
its own code. Similar horizontal placement does not mean the same
ownership rule. Each rule below is preserved exactly, as its own junction.

**Adjacent-step Scandicus (1,1)** (`scandicus-torculus.ts`). The Punctum is
at `x`; the approved Podatus is at `x + h`, where `h = 12` because the first
interval is a step. Ownership is assigned, not clamped:

1. the first target's right edge is **set** to `x + h`
   (`width = x + h − target.x`);
2. each Podatus target's left edge is **set** to `x + h`, keeping its right
   edge;
3. the Scandicus-level vertical split at `y + (u + v)/2` is then applied
   again to the middle target (top raised to at least the split) and the
   upper target (bottom lowered to at most the split).

Steps 1 and 2 run under `a === 1`, so the adjacent-first fitted Scandicus
shares them verbatim. They belong to the Scandicus recipe, not to a generic
Punctum + Pes join. Step 3 is numerically the Podatus's own split, because
both reduce to `bottomStaffY − 6 × (second + third)`. It is still applied
again, in order.

**Extended Scandicus** (`scandicus-extended.ts`). Part `i` is at
`leftX + 12 i`. Each part's targets are **clamped** to its column band
(`max(target.x, left)`, `min(right edge, right)`), with the first band open
on the left and the last open on the right, so a middle Punctum is clamped
on both sides. Nothing splits vertically across parts, and each Podatus
keeps its internal split. New note objects are built as
`{ ...geometry, hitBounds: { ...target, x, width } }`.

**Scandicus flexus** (`compound-directional.ts`). The Clivis is at
`leftX + 12`. The Podatus targets are clamped on the right and the Clivis
targets on the left at `clivisX`, through `clipTarget`. The Clivis keeps its
internal adjacent split at `clivisX + 12`. For two parts the arithmetic
matches the staircase, but it is separate code with its own constants, so it
stays a separate junction (decision O4).

**Pes subpunctis diamond tail** (`pes-subpunctis.ts`, `diamonds.ts`). The
tail is not self-contained. It depends on the preceding part in four ways:

- **Frame.** Diamond centres are local to the whole neume: vertical offsets
  are measured from the neume's first pitch, and `x` is the neume's
  `leftX`.
- **First gap.** `descendingDiamondCenters(first, apex, tail)` takes the
  preceding part's last pitch (the apex) as the start of the first
  interval, and assumes the preceding square column is centred at local
  `x = 6`, that is, a one-column Podatus at `leftX`.
- **Cut.** `cut = (12 + firstCentreX − 7) / 2` is measured from the
  preceding column's right edge (12).
- **Backward ownership.** The preceding Podatus's targets are clamped on the
  right at `x + cut`, and the tail's polygons are clipped on the left at
  `cut`.

So this junction reads the preceding part's pitches and edits the preceding
part's targets. The Climacus element uses the same tail functions with the
virga as the preceding column (`previous = first`), but that is internal to
the element, not a junction.

**Torculus resupinus Porrectus join** (`compound-directional.ts`). The
Porrectus is at `strokeX = leftX + 12`, with
`leftStemBottom = (second − first) × 12 + 6`, derived from the preceding
Punctum's pitch so that the stem reaches the Punctum's underside. The
Punctum's target is clamped on the right at `strokeX`. Only the Porrectus's
first target is clamped on the left. Its ribbon and terminal targets are
untouched.

**Climacus resupinus gap** (`compound-directional.ts`). The Punctum is placed
from the built preceding Climacus, at `notes[2].anchorX + 7 + 6` (diamond
half-width plus the optical gap), and its target is clamped on the left at
`notes[2].anchorX + 11` (the padded diamond polygon). The Climacus targets
are untouched.

**Repeated heads** (`repeated-notes.ts`). Heads are at `leftX + 18 i`. Each
target is **set** to `x = head.x − 3`, `width = 18`. The lyric anchor is the
centre of all heads, `leftX + (12 + 18 (n − 1)) / 2`, not the first head.

**Findings.**

- Every junction is two-sided. A later part's placement or parameters come
  from the built preceding part, and some junctions edit the preceding
  part's targets. Junctions therefore run on built geometry, not on
  coordinates computed in advance.
- Each junction is used by exactly one construction today. Naming them adds
  explicitness, not reuse. Which junctions generalize is a CN-5A question.
- Two kinds of ownership arithmetic exist: assignment (the (1,1) Scandicus,
  repeated heads) and clamping (the staircase, `clipTarget`, the tail). They
  agree on the current inputs but differ in general, so they are never
  merged in CN-4.

### 2.6 Additional findings

- **Lyric anchors are per construction.** Most composites take the first
  part's anchor, but a Clivis element's own anchor is the midpoint of its
  two heads, and repeated heads are centred. A construction states its
  anchor rule explicitly.
- **Authored-form guards.** `buildAuthoredGeometry` re-validates forms and
  throws on combinations `isValidNeume` already rejects. Those throws are
  defensive, outside the valid domain, and asserted by no test. Resolution
  keeps them as throws, with the same conditions.
- **The diamond tail is a two-sided element.** It is listed as an element
  because `buildDiamondTail` is an approved builder, but it is valid only
  after a one-column square part (invariant I4).
- **Duplicated virga path.** The authored virga duplicates the Climacus virga
  path, with different hit targets. CN-4 records it and does not merge the
  two.

## 3. Alternative designs for a resolved construction

### A. A named profile only

Resolution returns a stable profile name; geometry switches on the name.

- For: smallest change; equivalence is almost mechanical.
- Against: it only renames the current switch. Composite recipes still call
  each other, pointer ownership stays hidden, and CN-5 gets nothing to
  compose with.

### B. A flat sequence of elements with typed junctions

Resolution returns an ordered list of parts. Each part is an approved
element over a contiguous span of notes, with a typed junction to the
previous part.

- For: makes the partition and the joins explicit, testable and
  coordinate-free. It is what CN-5A would extend.
- Against: the fitted silhouettes and the Porrectus flexus join do not
  decompose. Forcing them would require generic joining geometry that does
  not exist and is not approved.

### C. A recursive construction tree

Parts may contain sub-constructions.

- For: most general.
- Against: no current figure needs nesting. It moves toward the generalized
  glyph framework that ADR 0007 excludes, and makes exhaustive checking
  harder.

### D. Hybrid: a sequence of parts, where a part is an element or a specialized construction (approved)

Option B, with a closed set of **specialized** parts for the constructions
that are deliberately whole. Every resolved construction also has a profile
name: a derived identifier of the construction, used for regression
evidence and diagnostics. It is not a semantic taxonomy, and nothing outside
layout and tests reads it.

- Keeps every approved specialized construction intact.
- Makes the composites, which are the ones CN-5 can extend, explicit as
  elements and junctions.
- Stays flat, closed and small: element, specialized-part and junction kinds
  are discriminated unions handled by exhaustive switches.

## 4. Layer boundaries

| Layer                          | Input                                    | Output                   | Module                                                  |
| ------------------------------ | ---------------------------------------- | ------------------------ | ------------------------------------------------------- |
| 1. Stored semantics and intent | —                                        | `NoteGroup`              | `domain/chant-document.ts` (unchanged)                  |
| 2. Classification              | pitches                                  | `Neume` figure or `null` | `domain/classify-contour.ts`, `neumeFigure` (unchanged) |
| 3. Engraving resolution        | figure key, pitches, authored appearance | `EngravingConstruction`  | new `layout/engraving/` (no coordinates)                |
| 4. Geometry (execution)        | construction, pitches, origin            | `NeumeGeometry`          | `layout/neume-geometry.ts`, `layout/neumes/`            |

Rules:

- **Resolution decides which, geometry decides where.** Resolution chooses
  the parts, their note spans and their junctions. It may read pitches (the
  (1,1) Scandicus choice is a partition decision). It produces no
  coordinates, lengths or paths. Geometry builds each part at its pitches
  and runs each junction on the built geometry.
- **Resolution describes the final construction from CN-4a onward.** How
  geometry executes a construction can be transitional (CN-4b); what the
  construction is does not change between milestones.
- **Resolution lives in the layout layer, not the domain.** It is engraving
  policy (ADRs 0019, 0022–0025, 0027), not semantics. It imports domain
  types; the domain never imports it.
- **Validation stays where it is.** `isValidNeume` and `validateGroup` remain
  the validity authorities. Resolution assumes a valid figure and throws, as
  the recipes do today, on input outside its contract. It moves the
  authored-form guards of `buildAuthoredGeometry` but does not add or relax
  any rule.
- **Recipe modules do not depend on resolution or on execution.** As today,
  they do not depend on the dispatcher either.
- **Rhythmic signs and accidentals stay geometry-stage passes**, after the
  body, as today.

## 5. Types and APIs

Names are working names. The implementing PR may refine them within these
contracts.

### 5.1 Construction types

```ts
/** A contiguous span of note indexes in musical order. */
interface NoteSpan {
  readonly start: number;
  readonly count: number;
}

/** Approved reusable builders, unchanged in CN-4. */
type EngravingElement =
  'punctum' | 'podatus' | 'clivis' | 'porrectus' | 'climacus' | 'diamond-tail'; // valid only after a one-column square part (I4)

/** Constructions kept whole on purpose (section 2.3). */
type SpecializedConstruction =
  | 'scandicus-fitted'
  | 'torculus'
  | 'porrectus-flexus'
  | 'quilismatic-podatus'
  | 'quilismatic-scandicus'
  | 'authored-virga'
  | 'authored-inclinatum'
  | LiquescentFigure;

/** One per existing rule (section 2.5); never merged in CN-4. */
type Junction =
  | 'scandicus-adjacent-pes'
  | 'staircase-column'
  | 'flexus-column'
  | 'subpunctis-tail'
  | 'resupinus-stem'
  | 'resupinus-gap'
  | 'repeated-head';

type EngravingPart = {
  readonly notes: NoteSpan;
  readonly junction?: Junction; // absent on the first part only
} & (
  | { readonly type: 'element'; readonly element: EngravingElement }
  | {
      readonly type: 'specialized';
      readonly construction: SpecializedConstruction;
    }
);

interface EngravingConstruction {
  /** Derived identifier of this construction; never persisted or rendered. */
  readonly profile: EngravingProfile;
  readonly parts: readonly [EngravingPart, ...EngravingPart[]];
  readonly lyricAnchor: 'first-part' | 'centre-of-heads';
}
```

`EngravingProfile` is a closed string union with one member per row of
section 2.3, with the Scandicus and the extended Scandicus split by their
partition (for example `'scandicus/punctum+pes'`, `'scandicus/fitted'`,
`'extended-scandicus/pes+punctum+pes'`).

Examples:

- Scandicus flexus: a `podatus` part over notes 0–1, then a `clivis` part
  over notes 2–3 with `flexus-column`.
- Torculus resupinus: a `punctum` part, then a `porrectus` part with
  `resupinus-stem`.
- Pes subpunctis: a `podatus` part, then a `diamond-tail` part with
  `subpunctis-tail`.
- Climacus: one `climacus` element. Its virga, first selection head,
  polygon target and tail are one approved unit (decision O3).

### 5.2 Resolution

```ts
interface EngravingRequest {
  readonly figure: GeometryKind; // today's discriminator, liquescence included
  readonly positions: readonly StaffPosition[];
  readonly appearance: readonly NoteAppearance[];
}

function resolveEngraving(request: EngravingRequest): EngravingConstruction;

/** Convenience for layout: the request for a classified figure. */
function engravingRequestFor(figure: Neume): EngravingRequest;
```

`EngravingRequest` holds exactly what the dispatcher reads today (decision
O1).

### 5.3 Execution

```ts
function buildConstructionBody(
  construction: EngravingConstruction,
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
): NeumeGeometry;
```

It replaces the body step of `buildNeumeGeometry`.

- An element part calls its existing builder, unchanged.
- A specialized part calls its existing recipe, unchanged. This delegation
  is permanent: specialized constructions are drawn by their recipes.
- A junction runs on the geometry built so far. It reads the preceding parts
  and the neume's frame (`leftX`, `bottomStaffY`, first pitch), places and
  parameterizes the next part, and applies its ownership rule to the parts
  section 2.5 says it touches, including earlier ones. Its code is moved
  verbatim from the recipe that owns it today, with the same order of
  operations and object construction.

**Transitional execution (CN-4b only).** Before CN-4c, a composite profile
is executed by delegating to the composite recipe that draws it today,
through an exhaustive table from profile to recipe. The parts are resolved,
tested and pinned, but not yet executed. CN-4c removes this table one
family at a time. The construction itself never changes; only how it is
executed does.

### 5.4 Construction invariants and how tests establish them

| #   | Invariant                                                                                                                                                                    | Established by                                                                         |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| I1  | Total: every valid case resolves, without throwing                                                                                                                           | resolution inventory over the baseline's candidate enumeration (CN-4a)                 |
| I2  | Covering: spans are non-empty, contiguous, in order, and cover every note once                                                                                               | inventory property check                                                               |
| I3  | The first part has no junction; every later part has exactly one                                                                                                             | inventory property check                                                               |
| I4  | Each junction occurs only between its documented part pair (for example `subpunctis-tail` only between a `podatus` and a `diamond-tail`)                                     | a pinned junction table, checked over the inventory                                    |
| I5  | One profile per construction shape: a profile always has the same parts, spans and junctions for a given note count                                                          | a pinned profile table (profile → parts), checked over the inventory                   |
| I6  | Transposition invariance: shifting every pitch by the same amount does not change the construction                                                                           | inventory, at the baseline's five first positions                                      |
| I7  | Interval dependence only where documented: cases with the same figure, appearance and contour signature resolve identically, except the Scandicus (1,1) versus fitted choice | inventory, grouped by signature                                                        |
| I8  | Precedence: liquescence, then authored form, then contour, as today                                                                                                          | named cases                                                                            |
| I9  | Purity: frozen input is accepted and unchanged                                                                                                                               | named cases                                                                            |
| I10 | Execution reproduces current geometry                                                                                                                                        | not by construction tests: the geometry baseline and the supplemental pins (section 7) |

### 5.5 Compatibility surface kept through CN-4

- `buildNeumeGeometry(kind, positions, …)`, `buildNeumeBodyGeometry`,
  `geometryKindFor`, `semanticGeometryKind`, `firstHeadHalfWidth` and every
  current export keep their signatures and module paths. Internally
  `buildNeumeGeometry` resolves once and executes the construction.
- Every element and recipe module keeps its path and exports (section 2.4).
  Composite builders that no longer have callers after CN-4c are removed.
- Callers that pass a kind (C9) are not migrated in CN-4.
- Closeout note: ADR 0030 decision 7, as amended, keeps only the public
  façade's signatures and path. The internal helper changes the owner
  accepted during CN-4 are listed there.

## 6. Milestones

Each milestone is one independently reviewable PR. Each must pass the
verification in section 7 before the next begins.

### CN-4a: Resolver, supplemental pins and ADR 0030 (production unchanged)

- Add the types and `resolveEngraving` under `layout/engraving/`. They
  describe the **final** constructions of section 5.1, including the parts
  and junctions of every composite. No production path imports them.
- Add the resolution inventory and the invariant tests of section 5.4, with
  named cases for every row of section 2.3.
- Capture the **supplemental geometry pins** (section 7.2) against the
  unchanged production pipeline.
- Add **ADR 0030** ("Resolve neume engraving as explicit constructions") in
  Proposed status. It realizes ADR 0029's layer 3 and records the hybrid
  design, the junction rule and the invariants. ADRs 0007 and 0029 are not
  changed.
- Evidence that production is unchanged: `npm run build` output is
  byte-identical, by SHA-256, to the base, because the resolver is not
  imported.

**Gate:** CN-4b does not start until the owner explicitly accepts ADR 0030.

### CN-4b: Route the body through resolution (transitional execution)

- `buildNeumeGeometry` resolves once, then calls `buildConstructionBody`.
- Element and specialized constructions execute as in section 5.3.
  Composites execute transitionally, through their current composite
  recipes.
- The dispatcher's precedence (liquescent, then authored form, then kind and
  length) and the authored-form guards move into resolution.
  `buildAuthoredGeometry` keeps its drawing functions.

### CN-4c: Execute composites part by part

- For each family (repeated heads, the (1,1) Scandicus, extended Scandicus,
  Pes subpunctis, Scandicus flexus, Torculus resupinus, Climacus
  resupinus), replace transitional execution with part-wise execution,
  moving the junction code verbatim from the composite recipe. One commit
  per family, each with its own baseline and pin run.
- The (1,1) Scandicus ownership steps shared with the adjacent-first fitted
  Scandicus (section 2.5, steps 1 and 2) move into one named helper used by
  both paths, unchanged.
- Junctions are not consolidated in CN-4 (decision O4).
- Composite builders left without callers are removed; the element
  builders stay.
- Reassess the resolver's dependency on `extendedScandicusElements`
  (`layout/neumes/scandicus-extended.ts`), recorded at the owner's
  direction during CN-4a review. CN-4a reuses it so that the staircase
  partition has one source. The goal is that construction partitioning
  belongs to resolution, with geometry and sign placement (C8) reading the
  resolved parts rather than the resolver reading a geometry module.
  Done in CN-4c: the partition lives in
  `layout/engraving/extended-scandicus-partition.ts`, the resolver builds
  the staircase parts from it and geometry draws those parts. Sign placement
  still calls it by note count until CN-4d, with no dependency cycle. CN-4d
  removed that call: sign placement reads the resolved parts.

### CN-4d: Sign placement from construction facts (conditional)

`verticalObstacles` returns conservative collision partitions, not exact
physical ink. CN-4d is attempted only to move that knowledge (for example
the staircase pairs and the Scandicus flexus shafts) from per-kind branches
to the parts and junctions that own it, keeping every rectangle.

- Condition: for every case of the inventory, the obstacle list from the
  construction must equal the current list in values and order, and every
  sign placement must be unchanged (baseline and pins). The comparison is a
  test-only check run during the milestone.
- If equivalence would require any change in the obstacle policy (a
  different rectangle, an omitted or added obstacle, a different order),
  CN-4d stops and is deferred to CN-5A with the findings recorded.
- Mora rows, the Clivis first-note rule and the left-of-ink fallback are
  notation rules keyed by figure. They stay keyed by kind and are listed as
  CN-5A inputs.
- Outcome: equivalence held (433,140 obstacle lists, in 413,131 comparison
  records, identical in values and order), so CN-4d was not deferred. See
  the verification record.

### CN-4e: Closeout

- Record the evidence, and update the
  [layout and rendering guide](../layout-and-rendering.md#neume-geometry)
  for the resolution and execution layers, and the parent plan's status.
- Update ADR 0030 only if the implementation evidence changed a recorded
  detail, with the owner's agreement.
- The resolution inventory, invariant tests and supplemental pins remain as
  permanent regression coverage. There is no temporary reference to retire.
- Outcome: the audit against ADR 0030 and section 11, the accepted
  deviations and the final cumulative verification are in the
  [CN-4e record](../verification/compositional-neume-architecture/README.md#cn-4e-closeout).
  The CN-4d obstacle differential is preserved as reproducible milestone
  evidence. It is not a routine gate. The owner amended ADR 0030
  decision 7 to distinguish the public geometry façade from internal
  exported helpers, and accepted the export and signature deviations
  recorded there. The owner also accepted the residual cumulative
  performance uncertainty and waived it as a stop condition.

## 7. Verification

### 7.1 Geometry baseline

`scripts/verification/geometry-baseline.mjs` serializes each case's geometry
with `JSON.stringify` and compares SHA-256 hashes (truncated to 16 hex
digits, plus short hashes per top-level part). It does not compare the
serialized bytes. Equal hashes mean identical serialization, up to a
negligible collision risk.

For CN-4b, each CN-4c commit, CN-4d and CN-4e, run against the CN-4 base and
against the previous CN-4 merge. Each run must report 295,090 cases on each
side, identical key sets, 0 changed, 0 baseline-only, 0 candidate-only,
exit 0. The dump and enumeration are not modified. If either would have to
change, that is a stop condition.

### 7.2 Supplemental geometry pins (captured in CN-4a)

The baseline fixes origins, limits intervals to ±3, reduces the four- and
five-note mark subsets and excludes accidentals and staffless icons. CN-4a
pins those cases against the **unchanged production pipeline**, through
`buildNeumeGeometry` and `buildNeumeBodyGeometry`. That covers the
accidental shift, ledgers, the overhang rebuild, rhythmic signs,
accidentals and the left translation, not only the body. Pin groups:

- **Accidentals:** prefix and note-attached signs on every construction
  family, including combinations that trigger the ledger-overhang and
  left-translation rebuilds.
- **Ledgers:** first positions and intervals well above and below the
  staff, beyond the baseline's window.
- **Staffless icons:** every input `NeumeFamilyMenu` and the palette pass to
  `buildNeumeBodyGeometry`.
- **Alternate origins:** several `leftX` and `bottomStaffY` values,
  including non-integer ones.
- **Omitted mark combinations:** every mora, episema and vertical-episema
  subset of four- and five-note figures, at a reduced pitch window stated in
  the test.
- **Larger intervals:** up to the widest interval in any bundled example.

Each case is written as one line: its key, then the exact `JSON.stringify`
output of its geometry, property order included (or `throw` and the error
message). Each group pins a SHA-256 digest of its lines in order, its case
count and its count of throwing cases. Amended at the owner's direction for
CN-4a: the pins preserve exact serialization rather than an
order-insensitive canonical form, so a change of property order fails them
just as it changes the baseline's hashes.

Rules:

- Captured once, in CN-4a, before any production change, and never
  regenerated in CN-4. A pin mismatch is a stop condition, not an update.
- Each `it` stays near 1 s locally. Inventories are built once at
  collection level and split by group. This follows the hosted timing seen
  in issue #183, which is not addressed here. Timeouts are never raised.
- No differential reference is kept. If one is needed to diagnose a
  failure, it must be a frozen, test-only copy of the pre-migration
  dispatcher and composite recipes that imports only element builders CN-4
  does not change. It is diagnostic, never evidence, because shared code
  cannot show its own regressions.

### 7.3 Existing pins and assertions

- No existing assertion is edited, weakened or removed. Geometry,
  persistence, command and digest pins, including
  `persistence-baseline-pins.test.ts`, the command family and supplemental
  pins, the bundled-example layout pins and the CN-3 per-case digest, are
  not regenerated.
- Native v10: no file under `src/editor/persistence/` changes. The bundled
  example bytes are unchanged.

### 7.4 Integration coverage

- Standard gate per PR: `format:check`, `lint`, `npm test`, `build`,
  `git diff --check`.
- CN-4b to CN-4e: the full Playwright suite in Chromium and Firefox,
  including the TX-1 note-entry preview, the family-menu icons, the
  compound-directional, extended Scandicus and Climacus, Pes subpunctis,
  liquescent, vertical-episema, ledger and pointer-ownership specs.
- System layout, interaction, accessibility and playback suites run
  unchanged.
- Performance: record the local and hosted durations of the layout suites
  (`layout-chant`, `word-corpus`, `multi-system-layout`) and a Dies Irae
  layout before and after CN-4b. Report them; the owner judges any
  regression.

## 8. Risks and stop conditions

### 8.1 Risks

- **Order-sensitive moves.** Serialized geometry depends on the order of ink
  and notes, on hit-bound mutations after sub-builders run, and on property
  insertion order. Mitigation: verbatim moves, one family per commit, a
  baseline and pin run per commit.
- **Two-sided junctions.** The tail and the (1,1) Scandicus edit earlier
  parts' targets. Treating a junction as one-directional would change
  ownership. Mitigation: section 5.3's junction contract.
- **Over-abstraction.** Unifying similar-looking junctions or decomposing a
  fitted silhouette would change approved geometry or invent unapproved
  joins. Mitigation: option D, one junction per rule, no consolidation.
- **Sign placement (C8).** The obstacles are conservative partitions with a
  fixed order. Mitigation: CN-4d's condition.
- **Hosted test time.** New inventories and pins could approach the 5 s
  hosted timeout. Mitigation: section 7.2.
- **Scope creep toward CN-5.** None of new elements, junctions,
  segmentation or overrides is in scope.

### 8.2 Stop conditions

Stop and report options if:

- any baseline case changes, any key set differs, or the dump or
  enumeration would need to change;
- any supplemental pin differs after CN-4a;
- an existing assertion, pin or bundled example would need to change;
- any persistence source or v10 output would change;
- a composite cannot be executed part by part without changing output (it
  stays transitional and is reported; it is not worked around);
- CN-4d equivalence would need an obstacle policy change (CN-4d is
  deferred);
- ADR 0030 is not accepted, or keeping the façade would require changing
  ADR 0007's shared-geometry contract or ADR 0029's decisions;
- a measurable layout performance regression appears.

## 9. Owner decisions

### Accepted (owner review of PR #185 at `7841c6c`)

The hybrid architecture and:

- **O1. Resolver input:** `EngravingRequest`, equal to what the dispatcher
  reads today, plus `engravingRequestFor`.
- **O2. Module location:** `layout/engraving/`.
- **O3. Element granularity:** today's reusable builders, unchanged; the
  Climacus stays one element.
- **O4. Junction consolidation:** none in CN-4. Each existing rule keeps its
  own junction.
- **O5. CN-4d:** included, conditional on exact equivalence; otherwise
  deferred to CN-5A.
- **O6. Decision record:** a new ADR 0030, Proposed in CN-4a, accepted by
  the owner before CN-4b; ADRs 0007 and 0029 unchanged.
- **O7. Profiles:** derived construction identifiers in code and tests
  only; not in the DOM, not persisted, not a semantic taxonomy.

Refinements applied in this revision:

- **R1.** The resolver describes the final construction from CN-4a; CN-4b's
  delegation is transitional execution only (sections 4, 5.3, 6).
- **R2.** Junction inventory audited and each ownership rule preserved
  separately, with the preceding-part dependencies explained (section 2.5).
- **R3.** Supplemental pins against unchanged production replace the legacy
  dispatcher as evidence (section 7.2).
- **R4.** CN-4d conditional on identical obstacles and placements
  (section 6).
- **R5.** Small, readable architecture; profiles are derived identifiers;
  invariants and their tests documented (sections 3, 5.4).
- **R6.** ADR 0030 Proposed in CN-4a, with an acceptance gate before CN-4b
  (section 6).
- **R7.** All contracts unchanged; the baseline described as comparing
  hashes of serialized geometry; no pin regeneration, no timeout changes,
  issues #163 and #183 untouched (sections 7, 8).

### Open

None.

## 10. How CN-4 prepares CN-5

- **One place for new constructions.** A contour with no named figure
  would get its construction from resolution alone, as parts of approved
  elements with junctions. CN-5A designs those rules (segmentation), and
  decides which existing junctions generalize, without touching element
  geometry.
- **Engraving stability.** Profiles give ADR 0029's stability mechanisms a
  handle. Documented defaults, the documented alternatives (the Liber
  four-square Torculus resupinus, the Gregorio Punctum-first extended
  Scandicus) and any version-aware default become choices between
  constructions. None is implemented in CN-4.
- **Explicit ownership.** Pointer ownership between parts is named and
  isolated per junction, so CN-5A can see exactly what a new composition
  would have to define.
- **Sign placement.** Since CN-4d, vertical-episema obstacles come from the
  parts and junctions that own them.
- **Candidate break points.** Part boundaries are where CN-5A may consider
  breaking a group wider than a system. CN-4 adds no breaking.

CN-4 deliberately leaves to CN-5A: the one-to-five bound, the mora, form
and liquescence rule tables keyed by kind and note count, accidental scope
in long groups (ADR 0021), whole-neume wrapping (ADRs 0010, 0026, 0028),
the façade callers (C9) and any persistence change. The parent plan lists
them, as recorded at the CN-4 closeout, under
[constraints carried from CN-4](compositional-neume-architecture.md#constraints-carried-from-cn-4).

## 11. Acceptance criteria

- The construction layer exists, is pure, and is the only place that
  chooses a construction.
- Every invariant in section 5.4 is tested.
- All of section 7 passes at each milestone, with the evidence recorded in
  the [CN verification record](../verification/compositional-neume-architecture/README.md).
- ADR 0030 is accepted, and ADRs 0007 and 0029 are unchanged.
- Issues #163 and #183 are untouched.
- The guides and ADRs are updated in the same PRs as the contracts they
  describe.
