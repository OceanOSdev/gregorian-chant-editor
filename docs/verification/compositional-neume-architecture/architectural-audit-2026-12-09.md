# Compositional neume architecture: architectural audit

Baseline: `master` at `f167bfaf2ba4a4c639fadb3b12afe95745af5a0a` (local and `origin/master` agree; tracked tree clean before and after).
Scope: investigation only. No tracked file was changed, nothing was committed, no PR was opened.
Method: read the guides, ADRs 0004/0016/0018–0027, the verification records for intra-syllable grouping, and the source under `src/editor/`. No test suites or browser matrices were run; nothing below claims a passing run.

Labels used throughout:

- **Finding**: read directly from source or committed docs at the baseline.
- **Proposal**: a design I am recommending or describing.
- **Hypothesis**: plausible but not established by this investigation.

---

## 1. Executive summary

1. **Finding. The stored `kind` carries no information beyond the note contour.** For every neume that `isValidNeume` accepts, the kind is a pure function of the note count and the adjacent up/down/equal directions. The 14 kinds have pairwise disjoint contour signatures (table in §2.3). Deletion already works this way: `normalizeNeumeAfterNoteDeletion` picks the result kind "from the surviving contour". So `kind` today is a contour whitelist and a dispatch key, stored redundantly.
2. **Finding. What is irreducibly stored is the grouping boundary**: which consecutive notes form one neume, plus per-note authored form and marks, plus Podatus/Clivis liquescence. `[h][g]`, `[h g]`, `[h h]` vs `[h][h]`, and `[f g][h g]` vs `[f g h g]` differ only by neume boundaries.
3. **Finding. Long melismas are already representable** as many independent neumes on one syllable (the bundled Requiem gradual has 17 neumes on one syllable). The real limits are: at most 5 notes per neume, only 19 of the possible contours up to five notes, no command to add a note to a neume, no split, no merge, and no way to change a figure except delete-and-normalize.
4. **Finding. Rendering is already compositional inside the recipes.** Geometry builders take position arrays, not neume objects, and the longer figures are assembled from Punctum, Podatus, Clivis, Porrectus, virga and diamond-tail elements with column offsets and clipped hit regions. The kind-coupled parts are modifier placement, vertical-episema obstacles, accessible labels and a few rejection messages.
5. **Finding. Persistence has never needed a migration.** Versions 1–10 are strictly additive and all decode to one in-memory shape. A compositional model is the first change that could require a real transform, unless it is staged additively.
6. **Recommendation (Proposal): a hybrid, derived-classification model.** Keep `Neume` as the stable-ID group that anchors lyrics, divisions, clefs, selection and accidental scope. Make its notes an open-ended non-empty sequence. Derive the named figure by a pure classifier, and derive an engraving segmentation into the existing approved elements. Store authored note shapes and junction overrides only where the default is not what the source shows, continuing ADR 0019's "omission means context-derived" rule. Named neumes stay as classification, as recipes and as entry shortcuts.
7. **The migration can start with zero schema change.** Milestones 1–2 (classifier proven equal to stored kinds; append/insert/split/merge commands inside the current vocabulary) deliver most of the transcription-UX foundation on native v10. Opening the vocabulary and authored junctions come afterwards as additive versions.
8. **Main risks**: silent re-engraving if the classifier or segmenter changes later; the per-neume B-accidental rule (ADR 0021) when groups merge or grow; whole-neume wrapping with unbounded groups; the cardinality-keyed mora and form matrices; and 99 test files that construct neumes by literal kind.

---

## 2. Current domain-model architecture

### 2.1 Document shape (Finding)

`src/editor/domain/chant-document.ts`:

- `ChantDocument` (line 282) holds flat arrays: `neumes`, `syllables`, `divisions`, `clefChanges`, `accidentals`, plus `title`, `clef`, `lyricLanguage`.
- **There is no syllable-owns-neumes structure.** `LyricSyllable.startsAtNeumeId` anchors a syllable at a neume; membership of later neumes is derived from the nearest preceding anchor (`findSyllableForNeume`, ADR 0008).
- `ChantDivision.beforeNeumeId` and `ClefChange.beforeNeumeId/beforeDivisionId` also anchor to neume IDs. `deriveScoreOrder` (`domain/divisions.ts`) builds the one score order.
- `ChantAccidental.ownerNoteId` and optional `placement.noteId` reference note IDs.

So the neume ID is the anchor for lyrics, divisions, clef changes, selection, clipboard ranges and accidental scope. Any model that removes neume identity has to re-home all of these.

### 2.2 Notes, pitch, identity (Finding)

- `ChantNote` (line 55): `id`, `staffPosition`, optional `form`, `mora: 1`, `episema: true`, `verticalEpisema: true`.
- `StaffPosition` (line 8) is a branded integer counted in line-or-space steps from the bottom staff line. It is staff-relative, not an absolute pitch. Effective degrees come from the governing clef (`pitchContexts` in `domain/accidentals.ts`).
- Every note and neume has a stable string ID; IDs are unique across all semantic collections (`semanticIds`). IDs are allocated once at the interaction boundary (`interaction/allocate-insertion-ids.ts`), never in reducers or commands.

### 2.3 Neume kinds and cardinality (Finding)

`Neume` (line 240) is a union of 14 interfaces discriminated by `kind`, each with a tuple:

| Kind | Notes | Adjacent contour |
| --- | --- | --- |
| `punctum` | 1 | none |
| `podatus` | 2 | `+` |
| `clivis` | 2 | `-` |
| `bistropha` | 2 | `=` |
| `tristropha` | 3 | `= =` |
| `scandicus` | 3, 4, 5 (`MonotonicNotes`, line 97) | all `+` |
| `climacus` | 3, 4, 5 | all `-` |
| `torculus` | 3 | `+ -` |
| `porrectus` | 3 | `- +` |
| `pes-subpunctis` | 4, 5 (`PesSubpunctisNotes`, line 148) | `+ - -`, `+ - - -` |
| `torculus-resupinus` | 4 (`FourNotes`, line 182) | `+ - +` |
| `porrectus-flexus` | 4 | `- + -` |
| `scandicus-flexus` | 4 | `+ + -` |
| `climacus-resupinus` | 4 | `- - +` |

