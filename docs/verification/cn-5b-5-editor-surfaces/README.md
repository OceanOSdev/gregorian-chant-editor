# CN-5B-5: editor surfaces for groups with no figure

Milestone CN-5B-5 of the
[CN-5B plan](../../plans/cn-5b-open-ended-note-groups.md#cn-5b-5-editor-surfaces-for-figure-less-groups),
under [ADR 0031](../../adrs/0031-open-ended-note-groups-as-neumatic-elements.md)
and the [CN-5A design](../../research/cn-5a/design.md) (sections 1.3, 1.5
and 4). Behind the activation switch, which stays false in production.

**Revisions.** Base: `master` at `c3042fe8a4da2c683ff0cccd2b976d18caa8febb`
(PR #201 merged). The PR reports its head, since a commit cannot name
itself.

## 1. The surfaces

The audit started from every production call of `neumeFigure`,
`neumeAppearanceName`, `neumeDisplayName` and the CN-5B-3 guard
`namedNeumeKind`. Each surface and what it now does for a group with no
figure:

| Surface                           | Unnamed group                                                                                                                                                            | Source                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Note accessible names             | “Select note 3 of 7-note group” (numbered; the group by its note count)                                                                                                  | `note-accessible-label.ts`, `groupDisplayName`                  |
| Whole-group description           | “Whole 7-note group selected. Arrow Up or Arrow Down moves it. …”                                                                                                        | `getSelectedNeumeDescription`                                   |
| Accidental labels                 | “owned by note 3 of group 2”, “above note 3 of group 2”                                                                                                                  | `accidental-accessible-label.ts`                                |
| Accidental anchor chooser         | “Note 3 of group, neume 2”                                                                                                                                               | `AccidentalPropertiesControls.tsx`                              |
| Lyric anchor location             | “Group 2, 7-note group”                                                                                                                                                  | `lyricAnchorLocation`                                           |
| Note toolbar                      | Shown for any valid group. Form: disabled Default. Mora scope: None, Final note. Both episemata on every note. No liquescence control. One help line says what it offers | `NoteContextToolbar.tsx`, the unnamed rows of the shared tables |
| Mora scope command                | None or final note                                                                                                                                                       | `updateMoraScope`, `groupMoraChoices`, `groupMoraScope`         |
| Note move refused                 | By the cause `noteMoveRefusal` reports: “would turn the group into a named neume …”, “already at the furthest supported staff position …”, or a general refusal          | `editor-session.ts`, `move-note.ts`                             |
| Note deletion refused             | “a mark on a remaining note is not available on the shorter group. …” only when the survivors' validation rejects authored notation; otherwise a general refusal         | `editor-session.ts`                                             |
| Playback                          | One event per note, in order; the unnamed mora row                                                                                                                       | `proofreading-performance.ts`, `groupMoraScope`                 |
| Selection, history, Tab traversal | Unchanged: nothing in them depends on a figure (design section 1.5)                                                                                                      | —                                                               |

The CN-5B-3 guard `rendering/named-neume-kind.ts`, which made a surface throw
for a group with no figure, is removed.

**One rule source.** The unnamed form and mora rules are now rows of the
shared tables, `allowedNoteForms(null, …)` (none) and `moraChoices(null, …)`
(none or final). `validateGroup`'s unnamed appearance check reads them, as
the toolbar and `updateMoraScope` do, so no UI conditional restates a rule.
The check is equivalent to CN-5B-4's: every mark is well formed first, so
the mora row accepts exactly a final mark or none. The enabled-versus-disabled
differential and the CN-5B-4 validity suites pass unchanged.

**Named figures are unchanged.** `groupMoraChoices` and `groupMoraScope`
return the figure's row whenever there is a figure, valid or not, exactly
as the code they replace did. With the switch off no valid group lacks a
figure, so every new branch is unreachable in production.

**Not in this milestone.** Note entry, its preview and its announcements
still refuse a group with no figure (CN-5B-7). The whole-group toolbar is
still for a Podatus or Clivis only, its liquescence editor.

## 2. Enabled browser configurations

Established here, as owner decision 2 of the CN-5B-4 review required
([testing guide](../../testing.md#servers-isolation-and-output)):

- `tests/e2e/support/vite-server.mjs --open-groups` substitutes
  `src/editor/domain/open-groups.ts` with its constant true, through a plugin
  that exists in the launcher alone. It is passed by `playwright.config.ts`,
  not by an environment variable, `vite.config.ts` or `package.json`.
- A second dev server (port 5181, its own dependency cache) and an isolated
  optimized build into `.playwright/open-groups-dist/` (port 4181). The
  launcher refuses an enabled build that would write anywhere but below
  `.playwright/` (checked: `--out-dir dist`, no `--out-dir`, and
  `.playwright` itself all fail before building). A build that never loads
  the module fails.
- `tests/e2e/fixtures/open-groups-fixture.html`, test-only, mounts documents
  that may hold unnamed groups, checked by the domain, since v10 cannot
  express them. It reports `window.openGroupsProbe`, the loaded domain's
  own `validateGroup` answer on an unnamed group.
- Enabled specs (`tests/e2e/open-groups/`) run only in the
  `chromium-open-groups` and `firefox-open-groups` projects.

Safeguards, each checked:

| Safeguard                                        | Evidence                                                                                                                                                                                                             |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Constant false in source                         | `open-groups.test.ts` (unchanged)                                                                                                                                                                                    |
| No path from `npm run build` or the workflows    | `open-groups.test.ts`: `vite.config.ts`, `package.json` and `pages.yml` do not name it; no workflow names the flag or its output; `pages.yml` does not run Playwright                                                |
| Enabled output only under ignored `.playwright/` | `open-groups.test.ts` (both enabled commands, the output directory, `.gitignore`); the launcher's guard                                                                                                              |
| `dist/` unaffected                               | After `npm run build`, `dist/` holds `index.html`, `favicon.svg` and `assets/` only, with no fixture page and no probe                                                                                               |
| Enabled state loaded, behaviourally              | `open-groups/activation.spec.ts`: the probe answers “enabled” in the dev fixture and in the optimized build; the optimized build's application page does not refuse the 0, 1, 1 contour as unsupported               |
| Production preview still disabled                | `open-groups-isolation.spec.ts` (`@smoke`): the production preview refuses 0, 1, 1 with “That pitch cannot extend this figure”; the ordinary dev server's probe answers “disabled” and an unnamed fixture is refused |

**Persistence.** It stays v10-only. In the enabled fixture, autosave of a
document holding an unnamed group fails visibly: the document status reads
“Not saved: …” and nothing is stored. The enabled spec asserts both. Nothing
suppresses the failure. Production persistence is unchanged.

## 3. Verification gate results

| Gate item                              | Evidence                                                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Existing suites unchanged              | No existing test was edited apart from one added case in `open-groups.test.ts`. All accessibility, toolbar, playback, selection and pin suites pass                                        |
| Unit tests per surface, both states    | `state/unnamed-group-surfaces.test.ts`: names and descriptions, accidental and lyric-anchor labels, control availability, mora scope, marks, playback, session move and deletion with undo |
| Playback order, count and mora         | Unit: 3 + 64 + 1 notes in document order, the final mora 2 base notes, no gaps; 255 notes; an interior mora refused. Browser: 11 oscillator events, gaps 1,…,1,2                           |
| Select, move, mark, delete, undo       | `open-groups/unnamed-groups.spec.ts`, in the enabled dev fixture and optimized build                                                                                                       |
| Traversal and focus reveal, 64 notes   | The same spec: Tab through all 64 notes and Shift+Tab back, each focused note inside the window, the score viewport and below the sticky tools                                             |
| Both browsers                          | Chromium and Firefox                                                                                                                                                                       |
| Disabled ingress and preview isolation | `state/disabled-ingress.test.ts` unchanged and passing; no production ingress path was added; section 2                                                                                    |
| Geometry baseline                      | `geometry-baseline.mjs` against `c3042fe` and `3623ba7`: 295,090 cases each, IDENTICAL                                                                                                     |
| Layout equivalence                     | `layout-baseline.mjs` against both: 58 cases each, IDENTICAL                                                                                                                               |
| Pins                                   | Unchanged; no pin file is touched                                                                                                                                                          |

The final-head counts of the standard checks and the full Playwright run are
in the PR.

## 4. Deviations and observations

- **Keyboard traversal (owner decision, PR #202 review).** Tab and
  Shift+Tab are the note-navigation contract; Arrow Up and Arrow Down keep
  their pitch-editing behavior, and no binding is added. The plan is
  amended. The spec focuses note 1 once, then presses Tab 63 times and
  Shift+Tab 63 times with no programmatic focus between, checking focus and
  viewport containment at every one of the 126 transitions (the first
  version sampled every seventh backward step).
- **Hosted CI (owner decision, PR #202 review).** The E2E smoke job keeps
  its `@smoke` step and selection check, and adds a selection check and a
  run of every enabled spec in the `chromium-open-groups` and
  `firefox-open-groups` projects, selected explicitly by
  `npx playwright test --project=…` in the workflow. The `package.json`
  smoke script is unchanged. Selecting isolated test projects is not
  enabling a build: the workflow never passes `--open-groups` and never
  builds or deploys the application; `playwright.config.ts` alone serves and
  builds the enabled configurations below `.playwright/`. The containment
  test now states exactly that, and allows the enabled output path in
  `ci.yml` only in the cleanup check, whose pattern now covers it.
- **Hosted audio (owner decision, PR #202 review).** The first hosted run
  with the enabled projects (run 50640446419, at `f153487`) passed 28 of 30.
  It failed the Firefox case of “plays every note in order, lengthening the
  final mora”, in both the dev fixture and the optimized build. Playback
  status stayed “starting” for 5 s. The artifacts were preserved. Locally,
  with the audio server hidden from the browser
  (`PULSE_SERVER=unix:/nonexistent PIPEWIRE_REMOTE=/nonexistent`), the same
  two cases fail the same way and the Chromium cases pass. Six existing
  ordinary Firefox cases of `audio-playback.spec.ts` also fail that way. With
  the audio server, the enabled cases pass. Diagnosis: environmental. Hosted
  runners have no audio device, and without one Firefox's
  `AudioContext.resume()` never settles; the audio record already gives this
  reason for keeping audio out of hosted CI. The owner chose a PulseAudio
  null sink in the E2E smoke job ([testing guide](../../testing.md#e2e-smoke-playwright)).
  Run 50641228149, at `633ebb7`, reports `Server Name: pulseaudio` and
  `Default Sink: ci_null_sink`. It passed 24/24 `@smoke` tests and 30/30
  enabled tests, and both cleanup checks passed. Nothing was skipped or
  retried, no timeout was raised, and no application code changed. The
  ordinary hosted audio inventory is not expanded.
- **Intermittent toolbar failure (issue #188).** The first full local run
  at `657c4f5` failed one Chromium case of `liquescent-notation.spec.ts:488`.
  The note properties panel stayed visible 5 s after Close note properties.
  The case passed 20/20 in isolation, and the spec passed 210/210 in
  Chromium; run 2 passed. Run 1's artifacts were overwritten. A matched full
  baseline at `c3042fe` passed (1,238 passed, 6 skipped), with the same
  machine, Playwright 1.65.1, Chromium 159.0.8154.6, Firefox 159.0 and
  8 workers. A full run at `f153487`, with its artifacts kept, also passed
  (1,272 passed, 6 skipped). The failure is unreproduced and recorded on
  issue #188 as a possibly related occurrence, with no common root cause
  established. Neither passing run establishes cause or equivalence.
- **Refusal announcements (PR #202 review).** The unnamed-group move
  refusal assumed a named figure. The move command also refuses a target
  staff position that is not a safe integer. `noteMoveRefusal` now reports
  the command's cause, the move action carries its direction, and the
  announcement names that cause or gives a general refusal. The deletion
  announcement names a mark only when the survivors' validation rejects
  authored notation. Named-figure announcements are unchanged. They make the
  same safe-integer assumption, which is pre-existing and left as it is.
- **Rhythmic signs.** No counterexample to the preactivation obligations was
  observed. The browser specs drew both episemata on an interior note and a
  final mora on a seven-note group, with no invariant error. This was not a
  systematic search; the obligations stand.
