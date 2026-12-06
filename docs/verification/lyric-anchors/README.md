# Stage 1 lyric anchors

> **M2.16 (2026-12-05).** `browser-check.mjs` was deleted as superseded ([diagnostic-script audit](../../plans/playwright-m2-diagnostic-audit.md)). Commands and results below that use it are historical; recover with `git show 140a29e:docs/verification/lyric-anchors/browser-check.mjs`.

Historical Stage 1 verification record. Stage 2 replaced the `#new-syllable`
field and Add button used by `browser-check.mjs` with continuous entry through
`#lyric-input`. The driver is retained as a compact scenario inventory, but is
not a runnable current regression check. Its initial lyricless fixture is still
valid; its UI steps need adaptation. No assertions were removed.

Use the [Stage 2 browser driver](../continuous-lyrics/README.md) for current
anchored creation, occupied protection, lyric history and input behavior.
`lyric-anchors.test.ts` retains semantic anchor deletion and restoration coverage.
Maintenance A (2026-11-13) ported this script's anchored music-deletion and
atomic undo/redo scenario to the current UI; see
[anchored music deletion](../continuous-lyrics/README.md#anchored-music-deletion-ported-from-stage-1).
This script remains unchanged as historical evidence.

Verified with headless Chromium against `npm run dev` on 2026-10-29 using the
real React editor and the existing development fixture mount. The dependency-free
`browser-check.mjs` connects to Chromium DevTools on port 9230 and Vite on 5173.

Verified:

- Contextual Punctum insertion into a completely empty, lyricless document.
- Selecting music and adding an anchored syllable through the native text field.
- Disabling Add on an occupied anchor, preserving its existing lyric.
- Inserting subsequent music without creating or moving lyrics.
- Selecting and deleting an anchored Punctum removes its lyric.
- Undo restores both music and lyric; redo removes them atomically.
- No document horizontal overflow at a 320 px viewport.

The script exercises DOM events and DevTools text insertion. It is not a spoken
screen-reader verification, screenshot review, or exhaustive all-kind browser test.
Pure suites cover all-kind geometry/normalization, anchor rules, placement boundaries,
and history. Earlier verification folders describe historical UX and their old
fixtures are not a migration adapter for this model.