Consequences read from this table and `isValidNeume` (`domain/neume.ts:69`):

- The signatures are disjoint, so kind is determined by contour. (Established by inspection of the validator; milestone 1 proposes an exhaustive test.)
- Of the eight strict four-note contours, seven are supported; `- + +` is not. Of the sixteen strict five-note contours, three are supported.
- Adjacent unisons are legal only in Bistropha and Tristropha. Nonadjacent pitches are unconstrained.
- The hard maximum is five notes.

Tuple construction goes through bounded helpers that return `null` instead of truncating: `pesSubpunctisNotes`, `monotonicNotes`, `fourNotes`. `mapNeumeNotes` (`neume.ts:431`) is the one place commands rebuild a correlated tuple.

### 2.4 Graphical and rhythmic modifiers (Finding)

| Distinction | Where stored | Rule owner |
| --- | --- | --- |
| Virga, inclinatum on a single note | `ChantNote.form` | `allowedNoteForms` (`domain/note-forms.ts`): Punctum only |
| Quilisma | `ChantNote.form` | Podatus first note; three-note Scandicus middle note |
| Mora | `ChantNote.mora` | `moraChoices(kind, noteCount, liquescence)` (`domain/mora.ts`): a per-kind, per-count scope matrix |
| Horizontal episema, vertical episema | `ChantNote` flags | Independent per note, except the second note of a liquescent pair |
| Liquescence | `PodatusNeume.liquescence`, `ClivisNeume.liquescence` | `liquescenceChoices`, `hasValidLiquescence` (`domain/liquescence.ts`) |
| Flat, natural | `ChantDocument.accidentals` | `domain/accidentals.ts`; B only; one sign per B register **per neume**, owned by the earliest matching B |

### 2.5 Stored, derived, rendering-only

**Stored semantically (Finding):** group boundaries and order; note order and staff position; note and neume IDs; `kind` (redundant, see §2.3); authored `form`; mora and episema flags; liquescence; accidental ownership and optional above-note placement.

**Derived in the domain (Finding):** display names (`neumeDisplayName`, `neumeAppearanceName`); the liquescent figure name (`liquescentFigure`); mora scope (`getMoraScope`); syllable membership; score order; effective pitch and accidental scope; playback timing (`playback/performance.ts`, one sounding note per authored note, no kind dependence).

**Derived in layout only (Finding):**

- The Climacus virga and its diamonds. These are not authored forms; ADR 0019 keeps them implicit.
- The Pes subpunctis diamond tail.
- The Porrectus ribbon, stems, joins.
- The extended Scandicus partition (Pes + Pes; Pes + Punctum + Pes) in `extendedScandicusElements`.
- The compound profiles (Punctum + Porrectus, Porrectus + Clivis head, Pes + Clivis, Climacus + Punctum) in `layout/neumes/compound-directional.ts`.
- Mora dot position, episema position, vertical-episema side, ledger runs, intra-syllable 6-unit gap, custodes, wrapping.

**Distinctions that are stored and cannot be recovered from pitch contour (Finding):**

- Neume boundaries (examples in §1 item 2).
- Virga vs square vs inclinatum on one pitch; quilisma presence.
- Liquescence (epiphonus vs Podatus, cephalicus vs Clivis, the Dominican augmentative pes).
- Bistropha vs two Puncta vs a dotted Punctum (ADR 0022 says so explicitly).

**Distinctions the current model cannot store at all (Finding, from ADRs):**

- Alternative engravings of one contour. ADR 0025 records the Liber's Punctum + Torculus form of the Scandicus flexus and the four-square Torculus resupinus as "not selected". ADR 0024 records Gregorio's Punctum-first extended Scandicus as "not the selected profile".
- Neumatic cut size. ADR 0026 defers "persisted boundary intent" such as the Requiem `//`.
- Cross-neume fusion (deferred in ADR 0026 and the roadmap).
- Oriscus, stropha heads, salicus, pressus, single-note liquescents (out of scope in ADRs 0019, 0022, 0027).

---

## 3. Construction and editing architecture

### 3.1 Lifecycle (Finding)

1. **Tool selection.** `EditorTool` (`state/editor-tool.ts`) has one `place-*` variant per entry figure: 22 neume tools. `GraphicalNeumeKind` (`neume-entry-pitches.ts`) lists 22 entry variants that map onto the 14 kinds through `semanticNeumeKind`. Seven split-control families are in `neumeFamilyMembers`. `getGraphicalNeumeKind` is an explicit whitelist switch.
2. **Preview.** `resolveGraphicalNeumePlacement` snaps the first pitch, takes a fixed contour from `createNeumeEntryPitches`, checks `canGraphicalNeumeFitNormalSystem`, and builds a ghost with the same `buildNeumeGeometry` used for committed layout.
3. **Construction.** `insertEditorNeume` (`interaction/insert-editor-neume.ts`) switches over all 22 variants and builds the typed tuple. `InsertionIds.noteIds` is typed as at least three IDs; `maximumEntryNoteCount = 5`.
4. **Command.** Every path ends in `insertNeume` (`commands/insert-neume.ts`), which validates the boundary, ID uniqueness and `isValidNeume`, then reconciles accidentals. The per-kind `insert-podatus.ts` and similar files are thin typed wrappers.
5. **Session.** `reduceOrdinaryAction` cases `'insert'` and `'place'` (`state/editor-session.ts:568`) apply the edit to `DocumentHistory`, select the first new note and announce.

### 3.2 Editing commands (Finding)

