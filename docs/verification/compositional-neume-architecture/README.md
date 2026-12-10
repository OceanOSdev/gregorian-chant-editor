# Compositional neume architecture: evidence record

2026-12-09. This directory holds the evidence behind
[Proposed ADR 0029](../../adrs/0029-derive-neume-figures-from-open-note-groups.md)
and the [CN plan](../../plans/compositional-neume-architecture.md).

## Original architectural audit

- File: [`architectural-audit-2026-12-09.md`](architectural-audit-2026-12-09.md)
- SHA-256: `fb9791b268e67ac993c2e5e947a119390b73574429d6c3dd5e08a7f4fa32d16f`
- Size: 47,439 bytes
- Investigation baseline: `master` at
  `f167bfaf2ba4a4c639fadb3b12afe95745af5a0a`

Verify it with:

```sh
sha256sum docs/verification/compositional-neume-architecture/architectural-audit-2026-12-09.md
```

The file is a byte-for-byte copy of the audit the owner reviewed on
2026-12-09. It is listed in `.prettierignore` so that formatting never changes
it. **Do not edit it.** It is a historical record of what was found and
proposed at that point, including its hypotheses and limitations. Later
decisions belong in the ADR and the plan, not in the audit.

The audit was written from source and documentation reading. No test suite or
browser matrix was run for it, and it says so.

## Owner review notes that qualify the audit

The owner approved Alternative C in principle on 2026-12-09 and recorded the
following refinements. They are listed here so a reader of the audit knows
where it was superseded or sharpened. The audit text is unchanged.

| Audit passage                                                                                   | Qualification                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| §8 Alternative C sketch: one derived `NeumeFigure` that also carries composite segments         | Classification and engraving resolution are separate responsibilities. A named figure does not determine one engraving partition. See ADR 0029, "Four layers".                                                                                                                                               |
| §9 and §13 Q3: a stored, checked figure name guards against silent re-engraving                 | It does not. The name can stay the same while the partition changes. Stability is pursued through documented defaults, authored overrides, version-aware compatibility and regression tests.                                                                                                                 |
| §12 step 1 and §14 CN-1: reroute deletion normalization through the classifier in the same step | Classification and editing policy are separate. A general classifier would turn equal-pitch survivors of a Torculus or Porrectus into a Bistropha, which today is a rejection. The deletion refactor is conditional on differential evidence and may be a later, separate step. See the plan's CN-1 section. |
| §8 sketch: `breakBefore?: true`                                                                 | Not adopted as the junction representation. Default connection, unjoined construction, authored cuts and spacing are to be investigated separately.                                                                                                                                                          |
| §9: "none or final note" as the composite mora default                                          | Not adopted as a permanent universal rule. Local engraving-context validity is to be investigated.                                                                                                                                                                                                           |
| §14 milestone table                                                                             | Replaced by the provisional milestones in the plan (CN-5 is split into design and implementation).                                                                                                                                                                                                           |
| Appendix B GABC details                                                                         | Unverified recollection, as the appendix states. They are not architecture contracts until checked against the Gregorio documentation.                                                                                                                                                                       |

## Additional source checks made for CN-0

These were checked against source at the same baseline while preparing the plan.
They were not run as tests.

- `normalizeNeumeAfterNoteDeletion` (`src/editor/domain/neume.ts`) validates
  its result differently by branch. The three-note Scandicus, Torculus,
  Climacus and Porrectus branches and the two-note fallthrough check only
  `hasValidNoteForms`. The compound, Pes subpunctis, repeated-note and
  extended Scandicus/Climacus branches check `isValidNeume`.
- The Torculus/Climacus/Porrectus branch returns the input neume when the two
  survivors have equal pitch. Existing tests assert this
  (`src/editor/domain/neume.test.ts`, "returns the exact Torculus when equal
  outer notes are unrepresentable"; `src/editor/commands/delete-note.test.ts`,
  "rejects equal-outer middle deletion without document or history changes").
- Staff-position validity is not uniform. `staffPosition()` accepts any
  integer (`Number.isInteger`). `isValidNeume` makes no integer check. Native
  import requires safe integers (`Number.isSafeInteger`). The CN plan's
  classifier input contract follows the domain, not the import boundary. See
  "Domain validity of a staff position" in the
  [CN plan](../../plans/compositional-neume-architecture.md#domain-validity-of-a-staff-position).
  The audit says nothing about this.
- The adjacent-direction-signature counts in the CN plan (121 possible, 19
  supported, for lengths 1–5) were confirmed by a throwaway enumeration over
  `isValidNeume`. It was run once and not committed. CN-1a commits the real
  test.
- The two-note fallthrough builds `{ id, kind: 'punctum', notes }`, which is
  how a liquescent pair's appearance is dropped (ADR 0027 D5). That is an
  editing policy, not a classification result.
