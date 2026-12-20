# Layout and rendering

## Scope

This document is authoritative for derived score layout, engraving geometry,
automatic wrapping, lyric placement, SVG rendering, and layout accessibility.

## Related documents

- [Architecture](architecture.md)
- [Domain model](domain-model.md)
- [Editor interactions](editor-interactions.md)
- [Testing](testing.md)
- [Glossary](glossary.md)
- [Project drawing metrics](engraving-metrics.md)
- [Shared geometry decision](adrs/0007-share-derived-neume-engraving-geometry.md)
- [Accepted combined wrapping decision](adrs/0010-derive-wrapping-from-music-and-lyric-geometry.md)
- [Superseded music-only wrapping decision](adrs/0005-derive-wrapping-from-rendered-geometry.md)
- [Roadmap and limitations](roadmap.md)

## Staff, system, and score

A [staff](glossary.md#staff) is one four-line writing area. A
[system](glossary.md#system) contains a repeated staff, effective opening C/F clef, an ordered
partition of mixed semantic events, and the lyrics owned by that partition. The
[score](glossary.md#score) contains one or more vertically arranged systems.
Even an empty document produces one empty system.

`layoutChant` converts `ChantDocument` to `ChantLayout`:

- score `title`, derived canvas `x`, `y`, `width`, and `height`;
- ordered `systems`;
- each system's index, bounds, staff lines, opening clef, authored clefs, divisions,
  custodes, insertion slots, neumes, lyrics, and
  `startNeumeIndex`;
- each system's resolved vertical frame (Stage 11B): measured `y` and
  `height`, the authoritative pitch origin `bottomStaffY`, the shared
  `lyricBaselineY` of every lyric and hyphen on it, and its resolved
  `musicBand` (the canonical maximum band intersected with the system's own
  box; it clips the system's musical ink, pointer regions and in-system
  overlays). See
  [dynamic vertical system layout](#dynamic-vertical-system-layout-stage-11b).

`startNeumeIndex` is the global semantic index of the first neume assigned to a
system. Interaction resolvers add it to a boundary within that system to recover
a global document boundary.

## Coordinate convention and SVG size

Current child geometry is score-absolute. Staff lines, clefs, noteheads,
connectors, raw bounds, lyrics, and previews already include the vertical
offset of their owning system. `ScoreSvg` can render them directly; its system
groups are organizational and have no translation transform.

This describes the present layout contract, not an eternal ban on a future
system-local coordinate design.

Normal scores retain a 720-unit canvas at x = 0 and responsive SVG scaling.
Vertically the canvas is exactly the stacked systems (y = 0 to the last
system's bottom): each system's measured height already reserves its
band-limited musical ink and lyric row (Stage 11B), so high or low ink grows
its own system rather than giving the canvas a negative origin. Stage 4B's
combined music-and-lyric layout
follows [accepted ADR 0010](adrs/0010-derive-wrapping-from-music-and-lyric-geometry.md),
which supersedes the music-only wrapping rule in ADR 0005.
For exceptional unbreakable lyrics, see the overflow policy below.

Every system repeats the four staff lines and its effective incoming C/F clef
(or a first authored leading clef), positioned on its semantic clef line. Their y coordinates advance by the system offset.

Graphical placement previews contain an ID-free local ghost and a caret on
committed systems. They do not assemble hypothetical systems or lyrics, or
change score dimensions. Shared engraving builders still determine the actual
neume shape; [editor interactions](editor-interactions.md#caret-and-cursor-ghost)
owns caret boundary, local pitch, clamping and remote-target feedback rules.

## Neume geometry

`buildNeumeGeometry` in `src/editor/layout/neume-geometry.ts` is the pure,
ID-free source for note selection contours, engraved ink components,
painted bounds, nominal note anchors, interaction bounds, musical `lyricAnchorX`,
and horizontal `advanceX`. Rectangles and short paths carry explicit bounds;
there is no DOM measurement, notation font, glyph framework, or semantic format
change. See [drawing metrics](engraving-metrics.md) for the exact project
recipes, their reference basis, and large-interval extrapolations.

`buildNeumeGeometry` first resolves the figure's engraving construction
([ADR 0030](adrs/0030-resolve-neume-engraving-as-explicit-constructions.md)),
once per call: `layout/engraving/resolve-engraving.ts` maps the geometry
kind, pitches and authored appearance to explicit parts (approved elements
or specialized constructions) joined by named junctions. Resolution owns the
precedence (liquescence, then an authored form, then the contour) and the
authored-form guards. `layout/engraving/build-construction-body.ts` then
draws the body at each origin the ledger-overhang and left-translation
rebuilds need. A one-part construction uses its approved builder or recipe
unchanged (`layout/engraving/draw-part.ts`). A composite (repeated heads,
the (1,1) Scandicus, the extended Scandicus, Pes subpunctis, Scandicus
flexus, Torculus resupinus and Climacus resupinus) is drawn part by part
from its construction: the first part with its builder at the neume's left
edge, then each later part by its junction (`layout/engraving/junctions.ts`).
A junction places its part against the geometry already built, in the
neume's frame, and applies its own pointer-ownership rule, which may also
rule the parts before it; the seven rules are kept separate. Notes and ink
follow part order, and the lyric anchor is the first part's, or the centre
of all heads for repeated heads. There is no composite recipe. The fitted
and authored constructions, the liquescent figures and Porrectus flexus
stay whole, drawn by their approved recipes. Ledgers, rhythmic signs and
accidentals follow the body as before.

The engraving layer keeps three responsibilities apart:

- **Resolution** (`resolve-engraving.ts`, `engraving-construction.ts`,
  `extended-scandicus-partition.ts`) is pure and draws nothing. It imports
  only the domain and the kind mapping in `neumes/shared.ts`.
- **Execution** (`build-construction-body.ts`, `draw-part.ts`,
  `junctions.ts`) imports the element builders and recipes in
  `layout/neumes/`.
- **Obstacle derivation** (`construction-obstacles.ts`) reads a construction
  and its built geometry, for sign placement.

Open resolution (CN-5B-1;
[ADR 0031](adrs/0031-open-ended-note-groups-as-neumatic-elements.md)) is
part of resolution. Since CN-5B-3 geometry resolves every group through its
single entry point (see figure-optional layout below), but no production
document holds a group with no figure until activation (CN-5B-8).
`resolve-open-engraving.ts` implements the procedure of
[CN-5A.3 design section 2.3](research/cn-5a/design.md#23-the-resolution-procedure)
for a group that is not a named figure, with G11a, G12 and G13 withheld,
and selects each part's general junction (design section 3.4).
`resolve-group-engraving.ts` is the single entry point: a named figure goes
to `resolveEngraving` unchanged (rule G0), any other group to the open
procedure. Both return the wider type of `open-engraving-construction.ts`,
which admits every approved construction plus the closed `GeneralJunction`
set and the one `unnamed-group` profile; the approved types are unchanged.
Per-part rule provenance is a derived diagnostic, never rendered or stored.

General junction geometry (CN-5B-2) is part of execution.
`buildConstructionBody`, `drawPart`, `joinPart` and `verticalObstacles`
accept the wider construction type, and sign placement takes it too.
Production documents hold only named figures, which still resolve to
`resolveEngraving`'s approved constructions, so unnamed constructions are
reached only by tests and verification tools.
`joinPart` hands each general junction to `general-junctions.ts` with only
its neighbours: the preceding part as built, the pitches of both parts, the
part and the staff reference. It is never given the neume's origin, its
first pitch or its length. Each general junction restates the arithmetic of
the approved junction it descends from through the shared primitives in
`junction-primitives.ts`, `neumes/shared.ts` (`squareColumn`, `clearGap`)
and `neumes/diamonds.ts` (`diamondHalfWidth`, `diamondTargetHalfWidth`,
`tailCut`). The approved junctions read the same names, with unchanged
arithmetic.

- `diamond-tail` places the diamonds in the frame of the preceding Podatus
  column.
- `after-diamonds` starts the part after the last diamond's centre, its
  half-width and the gap.
- `unison-gap` and `clear-gap` start the part one clear gap after the
  preceding ink.
- `rising-porrectus` starts the Porrectus at the preceding ink's edge, with
  its stem lengthened to the preceding head's underside.
- `adjacent-column` starts the part at the preceding ink's edge.

Pointer ownership is a vertical boundary at each junction, with the
ancestors' exceptions (design section 3.5). Clipping a part whose first
head has a rectangular pointer shape (the Climacus) clips that shape too.
Each general junction declares the joined part's own left stem as an
obstacle shaft. `rising-porrectus` declares its lengthened stem exactly
as `resupinus-stem` does: the shaft ends at the preceding head's centre.
The stem's final portion, 6 units down to that head's underside, stands
beside the head at its right edge. No declared obstacle covers it unless
the Porrectus's own first-head obstacle happens to reach that far. As in
the ancestor, obstacles are conservative stand-ins and not a geometric
cover. Tests show that this exposure never changes a vertical-episema
placement (see the [testing guide](testing.md)). The Climacus builder has no upper diamond limit.
The lyric anchor of an unnamed construction is its first part's.

**Figure-optional layout (CN-5B-3).** The figure is optional from geometry
to the layout result:

- `buildNeumeGeometry(kind, …)` takes the group's figure key, or null for
  a group with no figure. Both go through `resolveGroupEngraving`. A
  figure key goes to `resolveEngraving` unchanged (rule G0, through the
  request's optional `figure`), so a named figure's geometry is exactly as
  before. A group with no figure goes through the open procedure.
- Layout derives each group's figure or null (`figureOrNull` in
  `layout-chant.ts`). `GeometryInput.kind`, `NeumeLayout.kind` and
  `AccidentalNoteContext.neumeKind` are null for a group with no figure.
- A malformed group (no notes, or a missing note) still fails loudly.
- Editor surfaces that name a group (accessible labels) are CN-5B-5's.
  Until then `rendering/named-neume-kind.ts` throws for a group with no
  figure, as layout itself did before CN-5B-3.
- Ledger runs, accidentals (ADR 0021 placement, unchanged), bounds, hit
  clips, wrapping, custodes, insertion slots and selection bounds need no
  figure. A group wider than a system follows the isolated-oversize
  behaviour. A system's first group with no figure is placed by its first
  head, whose half-width is 6 (`firstHeadHalfWidth(null)`).
- **Long groups** (`layout/group-containment.ts`). A group's ordinary
  width grows with its note count. Only interval-proportional geometry,
  a Porrectus ribbon at 8 units per staff position of its first interval,
  can make it arbitrarily wide. Each group is therefore allowed
  `ordinaryNoteWidthAllowance` = 64 units per note, pooled across the
  group. That is more than twice the widest per-note advance measured
  for ordinary contours (about 29 units, with leaps of 13 positions).
  Ink within the allowance (`containedInkRight`) is contained:
  - **Canvas.** The system's horizontal extent reaches the contained ink,
    and the Stage 11A margin applies beyond it
    ([canvas containment](#canvas-containment-and-extreme-pitches-owner-accepted)).
  - **Staff.** The staff of that system runs past the contained ink by
    `interNeumeInkGap`. The insertion slot after the group then lies at
    its actual boundary, and pointer slot resolution and the note-entry
    preview reach it.
  - **Trailing events.** A division or clef change after a group whose
    own ink passes the system boundary within its allowance
    (`isContainedOversize`) stays on the group's system, as after an
    oversized lyric. It no longer opens a system without music. The
    outgoing custos and hyphen follow it there.
  - **Isolation.** Other systems keep their wrapping width and their
    staff ends at 656. The canvas is one viewBox, so a long group widens
    it for the whole score, which scrolls horizontally like any
    exceptional canvas.
  - **Named figures.** No named figure is affected: at most five notes
    give at most 320 units, which never passes the score width.
  - **Extreme intervals.** A group widened beyond its allowance keeps the
    Stage 11A behaviour. Its ink is clipped past the allowance plus the
    margin, its trailing events wrap as before, and its canvas stays
    within the group's left edge, plus 64 units per note, plus 1,200.
- **Sign placement** (design section 4.1). A note of an unnamed group
  takes the kind-keyed refinements of its part where the part is the
  element or construction they were written for: Podatus, Clivis,
  Torculus, Climacus or Porrectus, indexed within the part. Any other part
  (a Punctum, a diamond tail) takes the general rule.
- **Left-of-ink fallback** (design section 4.1 as amended; owner,
  2026-12-20, at the review of PR #198 at `8bcfa05`). A group with no
  figure also takes the left-of-ink vertical-episema fallback of compound
  figures and the five-note Scandicus. Like them, it uses it only when no
  ordinary candidate fits. Without it, both episemata on every note of 62
  of the 3,779 unnamed groups of up to six notes (steps −2..+2) find no
  place, and layout throws. Named figures' sign placement is unchanged.
  The enumerations are supporting evidence, not proof of total placement
  for every long marked group; that obligation stands before the domain
  opens.
- **No silent loss** (CN-5B-4 preflight; design section 4.1 as refined;
  [record](verification/cn-5b-4-rhythmic-signs/README.md)). Where the
  outer pair of horizontal-episema rows is already taken in a group with
  no figure, further rows follow outward, 6 units apart, built only as
  needed. At most six further rows (36 units) are ever needed, by the
  local column argument of the record; 2N + 1 for N episemata already placed is
  the defensive limit. Named figures keep their candidates and throw an
  invariant error if those run out. Placement is guaranteed; containment
  in the rendered music band is evidence, not proof. Before, a horizontal episema on 0.13%
  of random unnamed groups of 6 to 12 notes was silently dropped. Every
  placement found before is unchanged, and named figures' geometry is
  identical. Mora placement throws an invariant error, instead of drawing
  nothing, if its columns ever run out (they cannot) or if more than two
  notes of a group are marked. Vertical episemata already throw when their
  candidates run out; no valid group has been found that does.

Nothing in `layout/engraving/` imports sign placement or this façade.
Construction profiles stay inside `layout/engraving/` and its tests: they
are never persisted, rendered or exposed in the DOM.

The focused recipes live in
`layout/neumes/`: Punctum, the shared Podatus/Clivis construction,
Scandicus/Torculus with their fitted compound edges, Climacus, and Porrectus.
`neumes/shared.ts` owns geometry types, absolute-coordinate construction,
note padding, exposed crown/underside contours, first-head half-widths,
painted-bound union and advance calculation. Scandicus uses the unchanged
Punctum ink and selection head when its first interval is one staff step;
only the (1,1) construction also reuses Podatus for its upper pair. For wider
first intervals, its recipe replaces the initial Punctum head with a fitted
ascending attachment and traces the joined silhouette. Climacus reuses
Punctum's selection head.
Recipe modules depend neither on the public entry point nor on resolution.
These boundaries implement ADR 0007 without changing its shared geometry
contract.

Punctum, ordinary Podatus, Clivis, Scandicus, Torculus, Climacus, and Porrectus use the approved
square-notation constructions. Intended joined components render as traced
filled contours, without internal antialiased boundaries. A semantically unified
neume may have disconnected ink: Scandicus with adjacent first interval keeps
its conventional first Punctum separate from the upper pair, including the
explicit Punctum + Pes construction at (1,1). No artificial connector is added.
Per-note head shapes exist for selection feedback; they do not separately paint
the normal silhouette. Climacus has a Virga followed by one separate descending
inclinatum per later note (two in the three-note form). Porrectus has one descending ribbon and fitted ascending terminal;
its first two notes select regions of that shared ribbon, not artificial heads.

A note's `anchorX` and `anchorY` represent its nominal musical position; its
`x`, `y`, `width`, and `height` enclose its selection contour. This may be a
head or a region of shared ribbon ink. These need not have the
same center, especially for an optically lifted adjacent Pes upper head.
`hitBounds` encloses independent padded interaction geometry. Optional
`hitShape?: InkShape` supplies a polygonal pointer/focus target for Climacus;
absence retains the rectangular target. Shared ink parts have
no semantic IDs. Only committed `NoteLayout` and `NeumeLayout` attach existing
note and neume IDs.

Complete painted `bounds` support measurement, insertion midpoints, and
whole-neume outlines. They exclude interaction padding and selection styling.
Musical lyric anchors are explicit and never recomputed from the union of all
ink. `advanceX` is the distance from one glyph's left ink edge to the following
left ink edge: complete painted width plus the ordinary 33-unit edge gap.
The contextual placement rules below may reduce the gap between independent
neumes; they never change the builder's internal contours.
Each system's first nominal pitch anchor starts at x = 150; measured left
bearings can increase it. All seven kinds use a six-unit first bearing with
the same minimum ink-gap rule.

## Automatic whole-neume wrapping

`composeSystemsHorizontally` (in `horizontal-system-composition.ts`; see
[layout pipeline ownership](#layout-pipeline-ownership)) processes semantic
neumes in order and measures each
complete raw rendered extent and measured lyric advance at its proposed horizontal position. A candidate that exceeds
the usable right boundary starts the next system when the current system
already has content.

The algorithm:

- preserves semantic order;
- keeps an exact fit on the current system;
- never exposes or splits a boundary inside a neume;
- derives system membership instead of storing it in `ChantDocument`;
- preserves semantic neume and note IDs across reflow.

Wrapping uses rendered geometry rather than semantic note count. Compact
Scandicus, Torculus, Climacus, and Porrectus geometry and three separately
spaced Puncta do not consume the same horizontal width, even though each
contains three notes.

If one unexpectedly wide neume cannot fit on an otherwise empty system, it is
placed there once and that system is finalized. The input index advances, so
layout always makes progress and does not create a permanent empty trailing
system.

Changing an individual pitch can switch between adjacent and wider Clivis
construction, changing width and system membership. Whole-neume transposition
retains interval widths. Insertion, deletion, normalization, and interval edits
can reflow later entities while preserving semantic IDs and pending focus.
`wrapNeumes` and `getNeumeBoundaryCenterX` are explicitly music-only helpers.
`layoutChant(document, measurementSnapshot)` is authoritative for displayed
scores and interaction resolution. They share the same placement walker,
including exact-fit and oversized progress rules. Hover does not run a wrapping pass.

### Lyric clearances and oversized canvas (Stage 4B)

One placement walk preserves each neume's musical minimum advance, then increases
only the incoming anchored neume's position as required by the previous lyric's
right occupied edge (the union of text advance and painted glyph bounds).
Same-word syllables may abut; distinct words receive a
5-unit (quarter-em at the matching 20-unit font) deterministic minimum gap.
Stage 9C qualifies unanchored melismatic advances as described below. Each candidate tests
both musical ink and lyric right bounds; a new system resets lyric clearance
and accommodates the first lyric's left bearing at the staff start. A candidate
fits on equality. Internal neume geometry and lyric-to-musical alignment never change.

All syllables must have valid, positive measurements before lyrics influence
placement. A missing, zero, malformed or partial snapshot keeps provisional
music-only spacing and a 720-unit canvas; the browser remeasures after fonts
become ready. Measurements never enter semantic state or history.

If the first anchored unit cannot fit even after accommodating its left bearing,
retain its normal musical anchor, place it once alone, and advance to the next
normal-width system. Its text is neither split nor scaled. The derived canvas
contains all measured lyric edges with 12 units of padding, extending the normal
[0, 720] interval as necessary, including a negative `ChantLayout.x`. The SVG
uses that origin and width, at one CSS pixel per layout unit for this exceptional
canvas. A named, focusable local score viewport provides native horizontal
scrolling, including arrow-key scrolling; controls remain outside it. Ordinary
scores keep responsive scaling. Canvas width never expands wrapping bounds.
The floating lyric form remains within the workspace, with exceptional vertical
positions in CSS pixels to match the unscaled SVG.

Pointer conversion uses the inverse screen CTM, including scrolling and negative
origins. Focus reveal visits local scroll containers before the page. Reparented
note/lyric controls restore browser focus by ID after measurement reflow without
changing semantic selection or stealing focus from editor controls. The note ref-detach callback also remembers an actually focused SVG control
before React reparents it, covering Firefox cases without a bubbling `focusin`.

### Stage 4C word composition

[Accepted ADR 0011](adrs/0011-word-aware-chant-engraving.md) specifies the
contextual same-word compaction and derived hyphenation implemented on
[PR #45](https://github.com/OceanOSdev/gregorian-chant-editor/pull/45).
The owner approved the current visual policy on 2026-11-02; PR #45 remains
subject to normal merge checks. [ADR 0010](adrs/0010-derive-wrapping-from-music-and-lyric-geometry.md)
remains Accepted and its Stage 4B rules are the conservative baseline.

With a complete valid font snapshot (including the hyphen), consecutive neumes
starting consecutive syllables of the same semantic word may use a **2-unit ink
gap**. Actual occupied lyric edges then increase the incoming position as needed.
There is a 0.05-em (1-unit) same-word clearance for responsive SVG hinting, in
addition to the measurer's guarded ink bounds. Different-word boundaries retain
the ordinary music minimum and quarter-em lyric gap. This distinct-syllable
rule does not govern intra-syllable spacing (Stage 9C below). Lyricless music,
neume contours, pitches and musical/vowel anchors are unchanged.

Compact neighbors receive derived horizontal `hitClip` ownership intervals split
at their ink-gap midpoint. SVG clips padded note targets, lyric-move
destination targets, and placement/move rectangle decorations (including their
strokes) to these intervals. The whole-neume selection outline is instead fitted
inside its interval and never clipped (`neume-selection-bounds.ts`). Its
dashed stroke scales with the notation (2 user units, about 2.5 px at the usual
wide scale), so the geometry holds at every viewport width. The ordinary 5-unit
padding shrinks so the stroke's outer edge stays within ownership. Where
clearance is less than half the stroke, the stroke narrows on all sides to no
less than 1 unit. Clearance below 0.5 unit cannot satisfy both ink enclosure and
ownership; there the outline's edge moves inside the selected neume's own ink,
with its outer stroke edge at the ink edge. That stroke then overlaps the
neume's own ink, which paints over it, but never neighbouring ink. All four dashed
sides stay visible. Captions are not clipped. Every ink edge remains inside its owner's
interval; existing internal rectangular/polygonal note partitions are preserved.
At the exact shared split line, SVG paint order gives a hit to the following
target when both contain that point. Selection and focus are independent
controls as before; decoration does not own pointer events. No target is transferred to the neighboring neume.

A same-word occupied-edge gap of at most **0.1 em** (2 units at the current font)
is treated as joined. This is tighter than the quarter-em minimum real-word
space: an unmarked continuing syllable must not look separated by a word space.
Occupied edges include the measured advance/ink union and its precision guard.
Larger unavoidable gaps receive one measured hyphen, centered between the lyrics
with at least 0.1 em on each side. A mark only reserves missing clearance after
safe musical placement; no word-specific coordinate or syllable-count rule is
used. Font substitution may change the join decision.

The initial PR #45 iteration used 0.4 em, which exceeded the minimum word gap;
corpus measurements exposed unmarked word-space-sized continuations. The revised
policy intentionally hyphenates those cases, including short adjacent vowels
whose anchors cannot safely come closer. A wide neume may prevent joining; text
never moves independently of its musical anchor. There is no kerning across
separate lyric controls and no promise that every word will join. The
[corpus review](verification/word-composition/corpus-review.md) records both the
relative invariant checks and visual evidence; images are not test goldens.

Placement is a bounded forward walk: build at the contextual musical minimum,
decide separation once from measured edges, then add only missing clearance for
a required mark. There is no iterative reclassification or renderer translation.
While a syllable on the current system has a semantic next syllable continuing
its word, each candidate reserves the measured hyphen width plus two 0.1-em
margins after the maximum occupied music/lyric edge. The reservation is replaced
when the next syllable is accepted. This conservative reservation can wrap a
neume earlier than a lookahead optimizer would. Each candidate has a bounded current/fresh-system fit, with at most one
additional translation of a first source unit into available left room to fit
its outgoing reservation. Music and lyric move together; the musical/vowel
anchor relationship does not change. If the combined unit cannot fit, it is
isolated under the oversized progress policy, with its complete mark visible.
Oversized items still advance once.

After system assignment, consecutive same-word syllables on different systems
produce one outgoing mark on the **source lyric's system**, after its music and
lyric right edges. A melisma can cross intermediate systems without repeated
marks; only the genuine later syllable creates continuation. No incoming mark or
true-word-end mark is generated. The original unbreakable oversized policy also
exposes any outgoing mark through canvas expansion; normal wrapping stays at
656 on the 720-unit logical canvas. Hyphens have measured occupied extents,
`text-anchor="middle"`, and their own pointer-inert, aria-hidden layer. They
never enter lyric text, accessible labels, document identity or history.

Missing/invalid/partial syllable or punctuation measurements disable composition,
reservations and marks together, retaining music-only placement until remeasurement.
Committed rendering and interaction still consume the same measured layout.

### Stage 9C intra-syllable spacing

[Accepted ADR 0026](adrs/0026-derived-intra-syllable-spacing.md) adds a separate
**6-unit minimum between complete measured ink bounds** for adjacent independent
neumes in the same non-null syllable span, as derived by ADR 0008's
ordered anchors. A single forward traversal carries the last ready anchor ID
from the existing index/measurement map into the layout input; no second
ownership authority or persistent field exists. Both-null lyricless membership
is ineligible. Complete text/hyphen measurement readiness is required; missing,
partial or invalid snapshots retain ordinary music-only placement.

A division or explicit clef between the pair blocks this new compaction. Written
accidentals do not categorically block it: they remain owned and placed according
to ADR 0021, while their complete measured ink participates in the same 6-unit
clearance. This includes an earlier-note placement rather than the later B
owner. Carried effective alteration without written ink has no spacing effect.
The bundled Kyrie XI motivates the refinement: its four _eleison_ melismas each
contain independently authored Scandicus and Climacus groups with written flats.
Existing same-word distinct-syllable eligibility is unchanged. In particular,
a melisma's last unanchored neume followed by the next syllable retains the
ordinary musical minimum, not the consecutive-anchor exception.

Spacing uses full modifier/accidental bounds and ADR 0025 left-edge normalization.
Internal neume contours, lyric/vowel/manual anchors and semantic identities stay
unchanged. The existing measured text clearances, outgoing reservations, exact
fit, oversized progress, custodes and whole-neume wrapping still apply. A long
syllable may span systems with one lyric and no internal hyphen; a genuine later
continuing syllable retains the existing source-system mark. New systems use
normal leading-clef spacing. Tight neighbors reuse the same midpoint hit clips
and shared committed-layout slots/previews described above. No connector or
fusion is added.

Checkpoint 9C-1 implements the pure classification/layout seam; checkpoint 9C-2
adds integrated browser verification. Final visual acceptance remains with the owner. The 6-unit
metric is an engineering starting point, not a universal historical constant.

## Committed layout and previews

`graphical-placement.ts` owns graphical fit, staff snapping, preferred neume
indices and ghost/caret layout against the committed snapshot. The existing
`layout-chant.ts` public API re-exports those functions and placement types.
Both modules consume shared staff metrics from `staff-metrics.ts`; placement
uses type-only imports for committed layout records. The combined music/lyric
wrapping walker lives in `horizontal-system-composition.ts`, score slot
geometry in `system-layout-assembly.ts`, and division-aware semantic slot
resolution remains in the interaction layer.

### Incremental note preview

During the Note entry lyric chooser, the score draws a dedicated candidate
outline using the current neume bounds and a separate caret from the score
slot immediately after the last entered group. Click and tap use clipped
neume hit targets. Keyboard browsing reveals the candidate's current system.
While choosing, the pitch ghost is hidden. After a lyric save, the regular
measured layout re-resolves the bookmarked slot and the score reveals it.

Note entry resolves an explicit slot or a stable active-group ID in the
committed layout. Preview evaluates the same command as placement using
temporary IDs and draws the complete approved figure through
`buildNeumeGeometry`, including its accidental inputs. The candidate overlay
is pointer-inert and keeps the existing score dimensions and hit regions.
An append de-emphasizes the active group's ink and retains its outline.
If the full candidate extends past the staff's margins, the overlay shifts
horizontally by the amount needed to fit while the group outline and semantic
caret retain their positions. Pitch, scale, and committed geometry are
unchanged. Accepted edits use normal whole-neume composition, so the committed location
can change as a group grows. A queued pointer point must still resolve to the
authorized staff and pitch before it can commit. The resolver can reuse the
displayed layout when it belongs to the current document snapshot.

Pointer moves that resolve to the same system, target, slot and snapped pitch
reuse the current preview. A change updates only the Note entry overlay and
guidance, with space reserved for rejection feedback so it does not push the
staff away from the pointer. The preview remains scoped to its displayed
layout and tool activation. Commits resolve the new event against the
authorized document independently of the cached preview.

### Layout pipeline ownership

`layoutChant` in `layout-chant.ts` is the only score layout pipeline.
Score-layout consumers (the editor, renderer, interaction resolvers and
graphical placement) import `layoutChant`, the `ChantLayout` result types and
the layout helpers from `layout-chant.ts`; the phase modules below are
internal to `src/editor/layout/`. Modules that need lower-level engraving
values intentionally import them from their owners (for example
`lyric-text-metrics.ts`, `system-vertical-layout.ts`, `neume-geometry.ts`,
`clef-geometry.ts` and `division-geometry.ts`). The pipeline reads as the
[ADR 0028](adrs/0028-compose-before-vertical-lyric-clearance.md) sequence:

1. **Prepare input** (`layout-chant.ts`): lyric alignments and the
   all-or-nothing measured `LyricRequirement` map, semantic score order split
   into boundary events and per-neume clefs, written accidentals grouped by
   neume, and one `GeometryInput` per neume. Since CN-3d the document stores
   kind-less note groups, and this step derives every figure once
   (`neumeFigure`), right after the score-order check. Since CN-5B-3 a
   group with no figure is laid out with a null figure. A malformed group
   (no notes, or a missing note) is an invariant violation, not input: it
   throws, with `Neume <id> at index <i> has no current figure (notes:
<ids>).` where layout meets it, and nothing is omitted silently
   ([domain model](domain-model.md#note-groups-cn-3)). Later phases receive
   the groups and their figures.
2. **Compose horizontally once** (`horizontal-system-composition.ts`,
   `composeSystemsHorizontally`): the single greedy walker owns system
   membership, every x position, ink spacing and compaction, lyric clearance,
   hyphen and custos reservations, clef/division events and oversized
   progress, in the canonical local frame. Its output, `PositionedSystem`, is
   not a second score model; nothing later revisits its decisions.
3. **Measure and stack** (`system-vertical-layout.ts`): `measureSystemVertical`
   and `stackSystems`, fed by `positionedMusicInk`.
4. **Rebuild and assemble** (`system-layout-assembly.ts`):
   `positionComposedSystem` translates each composed system to its resolved
   origin; `buildSystemLayout` adds the staff, leading clef and semantic IDs;
   `attachLyrics`, `addContinuationHyphens` and `clipCompactNeumeHitAreas`
   derive the lyric row and pointer ownership; `buildScoreSlots` derives
   insertion slots; `measureCanvas` derives the score-absolute viewBox.

Public result types live in `chant-layout-types.ts` so the phases share them
without importing the entry point; staff-frame helpers (`clefX`,
`staffLineSpacing`, `staffLineY`) live in `staff-metrics.ts`. The runtime
import graph is acyclic (the only cycle is the existing type-only import of
layout records by `graphical-placement.ts`): the entry point depends on the phases, assembly depends on
composition's records and constants, and neither phase imports
`layout-chant.ts`.

Where to change behavior:

| Question                                   | Owner                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------- |
| Why did this neume wrap?                   | `composeSystemsHorizontally` (`reservedRight`, `finishSystem`)            |
| Why is this syllable separated or compact? | `composeSystemsHorizontally` (`placeCandidate`)                           |
| Where is a hyphen drawn?                   | Reserved by the walker; drawn by `addContinuationHyphens`                 |
| Why did the lyric baseline or height move? | `measureSystemVertical` / `stackSystems` (`system-vertical-layout.ts`)    |
| Where are insertion slots calculated?      | `buildScoreSlots` (`system-layout-assembly.ts`)                           |
| What expands the canvas?                   | `measureCanvas` (`system-layout-assembly.ts`)                             |
| Which lyrics affect spacing at all?        | `prepareLyricMetrics` (`layout-chant.ts`): only a fully measured snapshot |

Committed layout copies semantic neume and note IDs into `NeumeLayout` and
`NoteLayout`. Rendering uses those IDs for React keys, selection, focus, and
data attributes. Coordinates remain derived and carry no authority back into
the semantic document.

Graphical previews reuse complete ID-free `NeumeGeometry` for a ghost on the
hovered staff, alongside caret coordinates for the semantic insertion
index. They share shape, snapped pitch and ink rendering with committed notation;
final spacing and system assignment are derived only after insertion. `ScoreSvg`
renders committed systems directly throughout hover, without hiding/replacing
ink or expanding its viewBox. The preview overlay contains no semantic IDs or
interactive controls. See [editor interactions](editor-interactions.md#graphical-placement-and-preview)
for input and lifecycle rules.

## Lyrics

Lyric syllables carry stable `startsAtNeumeId` anchors. Layout resolves each
anchor directly to its committed neume and emits one lyric on that system.
Later neumes in the span never repeat the text, including across system breaks.
Measured lyric advances and glyph bounds participate in the same placement and wrapping walk as music.

Current horizontal alignment rules are:

- Punctum: center of its sole note;
- Podatus: center of its first, lower note;
- Clivis: midpoint of its two nominal head centers (the conventional body span),
  independent of stem/contour overhangs or other ink bounds;
- Scandicus: center of its first, lowest note.
- Torculus, Climacus, and Porrectus: center of their first note.

Valid semantic documents contain only anchored, nonblank syllables in anchor
order. Layout preserves that order. Word boundaries are semantic metadata;
generated hyphens are derived decorations under the Stage 4C branch policy.

`ScoreSvg` renders each entire string with `textAnchor="middle"` at the
measured text midpoint supplied by layout. Stage 4A shifts that midpoint to
align the chosen vowel/segment to the musical anchor; see the measurement
contract below. Each lyric also exposes measured `left`/`right` occupied edges
(or null when unavailable), `boundaryBefore`, and `anchorX`; the enclosing system
provides its boundary; hyphens follow the Stage 4C branch policy. Every lyric
and hyphen of a system uses that system's `lyricBaselineY`.

## Rendering and accessibility

`ScoreSvg` renders each system's staff, clef, notation, and lyrics. It keeps
clef/neume/division paint ordering, the per-system music clip and ID-based
focus restoration. `NeumeControl` owns each committed neume's subtree (ink,
decorations, note controls and written accidentals). `LyricControl` owns each
engraved syllable's control and focus cue. `DivisionControl` owns each
committed division's SVG control, accessible label, and event handlers. See
the [module map](architecture.md#srceditorrendering) for this ownership. The
DOM is unchanged: a neume `<g>` is still a direct child of the system's
`score__system-music` group, and lyrics and hyphens remain siblings outside
that clip.
`NeumeInk` displays the same supplied ink for committed notation and previews;
preview opacity changes presentation only. Intended joined ink is painted as a
continuous filled contour; conventional disconnected components remain separate.
Vertical episemata alone use the owner-approved screen rasterization tolerance
specified in [Accepted ADR 0020](adrs/0020-vertical-episema-presence-and-derived-placement.md#narrow-screen-rasterization-qualification-to-adr-0007).
Their tagged rectangles retain canonical vector attributes and measured bounds;
a shared SVG adapter aligns horizontal pixel phase by at most half a physical
device pixel, also capped below the existing obstacle clearance. It skips unsafe
clip-edge/very small-scale shifts. Width/height, anchors, wrapping and hit geometry
remain unchanged, and print has no translation. All other ink follows the exact
shared geometry contract without snapping or crisp-edge hints.

Individual note selection adds a stroke-only contour overlay, including ribbon
regions for Porrectus.
A selected whole neume
receives an outline expanded from its raw bounds.

Notes are SVG groups with button roles, accessible names describing their
position within a neume, pressed state for individual selection, and shared
whole-neume keyboard instructions. During placement mode they are removed from
the tab order and pointer interaction and are marked disabled. Stacked Pes hit
padding is partitioned at the nominal inter-pitch y midpoint; adjacent Clivis
padding is partitioned at the shared x edge. Visible heads remain independently
clickable. At an exact shared boundary, the later semantic note's control owns
the boundary through SVG paint order. Focus feedback styles the actual target (polygonal when `hitShape` is supplied,
rectangular otherwise);
whole-neume feedback uses complete painted bounds. Scandicus partitions adjacent
first-note padding at the upper column's left edge and the upper pair at its
nominal y midpoint. Torculus partitions adjacent padding at shared x edges.
Wider intervals retain full horizontal padding to preserve visible head interiors;
these existing controls retain their rectangular targets.

Climacus partitions padded diamond targets with an oblique half-plane so that
visible tips remain owned by the correct semantic note. Porrectus partitions at
the right terminal column and the midpoint of its second/third nominal pitches;
its first target has fixed top y=−14 relative to the first pitch. New Climacus
and Porrectus targets explicitly use `pointer-events: fill`, preventing focus
strokes from enlarging ownership. During placement, target descendants also
receive `pointer-events: none` so explicit fill ownership cannot override the
disabled parent. Target shapes are aria-hidden, nonfocusable children of the
existing named note controls. Selection overlays remain hidden and pointer-free.
No separate rectangular focus outline is rendered for a path target. See
[drawing metrics](engraving-metrics.md) for exact ownership recipes.

The SVG has a title and generated description. The description totals systems,
neumes, notes, and rendered lyric syllables across the complete multi-system
layout. During placement, the root instead exposes the concise placement
name/description specified in [editor interactions](editor-interactions.md#focus).
Its local placement-context cue uses derived neume bounds without altering ink,
advance, or wrapping. Preview geometry and purely visual connectors, repeated clefs, hit targets, and
selection outlines are hidden from accessibility APIs where appropriate.

Pure helpers test the accessible strings. Actual browser focus, event
propagation, and visual behavior still require the manual checks described in
the [testing guide](testing.md).

Lyric selection uses a pale purple, stroke-free SVG rectangle behind the text,
inset two layout units from its measured occupied horizontal bounds (clamped
for very narrow text). It has no outward CSS outline and cannot add a vertical
border through an adjoining syllable. The background is pointer-inert and
aria-hidden; the text remains the sole focusable lyric control and retains its
ordinary ink and accessible pressed state. Until measurements arrive, the
selection summary and pressed state still identify selection without guessed
highlight width. Neume selection keeps its existing dashed outline.

A separate blue caret and “Keyboard focus” caption identify the focused lyric,
independently of selection. Both sit below the syllable in the lyric row's
35-unit bottom padding (`lyric-focus-cue.ts`): an upward triangle whose apex
is 2 units below the reserved 5-unit descent, and the 11-unit caption below
it. Musical ink always ends above the lyric row and lyric text within its
descent, so the cue overlaps neither (formerly the triangle sat 24–30 units
above the baseline and could cover a low note that expanded the system, such
as _Je_ in the bundled Salve Regina). Both cues leave musical geometry, lyric
spacing, wrapping and semantic history unchanged; no decorative clearance is
reserved beyond the ordinary bottom padding.

During lyric reassignment, each neume has a nonfocusable pointer rectangle with
the same rounded bounds and stroke extent as its seven-unit padded outline.
That rectangle owns all pointer input for its neume; constituent note targets
are pointer-inert until reassignment ends, while retaining keyboard focus.
The 33-unit inter-neume ink gap leaves these padded regions disjoint, including
stroke extents. Invalid/occupied regions use the same pointer routing but never
commit. Decorative captions remain pointer-inert. This changes neither normal
note hit geometry nor musical bounds, spacing or wrapping.

## Stage 4A measured vowel alignment

The document's explicit language selects conservative automatic rules in
`domain/lyric-alignment.ts`. Latin accepts one vowel (including y/æ/œ), or a
single ae/au/oe group, and excludes u after q. Greek accepts a single Greek
vowel or recognized pair after decomposing accents. English supports only a
single a/e/i/o/u enclosed by consonants; ambiguous spellings such as `read` or
`fire` center the whole syllable. Unspecified, incompatible scripts, punctuation,
and unrecognized/multiple nuclei also center the whole syllable. These are
spelling heuristics, not pronunciation inference or general syllabification.
Manual grapheme ranges always take precedence.

`layoutChant` optionally consumes a pure text-measurement callback with total
advance width, advance positions at grapheme boundaries, and optional painted
`inkBounds` relative to the advance start. It returns the
chosen segment, measurement status, width, offset and original musical anchor
with each lyric. The positioned x remains the whole text's midpoint, shifted
so the segment's advance center coincides with the existing `lyricAnchorX`.
Missing/nonfinite/inconsistent metrics deterministically retain whole-string
centering. Alignment uses typographic advances, not optical ink centroids.

The browser adapter measures hidden SVG text in an effect with the same
20-unit Georgia / Times New Roman / serif stack as visible lyrics. Measured text,
visible syllables and hyphens all use SVG `text-rendering="geometricPrecision"`.
This avoids Firefox's scale-dependent hinted ink boxes diverging from the hidden
measurements at narrow responsive sizes; no viewport-dependent spacing or
resize-driven layout cycle is introduced. It waits
for `document.fonts.ready` and refreshes after font loading, caching repeated
texts per measurement pass. Unicode grapheme indexes are converted to UTF-16
SVG substring lengths only in that adapter. Platform font substitution can
change measured geometry. `getBBox()` supplies glyph bounds, including serif
and italic overhangs outside typographic advances. The browser adapter encloses
these bounds with a half-layout-unit guard for scale-dependent SVG font hinting;
this precision allowance is much smaller than the word gap. The same union of
advance and guarded ink bounds drives adjacent clearance, system fit, first
left bearings and exceptional canvas expansion. Vowel/segment alignment still
uses only advances; it does not move toward an optical ink centroid. Pure
measurement providers omitting `inkBounds` retain advance-only extents.
Rendering keeps one interactive text control per
syllable, with unchanged baseline, accessible name and ID-based interaction.

Stage 4B extends the Stage 4A measurements into combined placement as described
above. The Stage 4C branch experiment derives conditional and outgoing hyphens
when safe musical geometry leaves continuing syllables visibly separated.

## Stage 5B divisions and score slots

Divisions are non-pitched layout items. `division-geometry.ts` builds thin bars
from staff lines: minima straddles the top line by half a space on each side;
minor spans the central two spaces; maior spans all four lines; finalis has two
full-height strokes six units apart. Strokes are 1.5 units wide. Occupied widths
are 1.5/7.5 units, with 16 units of clearance before and between divisions and
ordinary musical clearance after the last division. Padded targets remain
separate from musical ink and adjacent targets. Finalis is legal in mid-score.
These are provisional modern-square proportions, not publication-quality glyphs.
The [Gregorio separation-bar reference](https://gregorio-project.github.io/gabc/#separation-bars)
and [worked score tutorial](https://gregorio-project.github.io/tutorial/tutorial-gabc-01.html)
inform the forms, without adding rhythmic interpretation.

The same measured walker reserves each neume's following division run before
wrapping. A normally fitting phrase ending moves its neume and bars together;
maior/finalis never force a break. Authored leading bars and division-only scores
are legal. An unusually long division run that cannot fit with a neume on an
empty normal system splits with bounded progress; its remaining bars can begin
subsequent systems. This exceptional punctuation arrangement has no manual-break
or semantic significance. Division positions and reservations clear both the
preceding neume's ink and its active syllable's measured right edge, including
within a melisma. Incoming anchored lyrics clear the preceding division's right
edge as well as earlier lyric edges, for both word and continuation boundaries.
These constraints participate in the same candidate build and wrapping decision.
A source unit may use available left room to fit its complete lyric/bar reservation.

For a genuinely oversized measured syllable, the isolated source unit retains its
following bars after the text. Its derived visual staff and exceptional canvas
extend far enough to expose those bars and their insertion slots. The logical
normal wrapping width remains 656: later neumes still start fresh normal systems
rather than filling the exceptionally long visual staff. No semantic anchor or
post-render translation changes. Empty music still has a deterministic system
and slot.

Each system exposes stable-ID divisions and explicit slots in semantic score
order, including before/between/after adjacent bars. Slot x coordinates come from
occupied neighboring bounds and remain within the staff placement region.
Carets beside divisions sit eight units from the bar ink. Pointer intervals
split at item midpoints, independently of caret distance; a long lyric-induced
gap cannot make a point immediately left of a bar choose its after slot.
Pointer intent chooses a displayed slot; the caret and commit carry that exact
`ScoreInsertionBoundary`. Existing numeric indexes remain compatibility data for
neume-only helpers, not the runtime choice of a division side. Previews are local
and inert, and do not reflow committed music. The reducer rederives current slots
for rapid clicks with the immutable displayed font measurement snapshot.

Under [Accepted ADR 0013](adrs/0013-divisions-interrupt-word-compaction.md), an
intervening division blocks same-word anchor compaction. Semantic word boundaries,
text and anchors never change. Divisions within one syllable's melisma introduce
no syllable or hyphen. Between continuing syllables, the existing measured
joining threshold still decides whether a hyphen is needed; punctuation alone
does not force it. Same-system marks use measured free space after intervening
bars; outgoing marks reserve room after occupied music, lyrics and divisions.
True word boundaries still receive clearance without continuation marks.

## Initial clef engraving (Stage 6A)

`buildClefGeometry` derives a shared curved C/do body and an F/fa-specific attachment, exact occupied bounds
and separately padded hit bounds, scaled from `staffStep`. Both C/do and F/fa
support lines 1–4. The y anchor is the reference line; automatic repetitions use
the effective incoming value, including the empty-score initial clef. Geometry contains no
semantic IDs or DOM/font dependencies. The first copy uses `ClefControl`;
decorative subsequent copies are aria-hidden, pointer-inert paths. The score summary names
the initial type/line and the authored clef-change sequence. See [drawing metrics](engraving-metrics.md#clefs-stage-6a)
for the contours and reference sources.

Clefs occupy the existing leading region at x=100, separated from the normal
first-neume anchor at x=150. Leftward fitting of a first source unit for an
outgoing lyric/bar reservation retains the ordinary 33-unit musical clearance
from the larger clef right extent. The ordinary leading ink gap is 38.6 units
for C and 36.2 for F. Reclaiming the previous oversized gap changes available
system capacity; normal inter-neume minima and lyric composition rules are unchanged.
Melody-preserving edits change note heights before layout.
The existing fixed vertical system spacing and absent neume ledger lines still limit
extreme pitches; this stage adds no vertical collision or pagination engine.

## Measured clef events and custodes (Stage 6B)

The horizontal walker (`composeSystemsHorizontally`) consumes mixed boundary events from
`deriveScoreOrder`, carrying the effective clef through semantic placement.
`ClefChangeLayout` retains the authored ID; `leadingClefChangeId` identifies a
continuation system whose first semantic item supplies its leading clef at x=100.
Only that first authored clef substitutes for the decorative repetition; every
subsequent change remains visible. A leading division keeps the incoming
repetition and its own place before later clefs. The first system always retains
the required initial clef.

The walker measures approved C/F geometry and pure `custos-geometry.ts` paths,
reserves their widths before wrapping, and uses their bounds for incoming lyric,
outgoing hyphen and insertion-slot clearance. Divisions preceding a clef can stay
on the preceding system when they fit. Mixed oversized runs split after bounded
progress without dropping events. Custodes may expose exceptional canvas overflow
with an oversized source unit, following existing scrolling policy.

A mid-staff guide anticipates the next committed note under the outgoing clef;
a system-end guide uses that system's effective outgoing clef, even across an
authored opening change. Pitch follows ADR 0015's offset formula. No-note tails,
redundant offsets and per-unused-clef guide duplication are suppressed. A break
replaces any mid-staff guide for the same pending note with one outgoing guide.
Guide geometry is noninteractive and never semantic/history data.

The guide's small rising head and shaft were inspected against the introductory
[Liber Usualis p. xviii](https://gregobase.selapa.net/sources/3/17.png).
This supports its appearance and anticipatory meaning, not the editor's particular
wrapping policy or universal historical proportions. Approved C/F contours are
unchanged. Clefs do not categorically block same-word compaction: measured event
ink supplies clearance, while ADR 0013 remains the division-only exception.
Lyrics, word boundaries and hyphen rules retain their existing semantics.

Oversized staff extension includes division, authored-clef and custos bounds,
and a long group's contained ink (CN-5B-3, `containedInkRight`);
the exceptional canvas includes the full extended staff. The same extended
region is used for pointer hit testing, keeping slots beyond normal x=656 reachable.
Caret positions keep their four-unit caps plus clearance outside custos bounds,
without changing the semantic slot or its pointer interval.

If a boundary run wraps before a division, its outgoing guide already anticipates
the pending next note; a later clef on the new staff does not add a second guide.
When a mid-staff guide is replaced at a later break, the walker rebuilds following
boundary glyphs without its reserved advance before finalizing that system.
This reclaims spacing within authoritative measured layout; no renderer-side
translation or new placement engine is involved.

## Graphical clef preview and edit overlay

`interaction/resolve-graphical-clef-placement.ts` shares measured `ScoreSlotLayout`
geometry and approved `buildClefGeometry` paths between hover and click. It snaps
only inside the existing staff hit band, uses the selected slot's caret, and
keeps the full ghost inside normal or extended staff bounds. The pointer does
not manufacture a semantic index or prospective score. Keyboard placement looks
up the same stable boundary in the current layout and prefers its continuation
copy at a shared system edge.

Safe existing-clef draft overlays are also pure geometry from that module. They
use the committed glyph's x anchor and draft reference line, and are omitted if
they would overlap other committed music/guide ink or leave the staff. They do
not alter canonical layout, hit identities, interpreted pitches or derived
custodes until Apply. Both placement and edit overlays are aria-hidden and
pointer-inert. Approved C/F contours and measured wrapping are unchanged.

## Ledger lines

`src/editor/layout/ledger-lines.ts` owns the one ledger rule for custodes and
neumes: the four staff lines are at positions 0/2/4/6; adjacent outside spaces
-1/7 need none; more distant pitches acquire short rules at -2/-4/… or
8/10/… through the last line at or inside the pitch, so a line note and the
outer space beyond it share the same count. Every run is a compact
`LedgerRun` (`x1`, `x2`, first/last stroke centre, `count`); nothing
allocates an array, path command, loop iteration or DOM element per level,
so arbitrarily distant safe pitches stay bounded. Metrics (1.5-unit
thickness, 3-unit overhang, 24-unit spacing) are in
[drawing metrics](engraving-metrics.md#ledger-lines-stage-11a).

### Custodes

Rules share the guide's horizontal allocation and staff lattice without moving
its pitch. They are rendered behind the unchanged glyph, pointer-inert and
nonsemantic. Stage 11A moved the counting into the shared module without
changing custos output.

Guide bounds and measured reservation include rule thickness and overhang.
Outgoing reservation and reclaimed mid-staff guide spacing use the actual width;
ledger-free guides retain their previous reservation. Existing staff extension,
lyric/hyphen/caret clearance and horizontal canvas logic consume those bounds.
The canvas also includes guide ink above/below its normal extent using a derived
Y origin, without moving staff/system coordinates or adding a vertical collision
engine; since Stage 11A that growth is bounded like all musical ink (see
[canvas containment](#canvas-containment-and-extreme-pitches-owner-accepted)). See the [Gregorio comparison and
verification](verification/mid-score-clefs/custos-ledgers.md) for source, dimensions,
actual examples and remaining silhouette differences.

### Neumes (Stage 11A)

Neume ledgers are derived engraving, never authored: no IDs, document edits,
selection, lyric boundaries, schema change or pitch restriction.
`buildNeumeGeometry` derives them from each constituent's nominal staff
position and **pitch-bearing column** after the authored body recipe is built
and before rhythmic signs and accidentals resolve. The column is the
constituent's head contour (12-unit squares, 14-unit diamonds, narrower reduced
liquescent terminals); a selection region wider than a diamond is shared
Porrectus-family ribbon ink, whose endpoint uses the nominal 12-unit cell
about its anchor, never the whole ribbon, stem or connector.

Within one neume each staff side is partitioned into bands at the
constituents' distinct depths. In a band the contributing columns are
constant; their overhung intervals are unioned only when they overlap or
touch, and emitted as runs; an identical interval in the next band extends
the same run. Stacked heads therefore share one run, touching repeated-note
overhangs form one stroke, and a positive gap (between disconnected
components, a Porrectus ribbon's endpoints, or two neumes) is never bridged.
The run count is bounded by the constituent count.

`NeumeGeometry.ledgers` keeps runs separate from `ink` so that collision
queries stay analytic: `ledgerStrokesNear`/`ledgerStrokesInBand` return only
the strokes level with a sign, never the whole run envelope. Complete `bounds`
and `advanceX` include the runs, so spacing, compaction, wrapping, fit checks,
whole-neume and range selection outlines and the Stage 11B vertical
measurement all consume them. Horizontal and vertical episemata and mora treat
strokes as obstacles with the ordinary 2-unit ink clearance; their columns
and edges are still seeded from body ink, so a ledger alone does not move a
mark that was already clear. Note-attached accidentals clear level strokes
with their ordinary 3/4-unit spacing; a prefix accidental keeps its 20-unit
advance to the ledger's left edge. Geometry needing no ledger is returned
unchanged and has no `ledgers` field.

`leftX` remains the complete left ink edge. When a ledger overhangs the
first head, the body is rebuilt 3 units right inside its box (one-pass,
exact), so every rebuild-at-`bounds.x` consumer keeps its contract. Note
anchors, lyric anchors, head contours and hit targets translate rigidly with
the body; their relative geometry never changes. The first neume of a system
can therefore start its head 3 units right of `firstNeumeCenterX`.

`NeumeInk` paints the runs (`.score__ledgers`, one rect per run with a tiled
`userSpaceOnUse` pattern for several levels and a per-instance `useId`)
before the body, aria-hidden and pointer-inert, in the score colour.
Committed notation and placement ghosts share the same geometry and
component; the ghost's white halo applies to body ink only. Palette icons
call `buildNeumeBodyGeometry` (the explicit staffless option) and never draw
ledgers.

The ghost keeps its first head on the pointer using the measured offset of
that head from the complete box, rather than the head half-width alone;
pointer entry (first pitch -1..7) is unchanged, while default multi-note
figures extending beyond the staff show their ledgers.

Stage 11A kept fixed system height, staff origins, lyric baseline and gaps,
growing only the outer canvas. Stage 11B replaces that with
[measured system frames](#dynamic-vertical-system-layout-stage-11b): every
neume's complete bounds (signs, authored forms, off-staff ink and ledgers),
custos, clef and division determine its system's height, staff origin and
lyric baseline; ordinary in-staff systems keep the 11A geometry exactly.

#### Canvas containment and extreme pitches (owner-accepted)

A rendering safeguard, not a semantic pitch restriction or engraving rule:
all musical ink (plain, marked and authored-form neumes, accidentals,
ledgers, custodes, clef changes and extended staff lines) is reserved and
painted at most `offStaffCanvasMargin` = 1,200 units (50 ledger levels)
beyond its canonical 220-unit system vertically (Stage 11B: the canonical
maximum band `canonicalMusicBand`, translated with the system; the system's
measured box contains everything measured inside it), and grows the outer canvas
at most that far beyond the text-derived extent horizontally: the 720-unit score width, widened by any oversized lyric text
([ADR 0010](adrs/0010-derive-wrapping-from-music-and-lyric-geometry.md)
overflow). There is no marked/unmarked distinction. Lyric text extents stay
uncapped, so genuinely oversized text and the music and hyphens it displaces
keep their canvas and horizontal scrolling. Continuation hyphens share the
musical limit: an outgoing hyphen follows its system's musical ink, so one
displaced after an extreme-width ribbon is musical displacement, not text
overflow. Allowed pitches, the native v10 format, effective
pitches, history and clipboard are unchanged. Stage 11B measures vertical
extents only after clamping them to this band, so a distant pitch cannot
allocate an arbitrarily tall system (at most about 2,700 units).

**Length-aware horizontal extent (CN-5B-3).** A system's horizontal
extent before the margin is the text-derived extent, widened to the
contained ink of its groups (`containedInkRight`, 64 units per note;
see the CN-5B-3 long groups under
[neume geometry](#neume-geometry)). A long group's ordinary ink is
therefore drawn whole, while extreme intervals still grow the canvas by
an amount linear in the note count and independent of pitch. No named
figure reaches past the score width with it, so existing documents keep
their canvases exactly.

What is clipped:

- Ink beyond the margin is clipped by its system's resolved `musicBand` (an
  SVG `clipPath` on the system's musical group, which also clips pointer
  regions; see [containment](#system-containment-stage-11b)) and is not
  visible:
  note heads, signs and accidentals at a distant pitch, the far part of a
  stem or ribbon reaching it, and ledger levels beyond the margin. A
  Porrectus-family ribbon's width follows its interval, so one reaching a
  distant pitch also pushes its later notes, its system's following neumes
  or custos, and an outgoing continuation hyphen beyond the right edge (the
  hyphen keeps its derived position and is clipped).
- Painted elements derived from extents are limited to their system's
  resolved `musicBand` plus one ledger space (`render-band.ts`; elements
  drawn outside the clip, such as the range rectangle, clamp to the band
  itself): each ledger run (neume or custos) paints
  only its strokes inside that window, as an exact sub-run anchored on the
  run's end nearest the staff (`visibleLedgerRun`), so the strokes stay on
  the staff grid even where the far end's coordinate is not exactly
  representable; selection, range, placement-context, lyric-move and
  ownership-clip rectangles are limited the same way. Without this, a
  ~10^17-unit tiled rect painted inconsistently (Firefox dropped it;
  Chromium drew it).
- Derived geometry is never clipped: `LedgerRun`s keep their full count
  (`data-ledger-count`; a limited painted element adds
  `data-painted-ledger-count`), bounds, spacing, wrapping and collision
  queries use the complete ink.
- Body ink (paths and rects) is painted unchanged and clipped by the system's
  band; Chromium and Firefox render a stem or ribbon reaching a
  safe-integer pitch identically.

What remains supported: importing, displaying, selecting (pointer and
keyboard), transposing, undoing and exporting such a score, with every pitch
preserved exactly. A distant note's own hit target lies outside its band,
so it is reached by keyboard; later notes stay pointer-editable. Arbitrarily distant safe-integer coordinates
are not otherwise rendered faithfully: floating-point precision there is
coarser than a staff step, ledger fields from neighbouring systems overlap,
and nothing beyond the margin is visible. Within the margin, such ink is
complete.

Collisions between low notes or ledgers and the lyric row, and between
adjacent systems, are resolved by
[Stage 11B](#dynamic-vertical-system-layout-stage-11b) within the band.

## Dynamic vertical system layout (Stage 11B)

[ADR 0028](adrs/0028-compose-before-vertical-lyric-clearance.md) separates
three phases; no later phase changes an earlier one:

1. **Compose** (`composeSystemsHorizontally` in
   `horizontal-system-composition.ts`) in one canonical
   system-local frame: system top 0, bottom staff line at
   `firstSystemBottomStaffY` (124). Horizontal composition, wrapping,
   compaction, custodes, divisions and clefs never read the vertical origin;
   musical geometry no longer receives any lyric rectangle.
2. **Measure** (`measureSystemVertical` in `system-vertical-layout.ts`, pure)
   each composed system's complete renderable musical ink in that frame:
   staff, leading clef, clef changes, divisions, custodes and every neume's
   complete bounds (body, ledger runs, rhythmic signs, accidentals). Pointer
   padding, outlines and placement ghosts are not ink. Ink extents are first
   clamped to the canonical band `[-1200, 220 + 1200]`.
3. **Position** (`stackSystems`): systems stack from y = 0 with the 24-unit
   gap; `positionComposedSystem` (`system-layout-assembly.ts`) then translates each composed system
   independently by rebuilding every neume, sign, custos, clef change and
   division through its own builder at its composed left edge (the
   rebuild-at-`bounds.x` contract) and the system's resolved `bottomStaffY`.
   The walker never runs again, so membership, order and every horizontal
   decision are fixed by construction; slots, hyphens and hit clips are then
   derived once from the translated geometry. A system already at the
   canonical origin is reused unchanged. Builders are origin-independent in
   x: every group of every bundled example rebuilt at the canonical origin has
   identical x geometry (tested). At safe-integer coordinates, floating-point
   rounding of a translated y may change an internal collision decision
   (a sign's column); this can alter that group's internal x but never
   membership, consistent with the extreme-coordinate policy below.

Formulas (canonical frame, units; `music` is the clamped ink extent):

| Quantity                   | Value                                                               |
| -------------------------- | ------------------------------------------------------------------- |
| Lyric band                 | ascent 20, descent 5 (`lyricAscent`, `lyricDescent`)                |
| Music-to-lyric clearance   | 3 (`musicToLyricClearance`)                                         |
| Music padding (top/bottom) | 12 (`systemMusicPadding`)                                           |
| Top expansion              | `max(0, 12 - music.top)`; staff, ink and lyrics move down together  |
| Lyric baseline (local)     | `max(180, music.bottom + 3 + 20)`                                   |
| System bottom (local)      | `max(220, music.bottom + 12, lyrics ? baseline + 5 + 35 : 0)`       |
| Height                     | top expansion + system bottom                                       |
| Next system y              | `y + height + 24`                                                   |
| `bottomStaffY`             | `y + topExpansion + 124`                                            |
| `musicBand` (resolved)     | `[-1200, 1420]` translated by `y + topExpansion`, ∩ `[y, y+height]` |

Ordinary systems (ink within 12..157 locally) keep height 220, baseline 180
and staff origin 124 exactly. A system has lyrics when any syllable's anchor
neume is on it, measured or provisional, so unmeasured fonts stay vertically
safe; a lyricless system adds no lyric row but keeps the minimum height. All
lyrics and hyphens on a system share its `lyricBaselineY`. The 20/5 band
is a fixed reservation, not a per-glyph measurement. It was checked only
against the face the lyric stack resolves to in the available Linux
Chromium and Firefox (Liberation Serif, via the `Times New Roman` alias;
Georgia is not installed there): accented Latin capitals 19 units of ascent,
descenders 5 units of descent, a zero-unit descent margin. Real Georgia and
Times New Roman on macOS or Windows were not measured
([record](verification/dynamic-vertical-layout/README.md#lyric-font-evidence)).

### System containment (Stage 11B)

Two bands are distinct. `canonicalMusicBand` (`[-1200, 1420]` in the local
frame) is the canonical **maximum** rendering band: measurement clamps ink to
it, so no system grows beyond about 2,700 units. A system's resolved
`musicBand` is that band translated to the system's origin and intersected
with the system's own box `[y, y + height]`:

- For every ordinary or moderately expanded system it equals the box; only a
  system whose ink reaches the canonical limit has a band inside its 12-unit
  padding.
- Measured musical ink lies at least 12 units inside the box. Rendered
  pointer regions (note, sign, accidental, clef and division targets),
  whole-neume outlines, placement-context and lyric-move rectangles extend at
  most 8.5 units beyond ink, and the range rectangle 4, so for unclipped
  music they are complete inside the band; lyric-move captions are lowered
  when needed (`moveCaptionBaseline`) so their em box stays inside it.
- The system's musical group is clipped to the band, and the range rectangle
  (drawn outside that group) is clamped to it. Adjacent bands are therefore
  separated by at least the 24-unit gap: no painted or pointer-targetable
  part of one system, including a clipped distant target, reaches another.
  Lyrics, hyphens and the lyric focus cue are outside the clip and inside the
  box by construction.
- The pointer-following placement ghost and remote-insertion caption are
  transient, `pointer-events: none` and unclipped.

Tests: `system-vertical-layout.test.ts` (containment of body, accidental and
ledger ink in neume bounds; overlays and pointer regions in the band; band
inside the box; a pure model of clipped note targeting) and the
`dynamic-vertical-layout` driver's extreme-system section (real hit testing
and overlays in Chromium and Firefox).

Consumers use the resolved frame, never fixed arithmetic: system hit testing
uses actual `y`/`height` (points in the 24-unit gap belong to no system, as
before), pitch snapping and clef placement use each system's staff lines,
the floating lyric entry sits 24 units above `lyricBaselineY`, the remote
placement caption 12 units above the system bottom, and `ScoreSvg` clips each
system's musical group to its resolved `musicBand`. Graphical neume and clef
placement read the system's `bottomStaffY`. `systemVerticalAdvance` (exported
for tests of ordinary layouts) describes only the ordinary unexpanded
advance; `firstSystemBottomStaffY` and `canonicalLyricBaselineY` are the
canonical-frame origin and baseline that composition and measurement use.

## Rhythmic sign geometry (Stage 8A)

`buildNeumeGeometry` consumes note modifiers after constructing the approved
unmodified glyph. `note-modifiers.ts` derives independent episemata and
conventional single/paired mora signs without changing heads or lyric anchors.
The collision search reserves episema ink before resolving mora columns.
All signs participate in ink bounds, advances, wrapping and per-note focus/reveal
bounds. Final-pair dots are resolved together, retaining each affected note's
bounds; never infer a two-dot count on one note. Contextual line/space and
Clivis first-single rules are specified in [engraving metrics](engraving-metrics.md).
See [ADR 0018](adrs/0018-conventional-mora-patterns.md).

Unmodified geometry remains unchanged. New-neume previews have unmarked notes
and use the same builder; slot reservations consume complete committed sign
bounds. Both rhythmic signs remain inert ink with stable note targets; neume
outlines include all signs. Episemata remain separate when joining would be
ambiguous, with no across-neume bridge. The canvas includes complete vertical
ink, but fixed system/lyric spacing and absent neume ledger lines remain
limitations: extreme pitches can still overlap lyrics or another system. No
vertical collision engine is added.

## Authored form geometry (Stage 8B)

`buildNeumeGeometry` accepts note appearance (optional form and rhythmic signs).
`neumes/authored-forms.ts` derives original form ink before the existing modifier
pass; resolution chooses that ink and applies the authored-form guards
(ADR 0030). Unmarked inputs still use the unchanged approved builders. The builder’s left
input must equal its left ink edge: lyric-clearance and system-fit adjustments
rebuild from measured `bounds.x`. The neutral diamond therefore uses a positive
14-unit cell with its own 7-unit note/lyric centre, rather than a negative bearing. Previews and
commits supply the same appearance; bounds, advance, lyric anchoring, wrapping,
selection and focus all consume shared geometry. Unsupported forms throw rather
than silently drawing a square.

Quilismatic Scandicus traces one connected three-pitch silhouette based on the
owner-selected traditional Liber Usualis example. Both rising joins are derived
from kind/form/pitches, with no saved fusion flag. Three stable semantic notes
keep their nominal pitch anchors and individual head selection contours. Targets
partition the first versus upper column horizontally and the upper pair vertically,
including exposed connecting shafts. Standalone Virga uses the approved Climacus
head/queue proportions, while neutral Inclinatum is a separate upright diamond.
See [metrics](engraving-metrics.md) and [comparison/verification](verification/note-shapes/implementation.md).

Complete authored ink also participates in vertical canvas extents. Fixed system
and lyric spacing, absent ordinary-note ledgers, and extreme-pitch vertical
collisions remain existing limitations; this stage adds no vertical collision engine.

## Vertical episema geometry (Stage 8C)

`addNoteModifiers` derives vertical ticks after the existing horizontal episema
and mora passes, keeping their ink exactly stable. It uses bounded local
candidates, head/shaft collision partitions and staff/sign clearance. A tick
cannot cross a fellow constituent in the same vertical column. All tick ink
enters the existing measured bounds, advance, per-note modifier bounds, canvas
and wrapping pipeline; rendering adds no positioning policy. Head silhouettes,
hit targets and musical/lyric anchors remain unchanged. The builder's left-edge
contract still holds.

The collision partitions come from the resolved construction
(`layout/engraving/construction-obstacles.ts`, ADR 0030). They are every head,
then the shafts of each part in part order, with a later part's junction before
its part. A part owns its own joins. A left stem that begins the neume runs to
the bottom of the neume's ink. A later part's left stem belongs to its
junction: `flexus-column` gives the Clivis stem at its stem length, and
`resupinus-stem` gives the Porrectus stem down to the Punctum.
`scandicus-adjacent-pes` keeps a Punctum-to-Podatus join. The other junctions
join nothing. The partitions are conservative stand-ins, not painted ink.
Mora rows, the Clivis first-note rule and the left-of-ink fallback stay keyed
by kind. A group with no figure keys them by part (see figure-optional
layout above). [Metrics](engraving-metrics.md#vertical-episema-stage-8c)
own the recipe, and [comparisons](verification/vertical-episemata/README.md)
distinguish Gregorio/Solesmes reference observations from project choices.
New-neume ghosts remain unmarked and share the same appearance-aware builder.

## Written accidental geometry (Stage 8D)

`accidental-geometry.ts` adds ID-free sign specifications to shared neume geometry.
Default signs reserve a prefix before the entire owner; explicit signs belong to
the placement neume. Height uses owner B degree minus the clef offset at that
location. Measured ink, advance and hit bounds include each sign and lyric
clearance. Musical/lyric anchors and existing unsigned silhouettes are preserved.
Wrapping keeps each placement group and its signs together, without making the
span to the owner indivisible. Oversized groups retain forward progress.

SVG renders independent selectable glyphs after note controls, with hit regions
partitioned against neighboring ink and clipped to group ownership. It consumes
layout geometry rather than resolving musical effect. Screen and print use the
same paths. See [comparison evidence](verification/b-accidentals/implementation.md)
and [metrics](engraving-metrics.md).

Committed `AccidentalLayout` records pair each semantic ID with its geometry and
structured owner/placement note contexts. Layout groups written signs once by
placement neume; rendering constructs accessible labels in
`accidental-accessible-label.ts`. `NeumeGeometry.ink` remains the complete measured
ink collection for bounds, spacing, wrapping and print. Optional `bodyInk`
explicitly excludes independently rendered signs; SVG draws that body plus each
accidental record, without object-identity filtering or parallel metadata arrays.

Signs clear other musical ink only
([ADR 0028](adrs/0028-compose-before-vertical-lyric-clearance.md), qualifying
ADR 0021's lyric requirement): the former lyric-rectangle exclusion in sign
placement, the shift of accidental-bearing groups past a preceding lyric and
the sign reservations for lyrics and continuation hyphens are removed. A low
sign keeps its music-only position, the shared lyric row moves below it
vertically, and whether a continuation separates (and where its hyphen is
centred) depends only on the text gap, music and structural boundaries.
Low-sign cases can therefore be more compact horizontally, join where they
formerly separated, or wrap later; ordinary cases are unchanged. High signs
add room above the staff in their own system.

## Repeated square heads (Stage 9A)

Bistropha and Tristropha use the original 12-unit Punctum heads at 18-unit
horizontal origins (6-unit clear gaps), without connectors. Each head is a
Punctum part joined by the `repeated-head` junction, which assigns every head,
the first included, its 18-unit pointer band (ADR 0030); horizontal/vertical
episemata and B signs
use the existing measured passes. The lyric anchor is the group's horizontal
center. Adjacent note hit columns meet without overlap, preserving separate
constituent ownership. Complete neumes stay together during wrapping. Palette
family icons and pointer ghosts consume the same geometry. Existing neume
metrics and intra-syllable spacing policies are unchanged. See the
[reference and verification record](verification/repeated-note-neumes/README.md).

## Pes subpunctis (Stage 9B-1)

The construction is the approved Podatus (unchanged) followed by detached
descending diamonds, joined by the `subpunctis-tail` junction (ADR 0030). There is no apex virga stem, duplicated apex or
connector to the diamonds. The diamond tail is shared with Climacus through
`neumes/diamonds.ts`: the diamond outline, the apex-to-first-diamond spacing
plateau (18/24/30 by interval 1/2/≥3) and diamond-to-diamond plateau
(10.5/19.5/27) are the approved Climacus values, now measured from the Podatus
column. Extracting the helper left Climacus output byte-identical (verified
against a recorded baseline of 4,000 marked and unmarked cases). The printed
and Gregorio references show the same tight first diamond and wider gaps on
skips, so no separate pes-to-diamond rule was introduced.

Pointer ownership: the Podatus head targets are clipped at the same vertical
cut Climacus uses (halfway between the column's right edge and the first
diamond's left point); each diamond region is clipped to that cut and to
half-planes between consecutive diamonds, so all regions are pairwise
disjoint. Vertical-episema obstacles include only the Podatus join. Rhythmic
signs, accidentals, lyrics (anchored on the first Podatus note), ghosts,
palette icons, advance and whole-neume wrapping consume the same geometry. See
the [reference and verification record](verification/pes-subpunctis/README.md).

## Extended Scandicus and Climacus (Stage 9B-2)

Three-note Scandicus (ordinary and authored quilismatic) and Climacus output is
byte-identical to the previous recipes. This was verified against a recorded
master baseline of 119,808 cases: pitches −4..8, intervals 1–4, every mora
scope and every horizontal × vertical episema mask.

- **Climacus (four/five notes):** `neumes/climacus.ts` passes every
  constituent after the virga to the shared `descendingDiamondCenters` /
  `buildDiamondTail` helpers, so later diamonds use the approved
  interval-sensitive plateaus and oblique pointer partitions. No connector,
  duplicate virga or new spacing rule is added.
- **Scandicus (four/five notes), owner-approved initial profile:**
  the staircase of Mocquereau p. 152, Fig. 34, drawn part by part with the
  `staircase-column` junction (ADR 0030). Four notes are Pes + Pes; five are
  Pes + Punctum + Pes (`extendedScandicusElements`, owned by resolution in
  `layout/engraving/extended-scandicus-partition.ts`). Each element is the unchanged approved
  Podatus or Punctum in a successive 12-unit column. Elements are not joined
  to each other, and the same grouping is applied to every interval
  combination. This is the chosen initial deterministic profile, not a claim
  that all historical extended Scandicus figures use this construction;
  Gregorio's default partition (Punctum first) remains a documented
  alternative. It is not a chain of three-note Scandicus glyphs and adds no
  connector.
- **Final mora:** a single trailing dot uses the existing single-sign rules:
  right of the final head in its row (Climacus below-row preference as before).
- **Pointer regions:** the Scandicus regions are clipped at the shared column
  edges, and within each Podatus they keep its nominal pitch split. All
  regions stay pairwise disjoint.
- **Vertical-episema obstacles:** these include only each staircase Podatus
  join, not a shaft between every rising pair.
- **Shared consumers:** lyrics (anchored on the first note), signs,
  accidentals, ghosts, palette icons, advance and whole-group wrapping all use
  the same geometry.
- **Existing limitations:** neume ledger lines remain absent for every kind,
  including the low and high notes of longer groups. Ledger-line support is
  separate follow-up work.

See the [verification record](verification/extended-scandicus-climacus/README.md).

## Compound directional neumes (Stage 9B-3)

These are the owner-approved Roman/Solesmes profiles
([ADR 0025](adrs/0025-compound-directional-four-note-neumes.md)). Torculus
resupinus, Scandicus flexus and Climacus resupinus are composites drawn part
by part with the `resupinus-stem`, `flexus-column` and `resupinus-gap`
junctions; Porrectus flexus is a specialized construction drawn by
`neumes/compound-directional.ts` (ADR 0030). Each kind uses one deterministic
construction for every interval:

- **Torculus resupinus:** the approved Punctum, then the Porrectus in the
  next 12-unit column. The Porrectus left stem starts at the Punctum's right
  edge. Its extent (`leftStemBottom`) is derived from the actual first rise:
  it ends at the Punctum's underside whether the third note lies above, at or
  below the first. The ribbon may pass lower than the Punctum. Without the
  parameter `buildPorrectus` is the unchanged approved recipe.
- **Porrectus flexus:** the unchanged Porrectus. A 1.5-unit join on the
  terminal's right edge descends to a fourth head placed as the approved
  Clivis second head: abutting for a step, overlapping the stem for a skip.
- **Scandicus flexus:** the approved Podatus, then the approved Clivis in the
  next column (`clivisStemLength` is shared, not duplicated).
- **Climacus resupinus:** the unchanged three-note Climacus, then a detached
  Punctum 6 units after the last diamond's ink. There is no connector.

The other rules are shared with earlier stages:

- **Pointer regions:** cut at the element boundaries (Punctum/stroke,
  Pes/Clivis, Porrectus/fourth head, last diamond/Punctum). Every constituent,
  including both ends of each stroke, has its own region.
- **Final mora:** uses the single-sign rules. The Torculus resupinus dot
  starts right of the ink, as for Porrectus.
- **Vertical-episema obstacles:** follow each kind's actual joins.
- **Crowded compound columns** (an owner-reviewed derived-placement
  extension, not a Gate A–C decision): if no ordinary candidate fits, and
  only for these four kinds or five-note Scandicus, a vertical tick may sit
  left of the note heads. Every placement the ordinary rule finds is
  unchanged.
- **Left-edge invariant:** the `leftX` passed to `buildNeumeGeometry` is the
  group's left ink edge for every layout consumer. Compaction, spacing and
  reflow rebuild at `bounds.x + shift`. Whenever signs extend left of the
  origin (prefix accidentals, or this fallback), the builder translates the
  group once by the overhang. Previously this applied only when accidentals
  were present; the same normalization now handles crowded five-note Scandicus.
- **Shared consumers:** lyrics (first note), signs, accidentals, ghosts,
  palette icons, advance and whole-group wrapping.

At Stage 9B-3 completion, all previous kinds remained byte-identical to the Maintenance C master
(`5c24857`). This was verified over 194,830 cases with the committed
`existing-geometry-baseline.mjs`, since relocated and generalized as
[`scripts/verification/geometry-baseline.mjs`](../scripts/verification/README.md#geometry-baselinemjs) (M2.16).
Neume ledger lines remain absent for every kind. See the
[reference record](verification/compound-directional-neumes/README.md).

The subsequent [five-note Scandicus repair](verification/extended-scandicus-climacus/README.md#crowded-five-note-scandicus-repair)
resolves previously throwing cases while preserving successful geometry in
the focused comparison.

## Passage selection overlay

`rendering/range-selection-bounds.ts` derives one decorative rectangle per affected
system from selected neume bounds, existing ownership clips and staff lines.
The band stops before the lyric row and does not extend to unused staff or
system-edge guides. It is behind notation, aria-hidden and pointer-inert. It
adds no engraving fields or layout input. Semantic membership and gestures are
owned by [editor interactions](editor-interactions.md#active-syllable-and-selection).

## Liquescent figures (Stage 10B)

`neumes/liquescent.ts` draws the [ADR 0027](adrs/0027-neume-level-liquescence.md)
figures from original measured paths, selected by the derived
`GeometryKind` (`geometryKindFor(neume)`: the semantic kind or `epiphonus`,
`cephalicus`, `augmentative-pes`). The same discriminator drives committed
layout, ghost previews (`entryGeometryKind`) and palette icons, so preview and
committed ink are identical; ordinary kinds keep their recipes byte-for-byte
(194,830 enumerated cases hash-identical to master).

- **Epiphonus:** one Podatus-width column; a lower body with a concave top
  rising to a left horn and a deeper rounded base; a right stroke lengthening
  with the interval; a reduced, left-pointing terminal at the upper pitch.
- **Cephalicus:** the Clivis upper head and left stem (`clivisStemLength`);
  a right stroke down to a reduced terminal at the lower pitch. One head wide,
  narrower than the Clivis.
- **Augmentative pes (Dominican):** two full heads, the upper offset 10.5
  units and joined down its left edge to the lower base, with a thin tail of
  constant length descending from the upper head's right edge. Wider than the
  Podatus.

Each constituent keeps its own pitch anchor and an ordinary-size hit/focus
target (a reduced terminal is padded like a head); stacked targets split at
the pitch midpoint and the augmentative second splits at its anchor midpoint.
Lyric anchors: the column figures centre on the head; the augmentative pes on
the midpoint of its anchors. Marks use the semantic kind's single-sign rules
with figure-specific vertical-episema obstacles. Measured constants are in
[engraving metrics](engraving-metrics.md#liquescent-figures-stage-10b).