| Operation | Command | Behaviour |
| --- | --- | --- |
| Move one note | `moveNoteVertically` | One step; rebuilt through `mapNeumeNotes`; rejected if `isValidNeume` fails |
| Move neume | `moveNeumeVertically` / `transposeNeume` | Transposes all notes |
| Delete note | `deleteNote` → `normalizeNeumeAfterNoteDeletion` (`neume.ts:238`) | Result kind from surviving contour; neume ID and surviving note IDs kept; rejects on adjacent unison or an invalid surviving mark |
| Delete neume | `deleteNeume` | Also deletes an anchored syllable; rehomes divisions and clefs |
| Form, modifiers, mora scope | `updateNoteForm`, `updateNoteModifiers`, `updateMoraScope` | Validate through `isValidNeume` |
| Liquescence | `updateNeumeLiquescence` | Neume-level toggle |
| Copy/paste | `commands/musical-passage-clipboard.ts` | Whole neumes or contiguous neume ranges; snapshot stores `template: Neume` with blank IDs and relative degrees; paste rebuilds through `mapNeumeNotes` |
| Undo/redo | `state/document-history.ts` | Whole-document snapshots; no per-kind logic |

**Finding. Operations that do not exist:** adding a note to an existing neume, splitting a neume, merging neumes, converting a neume to another figure. A search for such commands finds none. The only way to reach a figure is to pick its tool and place its fixed contour, then nudge pitches without ever passing through a unison or an inversion.

### 3.3 Selection and focus (Finding)

`EditorSelection` (`state/selection.ts`) has `note`, `neume`, `neume-range`, `syllable`, `division`, `clef`, `clef-change`, `accidental`, `none`. All refer to stable IDs. There is no note-range selection inside or across neumes.

### 3.4 Domain restrictions vs authoring policy

**Domain restrictions (enforced by `isValidNeume`, hence also by decoding and paste):**

- The contour whitelist and the five-note maximum.
- Unisons only in Bistropha/Tristropha.
- The form matrix (three contexts).
- The mora scope matrix by kind and count.
- Liquescence only on Podatus/Clivis, with mark restrictions on the second note.
- One accidental per B register per neume (`hasValidAccidentals`).

**Authoring-policy restrictions (interaction layer only):**

- Fixed entry contours (`createNeumeEntryPitches`); the interaction guide itself calls this "a current interaction limitation".
- Insertion only at whole-neume boundaries (`getSystemNeumePlacement`, score slots).
- First-pitch range −1..7 for graphical placement.
- `maximumEntryNoteCount` and the `InsertionIds` shape.
- Copy only of whole neumes.
- One step per pitch move.

**Assumptions that sit in between:** the reducer's `'edit'` case (`editor-session.ts:727`) chooses rejection messages by kind (repeated notes, Pes subpunctis, compound, extended groups). `NoteContextToolbar.tsx` derives its options from `moraChoices`, `allowedNoteForms` and `allowsNotePatch`, so it follows the domain tables rather than hard-coding kinds.

---

## 4. Rendering and layout architecture

### 4.1 Pipeline (Finding)

`layoutChant` (`layout/layout-chant.ts`) → horizontal composition (`horizontal-system-composition.ts`) → system assembly → `ScoreSvg.tsx` / `NeumeControl.tsx` / `NeumeInk.tsx`.

For each neume, layout calls `buildNeumeGeometry(geometryKindFor(neume), positions, leftX, bottomStaffY, appearance, accidentals)` (`layout/neume-geometry.ts`). The system-level code treats the result as an opaque `NeumeGeometry`: notes with anchors and hit regions, ink shapes, bounds, `lyricAnchorX`, `advanceX`.

### 4.2 Type-specific dispatch (Finding)

- `buildUnmodifiedGeometry` switches on kind to one recipe in `layout/neumes/`.
- `buildAuthoredGeometry` handles virga, inclinatum and the two quilismatic figures.
- `buildLiquescent` handles the three liquescent figures.
- `GeometryKind = Neume['kind'] | LiquescentFigure` is the derived engraving discriminator.

### 4.3 Recipes are already assembled from elements (Finding)

| Figure | Construction in source |
| --- | --- |
| Bistropha, Tristropha | `buildPunctum` repeated at 18-unit pitch |
| Extended Scandicus | `buildPodatusOrClivis('podatus')` and `buildPunctum` in 12-unit columns |
| Pes subpunctis | Podatus + `buildDiamondTail` |
| Climacus | virga + `buildDiamondTail` |
| Torculus resupinus | Punctum + `buildPorrectus` with a derived stem length |
| Porrectus flexus | Porrectus + a Clivis-style terminal head and join |
| Scandicus flexus | Podatus + Clivis in the next column |
| Climacus resupinus | Climacus + detached Punctum |

Each composite clips constituent hit regions at column edges (`clipTarget`, the diamond half-plane clipping in `diamonds.ts`).

The genuinely specialised constructions are the ones with fitted joins: Podatus (adjacent vs wide), Clivis (stem plateau), three-note Scandicus/Torculus (`scandicus-torculus.ts`), Porrectus ribbon, quilismatic figures, and the liquescent figures. These must remain specialised; a generic "square per note" renderer would be wrong.

### 4.4 Kind-coupled layout code outside the recipes (Finding)

- `layout/note-modifiers.ts`: mora row and column choices name kinds (lines ~135–158); `verticalObstacles` (line ~254) lists shafts per kind; the left-side vertical-episema fallback is limited to compound kinds and the five-note Scandicus.
- `firstHeadHalfWidth` switches on every kind (all return 6).
- `NeumeLayout.kind` is exposed to rendering; `NeumeControl.tsx` emits `data-neume-kind` and uses `fillOwnedTargetKinds`.
- `rendering/note-accessible-label.ts` names constituents by kind ("lower note of podatus", "third note of torculus").

### 4.5 Kind-independent layout code (Finding)

