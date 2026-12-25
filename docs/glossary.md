# Glossary

## Scope

This glossary defines project terminology for software contributors. It is not
a general history or musicology reference.

## Related documents

- [Architecture](architecture.md)
- [Domain model](domain-model.md)
- [Layout and rendering](layout-and-rendering.md)
- [Editor interactions](editor-interactions.md)

## Terms

### Note

A semantic pitched unit with a stable ID and a `StaffPosition`, nested inside a
neume. See the [domain model](domain-model.md).

### Notehead

A rendered head indicating a musical pitch; its contour is derived, not semantic
data. Some notes, such as the first two pitches of Porrectus, are indicated by
regions of a shared ribbon rather than separate noteheads. Nominal pitch anchors
and individual controls remain distinct from painted contours.

### Neume

An ordered semantic group of one or more notes (a note group). Since CN-5B-8
a group holds one to 255 notes and is valid whatever its contour, except for
the [authored notation](#authored-note-form) a contour cannot carry. Its
kind is derived from its notes, never stored: one of the 14 named figures
of the [domain model](domain-model.md), such as Punctum, Podatus or
Torculus, or none.

### Named figure

A group whose contour is one of the 14 kinds of the domain model, such as a
Torculus. Its engraving and its name in labels follow the figure.

### Unnamed group

A valid group whose contour is no named figure, such as six ascending notes
or 2 2 3. It is drawn by the general constructions of
[ADR 0031](adrs/0031-open-ended-note-groups-as-neumatic-elements.md) and
named by its note count ("7-note group"). Active in production since CN-5B-8
([open groups](domain-model.md#open-groups-cn-5b-4-active-since-cn-5b-8)).

### Syllable

An ordered semantic lyric entity with stable ID, text, word boundary and a stable start-neume anchor.

### Melisma

In this project, multiple neumes covered by one syllable anchor before the next anchor.

### Staff line

One of the four horizontal lines on which staff-relative notation is placed.

### Staff

One four-line musical writing area inside a rendered system.

### System

One horizontal staff, effective opening C/F clef, notation partition, and owned
lyric row within the score. System membership is derived by layout.

### Score

The complete derived layout and SVG, containing one or more systems.

### Clef

A semantic pitch reference: C/do or F/fa on staff line 1–4, bottom to top.
The required initial clef is an ID-less value; authored mid-score changes have
stable IDs and explicit score-boundary anchors. The last preceding clef governs
a neume. Continuation systems repeat the effective incoming clef, or use their
first authored clef in the leading position. Initial-clef edits preserve melody
only in their governing passage. See [ADR 0015](adrs/0015-order-clef-changes-at-score-boundaries.md).

### Custos (plural: custodes)

An automatically derived guide anticipating the next pitched note under the
clef at the guide's location. Custodes appear at staff endings and meaningful
mid-staff clef changes; duplicate guides for the same transition are suppressed.
They are noninteractive geometry, not semantic notes or history items.

### Score insertion boundary

A stable semantic intent naming `beforeNeumeId`, `beforeDivisionId` and
`beforeClefId`. Null values denote the corresponding end/run edge. A boundary
never points inside a neume; malformed, stale and ambiguous references reject.
See [semantic insertion boundaries](domain-model.md#semantic-insertion-boundaries).

### `StaffPosition`

An integer line-or-space step measured above the bottom staff line. It is
semantic pitch data, not a pixel coordinate.

### Semantic order

The mixed neume/division/clef walk derived from independent semantic collections.
Neume-array order governs pitched order; boundary division order and clef order
within each division slot govern intervening events. See
[semantic insertion boundaries](domain-model.md#semantic-insertion-boundaries).

### Layout order

The same semantic order partitioned into derived systems. Reflow changes the
partition, not entity identity or order.

### Graphical placement

Pointer-based insertion that resolves a score point to a valid whole-neume
semantic boundary and the selected tool's staff-relative value. Neume, division
and C/F clef tools share measured score slots. See [editor interactions](editor-interactions.md#graphical-placement-and-preview).

### Committed notation

Layout derived from semantic entities already present in the current document.

### Preview notation

ID-free geometry for a hypothetical insertion that has not entered the
semantic document or history.

## Authored note form

An optional explicit engraving choice on a stable note, distinct from its
neume's melodic contour. Stage 8B supports standalone Virga (square head with
right queue), neutral Punctum inclinatum (upright diamond), and Quilisma (a
pitched jagged head in an approved ascending Podatus or Scandicus). Omission
retains the context-derived default. See [the domain contract](domain-model.md#authored-note-forms-stage-8b).

## Liquescence

A liquescent neume marks a vocal transition (diphthongs, certain consonants)
by a modified final construction. In this editor it is a neume-level
appearance of a Podatus or Clivis ([ADR 0027](adrs/0027-neume-level-liquescence.md)),
not a duration or playback instruction.

### Epiphonus

A diminutive (liquescent) Podatus: one column whose second note is a reduced
terminal.

### Cephalicus

A diminutive (liquescent) Clivis: an upper head whose second note is a reduced
terminal, narrower than the Clivis.

### Augmentative pes (Dominican)

An augmentative-descending Podatus drawn as two offset full heads with a thin
descending tail, after the 1949 Dominican _Completorium_ (Eia).

### Performance

The playback-only timeline derived from a `ChantDocument`: one ordered event
per authored note with stable IDs, resolved pitch and start/duration in
seconds. It is never stored in the document. See [playback](playback.md).

### Playback register convention

The audition mapping from relative degree to sounding pitch (degree 0 = C4,
MIDI 60). It is a playback choice, not semantic pitch. See
[playback](playback.md#register-convention).

### Sounding note

The note whose performance event contains the current audio-clock time during
playback. It is shown by a presentation-only cue and is never selection,
focus or document state. See [playback](playback.md#sounding-note).
