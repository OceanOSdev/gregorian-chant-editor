# Plan: CN-4 compositional engraving resolution

Branch: `docs/cn-4-compositional-engraving-plan` (this plan and status
corrections only)
Target: `master`, baseline `cc3fa01f392ca26feae33dd3c1778966ffa19e4a` (the
TX-1 closeout, PR #184)
Status: **proposed, pending independent architectural review.** No
production code is authorized. Each milestone below needs its own
authorization.

Decision record: [ADR 0029](../adrs/0029-derive-neume-figures-from-open-note-groups.md)
(layer 3, "Engraving resolution"). Parent plan:
[compositional neume architecture](compositional-neume-architecture.md),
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
it changes no output:

- all approved geometry, byte for byte, as serialized by the geometry
  baseline, plus the cases that tool does not cover (accidentals, staffless
  icons, other origins);
- the notation vocabulary: 14 kinds, the 19 contours, the two quilismatic
  figures, virga, inclinatum and the three liquescent figures, with the
  current one-to-five bound;
- native v10 bytes and every historical reader;
- semantic commands, accidentals, authored marks, system layout,
  accessibility, playback and TX-1 behaviour.

Out of scope: new contours, new engraving constructions or alternatives,
automatic segmentation, groups longer than five notes, wrapping inside a
group, a persistence version, authored overrides, and any change to
`isValidNeume` (issue #163) or to the timeout behaviour of existing tests
(issue #183). Existing verification pins are not regenerated.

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
| C2  | Construction chosen by interval inside a recipe                 | `buildScandicusOrTorculus`: at intervals (1,1) a Scandicus is Punctum + Pes; otherwise one fitted joined silhouette                                                                                                                                        |
| C3  | Authored forms replace the whole construction                   | `buildAuthoredGeometry` validates forms again, throws on unsupported ones, and draws virga, inclinatum and the quilismatic Podatus and Scandicus                                                                                                           |
| C4  | Liquescence folded into a geometry discriminator                | `GeometryKind`, `geometryKindFor`, `semanticGeometryKind`                                                                                                                                                                                                  |
| C5  | Composite recipes call element recipes directly                 | `compound-directional.ts`, `scandicus-extended.ts`, `pes-subpunctis.ts`, `climacus.ts`, `repeated-notes.ts`, the (1,1) Scandicus                                                                                                                           |
| C6  | Element-boundary pointer ownership is re-implemented per recipe | `clipTarget` (compound), column bands (staircase), the diamond `cut` (Climacus, Pes subpunctis), the (1,1) Scandicus width fix, the repeated-note 18-unit bands                                                                                            |
| C7  | Element parameters overridden by a composite                    | `buildPorrectus(…, leftStemBottom)` for Torculus resupinus                                                                                                                                                                                                 |
| C8  | Sign placement repeats construction knowledge                   | `note-modifiers.ts`: `verticalObstacles` re-derives joins and shafts per kind, imports `extendedScandicusElements` and `clivisStemLength`; mora rows and columns, the Clivis first-note rule and the left-of-ink fallback are keyed by kind and note count |
| C9  | Consumers pass a kind into geometry                             | `layout-chant.ts`, `horizontal-system-composition.ts`, `system-layout-assembly.ts`, `graphical-placement.ts` (entry ghosts), `interaction/incremental-note-entry.ts` (TX-1 preview), `NeumeFamilyMenu.tsx` (icons), the geometry baseline dump             |
| C10 | Per-kind constant lookups                                       | `firstHeadHalfWidth(kind)` is 6 for every kind                                                                                                                                                                                                             |

C1 to C7 are what CN-4 separates. C8 is the riskiest. Section 6.4 treats it
as a gated milestone. C9 and C10 stay as a compatibility surface in CN-4
(section 5.4).

### 2.3 Inventory of current constructions

Every approved construction, by figure, with how it is built today.
"Element" means an existing approved builder that is reused unchanged.

| Figure                                  | Notes | Construction today                                                                                                                              | Classification for CN-4                           |
| --------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Punctum                                 | 1     | `buildPunctum`                                                                                                                                  | element                                           |
| Virga (authored)                        | 1     | own path, identical to the Climacus virga path; own hit bounds                                                                                  | specialized (authored form)                       |
| Inclinatum (authored)                   | 1     | own diamond, left edge at the origin                                                                                                            | specialized (authored form)                       |
| Podatus, Clivis                         | 2     | `buildPodatusOrClivis`; interval-dependent contact and stem                                                                                     | element                                           |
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
| Torculus resupinus                      | 4     | Punctum + Porrectus whose left stem reaches the Punctum underside                                                                               | composite with a parameterized join (ADR 0025)    |
| Climacus resupinus                      | 4     | Climacus + detached Punctum after an optical gap                                                                                                | composite (ADR 0025)                              |
| Porrectus flexus                        | 4     | Porrectus + a derived Clivis-like terminal and join                                                                                             | specialized: its join is figure-specific geometry |

The fitted constructions (the Scandicus outside (1,1), Torculus, the
quilismatic and liquescent figures) trace fitted contours across notes. They are not compositions of
smaller approved elements, and CN-4 keeps them whole. That follows ADR 0029
("compositional semantics does not mean generic geometry") and ADR 0007's
exclusion of a generalized glyph framework.

### 2.4 Constraints found in the source

- Several geometry tests import element builders from their module paths
  (`neumes/punctum`, `neumes/podatus-clivis`, `neumes/porrectus`,
  `neumes/climacus`, `neumes/scandicus-extended`, `neumes/liquescent`,
  `neumes/shared`), and some assert that a composite equals its elements.
  Those modules and exported names stay where they are, so no existing test
  is edited.
- The geometry baseline dump reaches geometry by name, as
  `buildNeumeGeometry(geometryKindFor(candidate) ?? kind, positions, …,
notes)`. If that signature and those exports are kept, the dump runs
  unchanged against both the base and the candidate. The two sides then get
  the same case inventory by construction.
- The body is built two or three times for one geometry (ledger overhang and
  left translation). Resolution must be deterministic and cheap, and should
  run once per call.
- Serialized geometry depends on the order of `ink` and `notes` and on hit
  bounds that recipes mutate after building sub-elements. A move must keep
  the order of operations, not only the final shapes.

## 3. Alternative designs for a resolved construction

### A. A named profile only

Resolution returns a stable profile name (for example
`scandicus-flexus/pes+clivis`); geometry switches on the name.

- For: smallest change; equivalence is almost mechanical.
- Against: it only renames the current switch. Composite recipes still call
  each other, pointer ownership stays per recipe, and CN-5 gets nothing to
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

### D. Hybrid: a sequence of parts, where a part is an element or a specialized construction (recommended)

Option B, with a closed set of **specialized** parts for the constructions
that are deliberately whole. Every resolved construction also carries a
stable profile name (from option A) for regression evidence and later
engraving-stability work.

- Keeps every approved specialized construction intact.
- Makes the composites, which are the ones CN-5 can extend, explicit as
  elements and junctions.
- Stays flat and closed: element, specialized-part and junction kinds are
  discriminated unions handled by exhaustive switches.

**Recommendation: D.**

## 4. Layer boundaries

| Layer                          | Input                                    | Output                   | Module (proposed)                                       |
| ------------------------------ | ---------------------------------------- | ------------------------ | ------------------------------------------------------- |
| 1. Stored semantics and intent | —                                        | `NoteGroup`              | `domain/chant-document.ts` (unchanged)                  |
| 2. Classification              | pitches                                  | `Neume` figure or `null` | `domain/classify-contour.ts`, `neumeFigure` (unchanged) |
| 3. Engraving resolution        | figure key, pitches, authored appearance | `EngravingConstruction`  | new `layout/engraving/` (no coordinates)                |
| 4. Geometry                    | construction, pitches, origin            | `NeumeGeometry`          | `layout/neume-geometry.ts`, `layout/neumes/`            |

Rules:

- **Resolution decides which, geometry decides where.** Resolution chooses
  the parts, their note spans and their junctions. It may read pitches
  (the (1,1) Scandicus choice is a partition decision). It produces no
  coordinates, lengths or paths. Geometry decides the shape of each part at
  its pitches and applies each junction's metrics.
- **Resolution lives in the layout layer, not the domain.** It is engraving
  policy (ADRs 0019, 0022–0025, 0027), not semantics. It imports domain
  types; the domain never imports it.
- **Validation stays where it is.** `isValidNeume` and `validateGroup` remain
  the validity authorities. Resolution assumes a valid figure and throws, as
  the recipes do today, on input outside its contract. It moves the
  authored-form guards of `buildAuthoredGeometry` but does not add or relax
  any rule.
- **Recipe modules do not depend on resolution.** As today, they do not
  depend on the dispatcher either.
- **Rhythmic signs and accidentals stay geometry-stage passes.** They run
  after the body as today. Section 6.4 decides how sign placement reads
  construction facts.

## 5. Proposed types and APIs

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
  | { readonly kind: 'punctum' }
  | { readonly kind: 'podatus' }
  | { readonly kind: 'clivis' }
  | { readonly kind: 'porrectus' }
  | { readonly kind: 'climacus' }
  | { readonly kind: 'diamond-tail' }; // `buildDiamondTail`, after a Podatus apex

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

/** How a part relates to the previous one; each maps to one existing rule. */
type Junction =
  | 'next-column' // abutting column, unjoined, ownership clipped at the column edge
  | 'staircase-column' // ADR 0024 staircase column and its ownership bands
  | 'repeated-head' // ADR 0022 18-unit spacing and bands
  | 'descending-tail' // detached diamonds after the apex, Climacus cut rule
  | 'stem-to-underside' // Porrectus left stem lengthened to the preceding Punctum (today `leftStemBottom`)
  | 'optical-gap'; // ADR 0025 gap after the last Climacus diamond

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
  /** Stable, documented name of the approved construction. Never persisted. */
  readonly profile: EngravingProfile;
  readonly parts: readonly [EngravingPart, ...EngravingPart[]];
  /** Where the musical lyric anchor comes from, e.g. 'first-part' or 'centre'. */
  readonly lyricAnchor: 'first-part' | 'centre-of-heads';
}
```

`EngravingProfile` is a closed string union with one member per row of
section 2.3 (for example `'scandicus/(1,1)-punctum+pes'`,
`'scandicus/fitted'`, `'extended-scandicus/pes+punctum+pes'`).

Examples: Scandicus flexus is a `podatus` part over notes 0–1 and a
`clivis` part over notes 2–3 joined by `next-column`. Torculus resupinus is
a `punctum` part and a `porrectus` part joined by `stem-to-underside`. Pes
subpunctis is a `podatus` part and a `diamond-tail` part joined by
`descending-tail`. Climacus stays one `climacus` element: its virga, first
selection head, polygon target and tail are one approved unit (decision
O3).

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

`EngravingRequest` holds exactly what the dispatcher reads today, so
equivalence is structural. Resolution is:

- total over valid figures, with exhaustive switches over the figure key,
  element, specialized-construction and junction unions;
- pure and deterministic, and **transposition-invariant**: moving every
  pitch by the same amount never changes the construction;
- covering: the parts' spans are contiguous, in order, non-empty, and cover
  every note exactly once.

### 5.3 Geometry

```ts
function buildConstructionBody(
  construction: EngravingConstruction,
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
): NeumeGeometry;
```

It replaces the body step of `buildNeumeGeometry`. Each element part calls
its existing builder unchanged. Each specialized part calls the existing
recipe unchanged. Each junction applies the existing placement and pointer
ownership rule, moved verbatim from the composite recipe that owns it today.

### 5.4 Compatibility surface kept through CN-4

- `buildNeumeGeometry(kind, positions, …)`, `buildNeumeBodyGeometry`,
  `geometryKindFor`, `semanticGeometryKind`, `firstHeadHalfWidth` and every
  current export keep their signatures and module paths. Internally
  `buildNeumeGeometry` resolves once and builds from the construction.
- Every element and recipe module keeps its path and exports (section 2.4).
- Callers that pass a kind (C9) are not migrated in CN-4. Moving them to
  `resolveEngraving` is cosmetic now and would churn previews and icons.
  Whether CN-5A removes the façade is its decision.

## 6. Milestones

Each milestone is one independently reviewable PR. Each must pass the
verification in section 7 before the next begins.

### CN-4a: Construction types and resolver (additive)

- Add the types and `resolveEngraving` under `layout/engraving/`. No
  production caller changes.
- Tests: a **resolution inventory** over the same candidate enumeration
  as the geometry baseline (reused at collection level, not rebuilt per
  test). It asserts that every valid case resolves, that the profile per
  figure equals a pinned table, and the covering and transposition-invariance
  properties. Named cases for every row of section 2.3, including the
  authored forms, each liquescent figure and both Scandicus partitions.
- Draft ADR 0030 (section 9, decision O6) in Proposed status.
- Expected diff: new files only.

### CN-4b: Route the body through resolution

- `buildNeumeGeometry` resolves, then calls `buildConstructionBody`. Every
  construction is still built by today's recipe: composites are temporarily
  resolved as one part that calls the existing composite recipe.
- The precedence now in the dispatcher (liquescent, then authored form, then
  kind and length) and the authored-form guards move into resolution.
  `buildAuthoredGeometry` keeps its drawing functions; its selection logic
  moves.
- A legacy body dispatcher is kept **beside the tests only** as the
  differential reference for CN-4b to CN-4d (section 7.2).

### CN-4c: Compose the composites

- Express the composite rows of section 2.3 (repeated heads, the (1,1)
  Scandicus, extended Scandicus, Pes subpunctis, Scandicus flexus, Torculus
  resupinus and Climacus resupinus) as element parts and junctions. One
  commit per family, each with its own baseline run.
- Junction rules are moved, not merged: each keeps the exact code of the
  recipe it came from, even where two look alike (for example the staircase
  column bands and the Scandicus flexus `clipTarget`). Merging two rules is
  allowed only in a separate commit whose baseline run is identical.
- Composite recipe functions that become unused are removed only if no test
  imports them; otherwise they remain as thin wrappers over the construction
  path.

### CN-4d: Sign placement from construction facts (gated)

`verticalObstacles` re-derives joins and shafts per kind (C8). CN-4d
replaces that element knowledge with obstacle partitions reported by the
built parts and junctions, so that sign placement no longer needs
`extendedScandicusElements` or `clivisStemLength`.

- Gate: a test-only differential compares the obstacle list of the current
  function and the construction-derived one for every case of the
  inventory. Every list must be identical, in order. If any differs, CN-4d
  stops and is deferred to CN-5A with the findings recorded.
- Mora rows, the Clivis first-note rule and the left-of-ink fallback are
  notation rules keyed by figure, not construction facts. They stay keyed by
  kind in CN-4 and are listed as CN-5A inputs.

### CN-4e: Closeout

- Retire the test-only legacy dispatcher after the owner accepts the
  evidence, keeping the resolution inventory and profile pins as the
  permanent regression coverage (the CN-3e pattern).
- Update the [layout and rendering guide](../layout-and-rendering.md#neume-geometry)
  for the resolution layer and the parent plan's status; accept or revise
  ADR 0030.

## 7. Verification

### 7.1 Geometry baseline

For CN-4b, each CN-4c commit, CN-4d and CN-4e:
`node scripts/verification/geometry-baseline.mjs <CN-4 base>` must report
295,090 cases on each side, identical key sets, 0 changed, 0 baseline-only,
0 candidate-only, exit 0. The dump and enumeration are not modified; if
either must change, that is a stop condition (section 8.2). Each PR also
runs it against the previous CN-4 merge.

### 7.2 What the baseline does not cover

The tool fixes origins, limits intervals to ±3 and reduces four- and
five-note mark subsets, and it excludes accidentals and staffless icons. A
test-only differential (legacy body dispatcher against the new path, same
generated cases fed to both) covers:

- prefix and note-attached accidentals on every construction;
- staffless bodies for every palette and family-menu icon;
- other origins and intervals up to the largest any bundled example uses;
- the four- and five-note mark subsets the baseline omits, at reduced
  pitch windows stated in the test.

Following the hosted timing budget seen in issue #183, each differential
`it` stays near 1 s locally: inventories are built once at collection
level, and cases are split by figure. Timeouts are never raised.

### 7.3 Pins and existing assertions

- No existing assertion is edited, weakened or removed. Geometry,
  persistence and digest pins (including `persistence-baseline-pins.test.ts`
  and the CN-3 per-case digest) are not regenerated.
- Native v10: no file under `src/editor/persistence/` changes. The bundled
  example bytes are unchanged.

### 7.4 Integration coverage

- Standard gate per PR: `format:check`, `lint`, `npm test`, `build`,
  `git diff --check`.
- CN-4b to CN-4e: the full Playwright suite in Chromium and Firefox,
  including the TX-1 note-entry preview, the family-menu icons, the
  compound-directional, extended Scandicus and Climacus, Pes subpunctis,
  liquescent, vertical-episema and ledger specs.
- System layout, accessibility and playback suites run unchanged; none
  should need edits.
- Performance: record the local and hosted durations of the layout suites
  (`layout-chant`, `word-corpus`, `multi-system-layout`) and a Dies Irae
  layout before and after CN-4b. Report them; the owner judges any
  regression.

## 8. Risks and stop conditions

### 8.1 Risks

- **Order-sensitive moves.** Serialized geometry depends on the order of ink
  and notes and on hit-bound mutations applied after sub-builders run.
  Moving a rule can change the output without changing any shape.
  Mitigation: verbatim moves, one family per commit, baseline per commit.
- **Over-abstraction.** Unifying similar-looking junctions or decomposing a
  fitted silhouette would change approved geometry or invent unapproved
  joins. Mitigation: section 3, option D, and the move-then-merge rule.
- **Sign placement (C8).** The obstacle rules are subtle and cover all
  vertical episema placements. Mitigation: the CN-4d gate.
- **Hidden duplication.** The authored virga duplicates the Climacus virga
  path. CN-4 records it and does not merge the two, because their hit
  targets differ.
- **Hosted test time.** New inventories could hit the 5 s hosted timeout.
  Mitigation: section 7.2.
- **Scope creep toward CN-5.** It is tempting to add elements, junctions or
  segmentation while the types are open. None is in scope.

### 8.2 Stop conditions

Stop and report options if:

- any baseline case changes, any key set differs, or the dump or
  enumeration would need to change;
- the test-only differential finds any difference;
- an existing assertion, pin or bundled example would need to change;
- any persistence source or v10 output would change;
- a composite cannot be expressed without changing output (it stays
  specialized, and the finding is reported, not worked around);
- the CN-4d obstacle differential differs (CN-4d is deferred);
- keeping the façade would require changing ADR 0007's shared-geometry
  contract;
- a measurable layout performance regression appears.

## 9. Open decisions for the owner

- **O1. Resolver input.** Recommended: `EngravingRequest` as in section 5.2,
  equal to what the dispatcher reads today, plus `engravingRequestFor`.
  Alternative: take the classified figure only, which forces entry ghosts
  and icons to build figures.
- **O2. Module location.** Recommended: `layout/engraving/`. Alternative: the
  domain, which would put engraving policy beside semantics.
- **O3. Element granularity.** Recommended: today's reusable builders,
  unchanged. Alternative: decompose Climacus into virga + diamond tail now.
- **O4. Junction consolidation.** Recommended: move first, merge only with
  identical baseline runs, in separate commits.
- **O5. CN-4d.** Recommended: include it, gated by the obstacle
  differential. Alternative: defer it to CN-5A now.
- **O6. Decision record.** Recommended: a new ADR 0030 for explicit
  engraving constructions, realizing ADR 0029's layer 3, with ADRs 0007 and
  0029 unchanged. Alternative: an amendment to ADR 0029.
- **O7. Profiles.** Recommended: profile names exist in code and tests only,
  not in the DOM or in persisted data.

## 10. How CN-4 prepares CN-5

- **One place for new constructions.** A contour with no named figure
  would get its construction from resolution alone, as parts of approved
  elements with typed junctions. CN-5A designs those rules (segmentation)
  without touching element geometry.
- **Engraving stability.** Profiles give ADR 0029's stability mechanisms a
  handle. Documented defaults, the documented alternatives (the Liber
  four-square Torculus resupinus, the Gregorio Punctum-first extended
  Scandicus) and any version-aware default become choices between
  profiles. None is implemented in CN-4.
- **Pointer ownership by junction.** A long composite inherits per-element
  hit ownership from its junctions instead of from bespoke recipe code.
- **Sign placement.** If CN-4d lands, rhythmic signs read obstacles from the
  built construction, which any new composition provides.
- **Candidate break points.** Part boundaries are where CN-5A may consider
  breaking a group wider than a system. CN-4 adds no breaking.

CN-4 deliberately leaves to CN-5A: the one-to-five bound, the mora, form
and liquescence rule tables keyed by kind and note count, accidental scope
in long groups (ADR 0021), whole-neume wrapping (ADRs 0010, 0026, 0028),
the façade callers (C9) and any persistence change.

## 11. Acceptance criteria

- The construction layer exists, is pure, and is the only place that
  chooses a construction.
- All of section 7 passes at each milestone, with the evidence recorded in
  the [CN verification record](../verification/compositional-neume-architecture/README.md).
- Issues #163 and #183 are untouched.
- The guides and ADRs are updated in the same PRs as the contracts they
  describe.