Spacing and width (`advanceX` from measured ink), intra-syllable 6-unit compaction (keyed on derived syllable ID, `horizontal-system-composition.ts:62, 390`), word composition, wrapping, ledger lines (`ledger-lines.ts`, from positions and ink), accidental geometry, custodes, vertical system layout, selection bounds, playback cues and follow-along (note IDs only).

### 4.6 System breaking (Finding)

Wrapping is whole-neume (ADR 0010, ADR 0026). A neume is never broken across systems. `canGraphicalNeumeFitNormalSystem` rejects placing a figure wider than a system. With a five-note cap this never binds in practice.

### 4.7 What survives a compositional model (Proposal)

All recipes in `layout/neumes/` can remain as the element library. What changes is who chooses the element sequence: today a `switch (kind)`; under a compositional model a segmenter that returns a list of `(element, note indexes)` and a small set of join rules between consecutive elements. The four compound builders are already hand-written instances of exactly that.

---

## 5. Persistence and compatibility architecture

**Findings** (`persistence/native-document.ts`, `browser-document.ts`, `docs/persistence.md`, ADR 0016):

- Envelope `{ format: 'gregorian-chant-editor', version, document }`; `currentSchemaVersion = 10`; exact readers for 1–10; unknown versions reject.
- Strict shapes: unknown fields reject at every level; no coercion; no ID reminting.
- The persisted neume is `{ id, kind, notes[, liquescence] }`. Per-version gates reject kinds, cardinalities and fields newer than the file's version. After shape checks, `isValidNeume` is the semantic authority.
- **There are no migration functions.** Each version is a subset of the next, so every reader returns the current `ChantDocument` type directly. The only special path is the withdrawn draft-v2 mora check (`checkDraftModifiers`).
- `encodeDocument` validates, writes v10, then decodes its own output.
- Browser autosave uses one key (`gregorian-chant-editor:active-document:v1`), keeps the original bytes for recovery, and never rewrites on load.
- Bundled examples are native files at v4 (4 files), v9 (1) and v10 (5), decoded through the same codec; a test validates every discovered file.
- The passage clipboard is in-memory only, never serialised, but its snapshot embeds `Neume` templates.
- There is no GABC or other interchange adapter.

**Census of bundled examples** (computed from the files): 1,221 neumes. Punctum 880, Clivis 120, Podatus 88, three-note Climacus 57, Porrectus 26, Pes subpunctis 16, three-note Scandicus 13, four-note Climacus 8, Torculus 7, Bistropha 2, Torculus resupinus 2, Porrectus flexus 2. No Tristropha, no four/five-note Scandicus, no Scandicus flexus or Climacus resupinus. Six liquescent neumes, 15 virgae, 7 quilismata, 7 inclinata.

**Implications (Proposal):**

- Because kind is a function of contour, a reader can map any v1–v10 neume into a kind-less in-memory shape without losing information, and can reconstruct the kind for any neume whose contour is in the current vocabulary.
- Note and neume IDs, order, marks, forms and liquescence carry over unchanged. No anchor needs to move.
- The compatibility hazard is forward, not backward: once open-ended groups exist, older builds cannot read new files. That has been true at every version bump so far.

---

## 6. Inventory of predefined-neume assumptions

| # | Location | Assumption | Class |
| --- | --- | --- | --- |
| 1 | `chant-document.ts` tuples | Cardinality 1–5 fixed per kind | Domain |
| 2 | `isValidNeume` | Contour whitelist; unisons only in strophae | Domain |
| 3 | `mapNeumeNotes` | Per-kind tuple rebuild; some branches drop neume-level fields | Domain plumbing |
| 4 | `normalizeNeumeAfterNoteDeletion` | Hand-written per-kind transitions | Domain |
| 5 | `allowedNoteForms` | Forms only on Punctum, Podatus[0], Scandicus-3[1] | Domain (product scope) |
| 6 | `moraChoices`, `moraIndexes` | Scope matrix by kind and count | Domain (product scope) |
| 7 | `liquescence.ts` | Podatus/Clivis only; index-based mark rules | Domain (product scope) |
| 8 | `accidentals.ts` `canonicalBOwner` | One sign per B register per neume; default sign before the whole neume | Domain |
| 9 | `native-document.ts` `neume()` | Switch over kinds and per-version gates | Persistence |
| 10 | `musical-passage-clipboard.ts` | `template: Neume` | Clipboard |
| 11 | `editor-tool.ts`, `neume-entry-pitches.ts`, `get-graphical-neume-kind.ts`, `insert-editor-neume.ts` | 22 entry variants, fixed contours, ID tuple of 3–5 | Authoring policy |
| 12 | `editor-session.ts` `'edit'` | Rejection text by kind | Authoring policy |
| 13 | `notation-palette-tools.ts`, `NeumeFamilyMenu.tsx`, `palette-navigation.ts` | Seven families | Authoring policy |
| 14 | `neume-geometry.ts` dispatch, `authored-forms.ts`, `liquescent.ts` | Recipe per kind | Rendering |
| 15 | `note-modifiers.ts` | Mora rows, vertical obstacles, left fallback by kind | Rendering |
| 16 | `note-accessible-label.ts`, `neumeDisplayName` | Names and ordinals by kind, ordinals up to "fifth" | Accessibility |
| 17 | `NeumeControl.tsx` | `data-neume-kind`, `fillOwnedTargetKinds` | Rendering / test hook |
| 18 | Whole-neume wrapping and insertion slots | A neume always fits a system | Layout |
| 19 | `scripts/verification/geometry-baseline/` | Enumerates by kind through `isValidNeume` and `geometryKindFor` | Verification tooling |

Not kind-coupled: syllable anchoring, divisions, clef changes, score order, history, playback, ledger lines, system layout, lyric layout, selection model.

---

## 7. Concrete source references

Domain

- `src/editor/domain/chant-document.ts`: `StaffPosition` (8), `ChantNote` (55), `MonotonicNotes` (97), `PesSubpunctisNotes` (148), `FourNotes` (182), `compoundDirectionalContours` (221), `Neume` (240), `ChantAccidental` (275), `ChantDocument` (282).
- `src/editor/domain/neume.ts`: `isValidNeume` (69), `normalizeCompoundSurvivors` (212), `normalizeNeumeAfterNoteDeletion` (238), `normalizePesSubpunctisSurvivors` (375), `neumeDisplayName` (398), `mapNeumeNotes` (431), `allowsNotePatch` (477).
- `src/editor/domain/note-forms.ts`, `mora.ts`, `liquescence.ts`, `accidentals.ts`, `lyrics.ts`, `divisions.ts`.

Commands and state

- `src/editor/commands/insert-neume.ts`, `move-note.ts`, `move-neume.ts`, `delete-note.ts`, `delete-neume.ts`, `update-note-form.ts`, `update-note-modifiers.ts`, `update-neume-liquescence.ts`, `musical-passage-clipboard.ts`, `resolve-toolbar-neume-insertion.ts`.
- `src/editor/state/editor-tool.ts`, `editor-session.ts` (`'insert'`/`'place'` at 568, `'edit'` at 727), `selection.ts`, `document-history.ts`.
- `src/editor/neume-entry-pitches.ts`; `src/editor/interaction/insert-editor-neume.ts`, `get-graphical-neume-kind.ts`, `allocate-insertion-ids.ts`, `resolve-graphical-neume-placement.ts`.

Layout and rendering

- `src/editor/layout/neume-geometry.ts`; `layout/neumes/shared.ts`, `punctum.ts`, `podatus-clivis.ts`, `scandicus-torculus.ts`, `scandicus-extended.ts`, `climacus.ts`, `diamonds.ts`, `porrectus.ts`, `pes-subpunctis.ts`, `compound-directional.ts`, `repeated-notes.ts`, `authored-forms.ts`, `liquescent.ts`.
- `src/editor/layout/note-modifiers.ts`, `ledger-lines.ts`, `graphical-placement.ts`, `horizontal-system-composition.ts`, `chant-layout-types.ts`.
- `src/editor/rendering/NeumeControl.tsx`, `note-accessible-label.ts`; `src/editor/playback/performance.ts`.

Persistence

- `src/editor/persistence/native-document.ts`, `browser-document.ts`; `src/editor/examples/bundled-examples.ts`.

Decisions and evidence

- ADRs 0004, 0008, 0016, 0018, 0019, 0021, 0022, 0023, 0024, 0025, 0026, 0027.
- `docs/verification/intra-syllable-grouping/README.md` (the `fgh`, `f/gh`, `f!gh`, `f@gh` controls and the Requiem `//` cut).
- `scripts/verification/README.md` (`geometry-baseline.mjs`, about 295,000 cases per revision).

---

## 8. Alternative compositional designs (Proposals)

### Alternative A: flat note stream with authored junctions

A syllable (or the score) owns one ordered note sequence. Each note has a shape. Each gap between adjacent notes carries a relation: joined, adjacent-unjoined, small cut, large cut. Neumes are not entities; they are derived by scanning the junctions. This is close to how GABC is written.

- Neume identity disappears. Lyric anchors, divisions, clef changes, selection, clipboard ranges and ADR 0021's per-neume accidental scope all need new anchors (note IDs or junction IDs).
- Rendering needs a full recogniser from note runs to glyphs, similar in role to Gregorio's.

### Alternative B: stored element composition

`Neume` remains a stable-ID group, but its content is an authored ordered list of typed primitive elements: `punctum`, `virga`, `pes`, `flexa`, `porrectus`, `inclinata-run`, `strophae`, `quilisma-pes` and so on, each with a small bounded note tuple. The group's element list is unbounded.

- The partition is explicit, so Pes + Clivis vs Punctum + Torculus is directly representable.
- Rendering maps one element to one existing recipe.
- Adding or removing a note changes element types and boundaries, so every edit must re-partition; either the author maintains the partition or an algorithm does, at which point the partition is derived again.
- Fitted joins share a note between elements (the Porrectus flexus terminal is both the Porrectus end and a Clivis head; the Torculus resupinus Punctum is joined at the Porrectus stem foot), so elements are not cleanly concatenated.

### Alternative C: hybrid group with derived classification and optional authored overrides (recommended)

```ts
// Sketch only. Names are placeholders.
interface Neume {
  id: string;
  notes: readonly [ChantNote, ...ChantNote[]]; // open-ended, non-empty
  liquescence?: NeumeLiquescence;              // as today, validity by figure
}
interface ChantNote {
  id: string;
  staffPosition: StaffPosition;
  form?: NoteForm;          // authored shape override; omission = contextual
  breakBefore?: true;       // authored: start a new engraving element here
  mora?: 1; episema?: true; verticalEpisema?: true;
}

// Derived, never stored:
type NeumeFigure =
  | { figure: 'podatus'; notes: [ChantNote, ChantNote] }
  | { figure: 'pes-subpunctis'; notes: PesSubpunctisNotes }
  | /* …the existing named figures, with their tuples… */
  | { figure: 'composite'; segments: readonly Segment[] };
```

- The group keeps its ID and therefore every existing anchor.
- `classifyNeume(neume): NeumeFigure` is a pure function. For today's 19 contours it returns exactly today's kind and tuple, so recipes, mora and form tables, labels and tests can keep switching exhaustively, now over the derived union.
- Anything else is `composite`: a derived segmentation into the same approved elements, with documented default rules and the author's `breakBefore` overrides.
- Named figures remain in three roles: classification (labels, accessibility, validity tables), rendering (their approved recipes) and authoring shortcuts (the existing entry templates become "insert this group").

A lighter variant, **C′**, keeps the union and adds one open-ended kind (`kind: 'group'`). It is purely additive, but it creates two representations for the same notes (a three-note ascending `group` vs a `scandicus`) and needs a canonicalisation rule, which is derived classification by another name. I treat C′ as a possible intermediate step, not an end state.

---

## 9. Comparative tradeoff analysis

| Criterion | A: note stream | B: stored elements | C: hybrid, derived figure |
| --- | --- | --- | --- |
| Expressiveness | Highest | High | High; limited by the segmenter's element library and override set |
| Type guarantees | Weakest; almost everything is runtime | Strong per element; weak across elements | Non-empty array at rest; full tuple types on the derived `NeumeFigure`; exhaustive switches retained |
| Existing notation representable | Yes, after a structural migration | Yes, after choosing an element partition for each kind | Yes, by dropping `kind`; no structural change |
| Arbitrarily long melismas | Yes | Yes | Yes (already true across groups; groups themselves become unbounded) |
| Repeated pitches | Junction relation between equal pitches | `strophae` element | Unison forces an element break; `[h h]` classifies as Bistropha; still distinct from two groups |
| Ambiguous graphical distinctions | Explicit junctions and shapes | Explicit partition | Default derived; explicit `breakBefore` and `form` where needed |
| Rendering complexity | Highest: recogniser plus generic engraving | Lowest per element; joins across elements are hard | Moderate: classifier plus segmenter over existing recipes |
| Editing complexity | Simple note edits; hard anchor semantics | Highest: every edit re-partitions | Low: note insert/delete then reclassify; split/merge are ID bookkeeping |
| Persistence compatibility | First structural migration; all anchors rewritten | Migration must invent partitions | Lossless; can be staged additively |
| GABC representability | Closest to GABC text | Close to Gregorio's glyph level, awkward for import | Good: groups ↔ cut-separated runs; overrides ↔ `!`; shapes ↔ letter modifiers |
| Incremental migration | Poor: big-bang | Poor to moderate | Good: first two milestones need no schema change |

### Where identical pitch sequences legitimately need different notation

Sources are the repository's own records unless marked.

| Pitches | Notations | Today | Needs under C |
| --- | --- | --- | --- |
| `h g` | Clivis; two Puncta | Neume boundary | Group boundary (unchanged) |
| `h h` | Bistropha; two Puncta; one dotted Punctum (different note count) | Kind + boundary (ADR 0022) | Group boundary (unchanged) |
| `g` | Punctum; virga; inclinatum | `form` | `form` (unchanged) |
| `f g` | Podatus; quilismatic pes; epiphonus; augmentative pes | `form`, `liquescence` | Unchanged |
| `f g h` | Scandicus; Punctum then Podatus with a cut; zero-space break; fused (the `fgh`, `f/gh`, `f!gh`, `f@gh` controls) | Only the first two, via boundary | Boundary, plus `breakBefore`; fusion stays deferred |
| `h g f` | Climacus (virga + diamonds); Clivis + Punctum | Boundary only | Boundary today; inside one longer group this needs authored inclinatum or `breakBefore` |
| `f g h g` | Pes + Clivis; Punctum + Torculus (Liber table, ADR 0025 "not selected") | Not expressible; one fixed profile | `breakBefore` on the second note |
| `f g h i` | Pes + Pes; Punctum-first partition (ADR 0024 alternative) | Not expressible | `breakBefore` |
| `g a g a` | Punctum + Porrectus; four-square Torculus resupinus (ADR 0025 alternative) | Not expressible | Needs a profile choice, not just a break: open question |
| Any boundary in a melisma | Ordinary cut vs large cut (Requiem `//`) | Not expressible; one 6-unit gap | Optional authored spacing on the group boundary: open question |

The table is the reason pitch-contour recognition is treated only as the default, never as the whole answer.

### Specific consequences of C worth stating plainly

- **Derived Climacus diamonds stay derived.** A group that classifies as Climacus keeps the approved virga + diamonds. Authored `inclinatum` would have to be allowed in more contexts only for composites; that widening is an owner decision.
- **The mora and form matrices are keyed by kind and count today.** Under C they are keyed by derived figure. Composites need a default rule (the conservative one already used four times is "none or final note").
- **Modifier geometry must become element-based.** `verticalObstacles` and the mora row rules should take shafts and row preferences from the segments, not from a kind switch. The existing per-kind behaviour is the specification for the named figures.
- **Stability of engraving over time is the central risk.** If a later release adds a named recipe for a contour that used to be a composite, existing documents would redraw. Options: freeze composite output by test; or record the figure in the file as a checked assertion (see §13 Q3).

---

## 10. Recommended architectural direction and rationale (Proposal)

Adopt **Alternative C**, reached in additive steps.

1. **It matches what the code already does.** Kind is already determined by contour, deletion already reclassifies by contour, and the compound recipes are already segment assemblies. C names these facts and removes the redundancy instead of inventing a new structure.
2. **It keeps the anchor.** Neume identity is load-bearing for ADR 0008 lyric anchors, ADR 0012/0015 boundaries, ADR 0021 accidental scope, selection, the clipboard and history focus. A keeps none of that; B and C keep all of it.
3. **It keeps ADR 0004's actual benefit.** ADR 0004 wanted cardinality and order visible to TypeScript and exhaustive handling. A derived `NeumeFigure` union gives recipes and tables the same tuples and the same exhaustiveness, while the stored shape stops forbidding everything not yet named. ADR 0004 would be superseded in its storage rule and preserved in its consumer contract; that needs a new ADR.
4. **It continues ADR 0019 and ADR 0027.** Both chose "authored optional override on an existing entity; omission means the context-derived default; no new kinds for appearance". `breakBefore` and wider `form` contexts follow the same rule.
5. **It does not require generic rendering.** Named figures keep their approved recipes byte for byte. Only composites use the segmenter, and the segmenter only arranges approved elements.
6. **It can be verified.** `geometry-baseline.mjs` already compares about 295,000 geometry cases between two refs; classification equivalence can be tested exhaustively for every valid neume up to five notes.

What I am not recommending: removing named neumes, a single arbitrary note array with no derived typing, one group per melisma, or automatic merging of adjacent neumes.

---

## 11. Existing behaviour and notation distinctions that must be preserved

Identity and structure

- Neume IDs and note IDs through every edit, including reclassification (as deletion does today).
- Lyric anchors, division anchors and clef-change anchors on neume IDs; `deriveScoreOrder` as the single order.
- Two Puncta never merge implicitly into a Bistropha or a Clivis (ADR 0022, ADR 0026).
- Whole-document undo snapshots; rejected edits return the same document object.

Notation

- Every approved recipe's geometry for the 19 current contours, the two quilismatic figures, virga, inclinatum and the three liquescent figures.
- Derived Climacus and Pes subpunctis diamonds are not authored inclinata.
- Liquescence stays a whole-figure property of Podatus/Clivis; deleting a constituent yields an ordinary Punctum (ADR 0027 D5).
- Mora scope rules per figure, including "a mark is never moved to another note; it is removed only with its own note".
- Independent horizontal and vertical episemata; derived vertical-episema placement including the left fallback.
- ADR 0021 accidental ownership, scope resets and placement.
- Intra-syllable 6-unit spacing, its barriers, and whole-neume wrapping for all current figures.

Persistence

- Exact v1–v10 readers with their per-version gates and strictness.
- The autosave key, no rewrite on load, original-bytes recovery, the draft-v2 protection.
- Bundled example source bytes unchanged.
- Validation at the boundary; commands receive only valid domain values.

Interaction

- Existing one-click entry tools, family menus, I/T shortcuts, remembered kind.
- Accessible names and announcements for current figures.
- Clipboard semantics (relative degrees, fresh IDs, pitch-conflict policy).

---

## 12. Proposed incremental migration strategy (Proposal)

The order is chosen so that each step is independently shippable and the first schema change happens only after equivalence is demonstrated.

1. **Prove the redundancy.** Add `classifyContour(notes)` and an exhaustive test that it equals the stored kind for every neume `isValidNeume` accepts (all contours up to five notes over a pitch window, plus every bundled example). Reroute `normalizeNeumeAfterNoteDeletion` through it and show identical outcomes against the current hand-written tables. No schema, UI or geometry change.
2. **General structural commands inside the current vocabulary.** `insertNoteInNeume`, `splitNeume`, `mergeNeumes`, each a pure command that keeps note IDs, keeps the left neume's ID, rejects when the result is not a currently valid neume, and rejects merges across a syllable anchor, division or clef change. Still native v10.
3. **Internal representation switch.** Stored in-memory `Neume` becomes kind-less; `kind` is available only through the derived figure. v1–v10 readers map into it; the writer still emits v10 with the derived kind, so files do not change. `geometry-baseline.mjs` must report zero differences.
4. **Segment-based engraving for existing figures.** Re-express the compound and extended recipes and `note-modifiers.ts` obstacles in terms of a segment list, with zero geometry difference.
5. **Open the vocabulary.** Allow composite groups; define default segmentation and composite mora/form rules; native v11.
6. **Authored overrides.** `breakBefore`, wider `form` contexts, optionally boundary spacing; native v11 or v12 depending on owner sequencing.

Steps 1–2 are useful even if the owner later decides against 3–6.

---

## 13. Open design questions requiring owner decisions

1. **ADR 0004.** Is superseding its fixed-tuple storage rule, while keeping exhaustive handling on a derived union, acceptable in principle?
2. **Group length.** Should the domain have no maximum, with the limit left to authoring policy? If so, what happens when one group is wider than a system: allow a break inside a group at an element boundary, or refuse to grow the group?
3. **Stored kind.** Drop `kind` from the file, or keep writing a figure name as a checked assertion that the reader verifies against the classifier? The second protects against silent re-engraving; the first is simpler and has one source of truth.
4. **Default segmentation for unnamed contours.** Which evidence governs it (Liber/Solesmes print, Gregorio defaults), and is "deterministic initial profile, not a historical claim" acceptable as in ADR 0024?
5. **Inclinata in composites.** Are diamond runs in a composite derived from the contour, authored per note, or both with authored taking precedence?
6. **Mora and episema rules for composites.** "None or final note" as the conservative default?
7. **Accidentals.** Keep ADR 0021's one-sign-per-B-register-per-neume rule for long groups (merges that would violate it are rejected), or relax it?
8. **Liquescence.** Stay on Podatus/Clivis only, or attach to the final element of any group now that groups can grow?
9. **Junction vocabulary.** Is `breakBefore` enough, or are engraving-profile choices needed (four-square Torculus resupinus)? Are cut sizes between groups (`/` vs `//`) in scope now?
10. **Split/merge identity rule.** Left part keeps the neume ID; merging across an anchored neume is rejected rather than moving the anchor. Agreed?
11. **Reclassification visibility.** A group's name can change as notes are added (Podatus → Torculus → Pes subbipunctis). Is announcing the new name sufficient?
12. **Older builds.** As at every previous bump, files written after step 5 will not open in older builds. Acceptable?

---

## 14. Suggested implementation milestones

| Milestone | Content | Schema | Main verification |
| --- | --- | --- | --- |
| CN-0 | New ADR (proposed status) recording the direction and the answers to §13 Q1–Q3, Q10 | none | Owner review |
| CN-1 | `classifyContour`; exhaustive equivalence test; deletion rerouted | v10 | New unit tests; existing `domain/*.test.ts`, `delete-note.test.ts` unchanged |
| CN-2 | `insertNoteInNeume`, `splitNeume`, `mergeNeumes` commands, no UI | v10 | New command tests incl. anchors, accidentals, marks, undo |
| CN-3 | Kind-less internal `Neume`; derived `NeumeFigure`; readers map in, writer emits derived kind | v10 files unchanged | `geometry-baseline.mjs` zero diff; round-trip of all bundled examples byte-stable after re-encode at v10 where they are already v10 |
| CN-4 | Segment-based recipes and modifier obstacles for existing figures | v10 | `geometry-baseline.mjs` zero diff; existing geometry suites |
| CN-5 | Composite groups, default segmentation, composite rule tables | v11 | New geometry tests; reference comparison record as in earlier stages |
| CN-6 | Authored `breakBefore` and widened forms | v11/v12 | Unit + focused Playwright |
| TX-* | Transcription UX on top (separate initiative) | none | Out of scope here |

---

## Appendix A. Authoring requirements against each alternative (Proposal)

| Requirement | A | B | C |
| --- | --- | --- | --- |
| Enter notes incrementally | Yes | Yes, with re-partition per note | Yes: append then reclassify |
| Extend an existing grouping | Yes | Hard | Yes: `insertNoteInNeume` |
| Start a new grouping on the same syllable | Junction = cut | New group | New group; syllable membership stays anchor-derived (ADR 0008) |
| Edit individual notes | Yes | Yes, may change element types | Yes |
| Change graphical relationships | Edit junction | Edit partition | `breakBefore`, split, merge |
| Apply modifiers | Yes | Yes | Yes, validity by derived figure |
| Correct or remove notes | Yes | Re-partition | Delete then reclassify (today's behaviour, generalised) |
| Long melismas | Yes | Yes | Yes |
| Keyboard-driven entry | Natural | Possible | Natural: pitch keys append, one key starts a new group |
| Predefined shortcuts | Templates | Templates | Templates: existing 22 entry variants reused unchanged |

## Appendix B. GABC implications

Caveat: the GABC details below come from the repository's own records (ADR 0019, ADR 0027, the intra-syllable grouping record) and from my recollection of the Gregorio documentation. They were not re-verified against the Gregorio site in this investigation and should be checked when the GABC milestone is planned.

- **Finding (repository record).** GABC writes one parenthesised note run per sung syllable. Within it, `/`, `//`, `!` and `@` mean authored separation, larger separation, zero-space non-connection and fusion. Gregorio derives glyphs from contiguous letters. Liquescence is marked once at the end of the neume.
- GABC pitch letters are staff-relative, like `StaffPosition`, so pitch mapping is a fixed offset independent of clef. (Hypothesis on the exact offset.)
- **Helps interchange under C:**
  - Groups map to cut-separated runs; `breakBefore` maps to `!`.
  - Per-note `form` maps to the virga, quilisma and inclinatum letter forms; mora, episema and ictus map to per-note suffixes.
  - Open-ended groups mean an imported run of any length and contour has a home. With the current closed vocabulary, import would have to reject or silently re-partition anything outside 19 contours.
  - Export needs the **derived** shapes (Climacus diamonds must be written as inclinata). So the classifier/segmenter must expose resolved per-note shapes through one function used by both engraving and export.
- **Hinders or remains unsolved in any alternative:**
  - Cut size (`/` vs `//`) and fusion (`@`) have no native counterpart yet.
  - GABC accidentals are not restricted to B and include sharps; ADR 0021 is B-only.
  - Oriscus, stropha heads, cavum, forced stem direction, manual custos and line breaks, braces, choral signs, text markup, translations and header fields have no native counterpart. An importer must report these rather than drop them, in line with the boundary-validation rule.
- The native model does not need to mirror GABC. Alternative A would mirror it most closely and is rejected for other reasons (§10).

## Appendix C. Migration and verification risks

Contracts that must not change: §11.

Existing coverage (Finding, counted from the tree, not run):

- 120 Vitest files under `src/editor/`; 99 test or spec files construct neumes with a literal `kind: '…'`.
- 40 Playwright specs under `tests/e2e/`; 23 files there (specs and helpers) reference neume kinds, palette tool names or `data-neume-kind`.
- Per-family domain suites: `neume.test.ts`, `repeated-notes.test.ts`, `pes-subpunctis.test.ts`, `extended-scandicus-climacus.test.ts`, `compound-directional.test.ts`, `liquescence.test.ts`.
- Per-family geometry suites under `layout/` (`*-geometry.test.ts`, `authored-forms.test.ts`, `note-modifiers.test.ts`, `vertical-episema.test.ts`, `ledger-lines.test.ts`).
- Per-version persistence suites (`native-document.test.ts`, `note-modifiers.test.ts`, `vertical-episema.test.ts`, `liquescence.test.ts`) and `bundled-examples.test.ts`.
- No snapshot or screenshot assertions exist (`toMatchSnapshot`/`toHaveScreenshot` count is zero).

Evidence available for equivalence:

- `scripts/verification/geometry-baseline.mjs` compares serialized geometry hashes between two refs. It enumerates through each revision's `isValidNeume` and `geometryKindFor`, so CN-3 must keep those seams callable or update `enumeration.ts`/`dump.ts` in the same change.
- Ten bundled examples (1,221 neumes) as decode and layout fixtures.
- Reference records under `docs/verification/` for each family.

Gaps:

- No test states that kind is a function of contour; CN-1 adds it.
- The geometry baseline covers single neumes, not modifier placement combinations beyond what `enumeration.ts` lists, and not system-level layout. System layout is exercised by `layout-chant.test.ts`, `intra-syllable-spacing.test.ts` and `multi-system-layout.test.ts`, which should pass unchanged through CN-4.
- Bundled examples contain no Tristropha, extended Scandicus, Scandicus flexus or Climacus resupinus, so those figures rely on unit suites only.
- Accessible labels and announcements are asserted as literal strings in several suites; reclassification wording changes will touch them.
- Identity risks specific to split/merge (which ID survives, anchors on the right-hand neume, accidental ownership moving between groups) have no existing tests because the operations do not exist.
- The literal-kind test fixtures are the largest mechanical cost. Keeping a typed constructor per named figure (`podatus(a, b)`) that returns the new stored shape would let most fixtures change by a one-line helper import rather than by rewrite. (Hypothesis; not sized.)
