# Initial square-notation drawing metrics

This guide records the project's approved drawing choices for Punctum, ordinary
Podatus (Pes), ordinary Clivis (Flexa), Scandicus, Torculus, Climacus, and Porrectus. The geometry contract is owned by
[layout and rendering](layout-and-rendering.md). These metrics are project
conventions, not a claim that every Vatican or Solesmes edition uses identical
outlines or dimensions.

## Notational basis and reference coverage

The ordinary Pes stacks its lower-first and upper-second heads with the upper
head to the left of a right-side join. The ordinary stemmed Clivis descends from
an upper-left head to a lower-right head. Adjacent Clivis uses a fitted contact,
not the connecting line used for wider intervals. Specialized quadratus,
liquescent and initio debilis forms are excluded. Authored quilisma is specified below.

References are the [Gregorio GABC guide](https://gregorio-project.github.io/gabc/),
its [Podatus discussion](https://gregorio-project.github.io/gabc/details.html#podatus),
and actual published Greciliae 6.1.0 outlines for `PesOneNothing` and
`FlexusOneNothing` through `FlexusFiveNothing`. Stem comparisons used
[Gregorio's source schemes](https://github.com/gregorio-project/gregorio/blob/b63f074253bd2f6b837f9f9778bba299ac139ec0/fonts/stemsschemas.py)
and the corresponding Greciliae metrics. That default scheme derives partly
from the 1934 Antiphonale Monasticum; a separate Solesmes scheme also exists.
The project adopts a simplified default-short-inspired profile, not all of
Gregorio's context-dependent short/long/open choices.

Reference outlines were used for visual review only. Application paths are
independently constructed; no notation font or external outline is shipped.

## Project units

One staff step `s` is 12 layout units; consecutive staff lines are 24 units apart.
The following recipes use local `(x, y)`, with x = 0 at the first head's left
edge and y = 0 at its nominal pitch. Positive y points downward. Layout converts
these to score-absolute paths. Δ is the positive difference in semantic staff
positions, not a semitone count.

| Property                                     | Project value                                   |
| -------------------------------------------- | ----------------------------------------------- |
| Ordinary head cell                           | 12 × 12 units, centered on its nominal pitch    |
| Engraved stem/join thickness                 | 1.5 units (`s/8`)                               |
| Ordinary gap between complete painted neumes | 33 units                                        |
| Selection outline padding                    | 5 units; excluded from painted bounds           |
| Default note hit padding                     | 6 units; partitioned for adjacent/stacked heads |

Contextual inter-neume placement is owned by
[layout and rendering](layout-and-rendering.md#stage-9c-intra-syllable-spacing):
Accepted ADR 0026 permits a 6-unit complete-ink minimum for eligible independent
neumes within one syllable, alongside ADR 0011's distinct-syllable rule. Builder
advances below retain their ordinary 33-unit gap; contextual placement changes
only the following neume's origin, including modifier overhangs.

## Punctum

Standalone Punctum uses the approved Variant C calligraphic contour, independently
constructed with the user's Chant the Hours screenshot as its aesthetic reference.
The upper crown rises 2 units from its shoulders to the center; the lower scoop
rises 1.2 units from its tips. Upright sides and softened transitions preserve the
square-note silhouette. These are project drawing choices, not prescribed Vatican
dimensions or a copied font outline.

```text
M0,-4
C0,-5.4 3,-6 6,-6
C9,-6 12,-5.4 12,-4
V5.6
C12,5.9 11.85,6 11.6,6
C9.8,6 8,4.8 6,4.8
C4,4.8 2.2,6 .4,6
C.15,6 0,5.9 0,5.6 Z
```

All controls lie inside the original 12 × 12 cell, and the path reaches each
extreme: x = 0 and 12, y = −6 and 6. Painted bounds, hit targets, advance, and
wrapping therefore remain unchanged. Its nominal pitch and musical lyric anchor
remain (6, 0), with no optical translation. Committed ink, selection contours,
and placement previews consume this same derived path.

## Ordinary Podatus

Both nominal head anchors have x = 6; their y values are 0 and −12Δ.
The upper exposed top has a 2-unit crown, and the lower exposed underside a
1.2-unit scoop with softened outside corners. The lower head's top stays flat:
it forms the opening's floor. These fitted contours echo standalone Punctum
without replacing either compound head with its complete outline.

For **Δ1**, the upper contour is:

```text
M0,-18 C0,-19.4 3,-20 6,-20 C9,-20 12,-19.4 12,-18
V-6 H10.5 L9,-9 6,-10 0,-9 Z
```

Its top is raised two units optically from the nominal cell top. The opening
above the lower head is three units at the left and four near the middle.
The rightmost 1.5 units remain joined. The painted upper-head bounds are
12 × 14; its musical pitch remains y = −12, independently of that rectangle's
center. The complete glyph bounds are x = 0…12, y = −20…6.

For **Δ ≥ 2**, let u = −12Δ. The upper contour has crown y = u − 6 and
shoulders y = u − 4, right edge
x = 12, and a fitted underside from (10.5, u + 6), through quadratic control
(9, u + 4), to (0, u + 4). Its right join connects to the lower head at y = −6.
Only the join's length changes with Δ; the heads are never stretched vertically.

Each complete Pes renders as one continuous filled contour, with the opening as
an indentation from the left. It does not render separate abutting head/join
pieces. This avoids antialiasing seams, including in translucent previews.

The lyric anchor is always the first/lower nominal head center x = 6.
The notch, 1.5-unit join, complete bounds, and individual-head bounds retain
their previous dimensions. The lower scoop uses the same cubic underside
recipe as Punctum, with its top remaining flat at y = −6.

## Ordinary Clivis

The first nominal head center is (6, 0), the second y = 12Δ.
The first head has a 2-unit crown, with shoulders at y = −4 and peak y = −6.
Its exposed underside runs from (10.5, 6) through cubic controls (9, 6),
(8, 4.8) to (6, 4.8), then through (4, 4.8), (3, 6) to (1.5, 6).
Those fitted endpoints preserve the right attachment and left stem collar.

For **Δ1**, the second head starts at x = 12. The upper head's fitted underside
ends at (10.5, 6), then tapers to (12, 7.5). It meets the lower head along
a 1.5-unit vertical edge. There is no separate bridge or connector part. The
nominal body width is 24 units and the lyric anchor is x = 12.

For **Δ ≥ 2**, the second head starts at x = 10.5. A right-side 1.5-unit join
connects the heads. The body width is 22.5 units and the lyric anchor is x = 11.25.

The leading left stem occupies x = 0…1.5 and ends below the first pitch as follows:

| Δ       | Stem-tip y |    Length below first pitch |
| ------- | ---------: | --------------------------: |
| 1–2     |         27 |                       2.25s |
| 3       |         39 |                       3.25s |
| 4–5     |         45 |                       3.75s |
| Above 5 |         45 | 3.75s, extrapolated plateau |

The reviewed default-short source tips are −270, −270, −427.5, −495, and −495
font units. For comparison, mapping font y = 0 to the nominal head bottom and
b = 157.5 font units to one staff step gives descent `(0.5 − tip/b)s`:
approximately 2.214s, 2.214s, 3.214s, 3.643s, and 3.643s. Project values round
these to quarter steps. This nominal-cell comparison is not a reproduction of
GregorioTeX's complete optical placement or font hinting.

The whole Clivis, including both heads, contact/join, and leading stem, is one
continuous filled contour. Its bounds include the complete stem. Lyric alignment
uses the nominal two-head body midpoint, independently of painted extents.

The second head's top stays flat from its join-side attachment to its nominal
center. Its exposed right half curves through controls 9 units from its left
at the top and 12 units from its left at top + 0.6, ending at the right shoulder
at top + 2. This deliberately asymmetric crown protects the contact and join.
Its exposed underside uses the 1.2-unit Punctum scoop. Neither decoration
changes the head's 12 × 12 bounds. Individual-note overlays use these same
refined head edges; padded hit regions remain independent and unchanged.

## Ordinary Scandicus

The first interval a and second interval b are positive staff-step differences.
Let u=−12a and v=−12(a+b), with local first pitch y=0 and x=0 at the first head's
left edge. Set h=12 when a=1, otherwise 10.5. Nominal note anchors, in musical
order, are `(6,0)`, `(h+6,u)`, `(h+6,v)`. The lyric anchor remains x=6.

For **(1,1)**, the first component is the unchanged approved Punctum. The upper
component is the unchanged approved adjacent Pes translated to `(12,−12)`.
There is no additional stroke between them. This conventional separation is
intentional: semantic unity does not imply one connected painted region.
The individual upper-pair head contours and optically raised crown are exactly
the approved Pes contours, while all three semantic IDs remain distinct.

For **a=1,b>1**, keep the first component an unchanged Punctum. The middle
member of the upper pair has a flat fitted top at u−6 and the approved scooped
underside at u+6. It connects to the fitted upper terminal through the rightmost
1.5 units. Do not add the rectangular first-to-middle patch from the draft
specimens. The upper pair is one traced filled contour; the first Punctum stays
separate, as in the source's Punctum-based construction.

For **a>1**, the first head has a fitted top-right rising attachment. Its top
runs from the usual left crown to `(6,−6)`, then flat to x=10.5 for the inner
connection edge; the outer connection edge is x=12. The middle member is
specialized: from `(h,u−3)`, its crown curves through `(h+3,u−4)` and
`(h+8,u−6)` to `(h+10.5,u−6)`. Its right underside starts at `(h+12,u+6)`
and curves through `(h+8,u+4)`, `(h+3,u+6)` to `(h+1.5,u+9)`. The complete
contour flows from that hook into the first head's right connection. The
middle selection shape closes at x=h; it excludes the long connector.
This fitted, inclined, hooked head must not be replaced with standalone Punctum.

For all remaining cases, the upper terminal has crown top v−8 when b=1,
otherwise v−6. Its crown shares our approved two-unit curvature. Its underside
returns from `(h+10.5,v+6)` through quadratic control `(h+8,v+4)` to
`(h,v+4)`. A right-side join at x=h+10.5…h+12 meets the middle head. The
b=1 opening remains an indentation, with a raised upper crown; wider intervals
lengthen only the join. The complete joined construction for a>1 is traced as
one filled path, including the middle hook and upper opening.

Complete bounds are x=0…h+12, y=v−8…6 for b=1, otherwise v−6…6. Width is 24
or 22.5 and advance is 57 or 55.5. The specialized middle head's bounds are
12×15, beginning at u−6; the upper head is 12×14 for b=1 and 12×12 otherwise.
Individual anchors remain nominal even when these boxes are optically displaced.

Adjacent first-note hit padding is partitioned at x=12, and upper-column padding
at the nominal midpoint `(u+v)/2`. For a>1, keep the full first/middle horizontal
padding: clipping both controls at a connector midpoint would lose visible head
interiors. Vertical partitioning of the upper column retains all visible heads.

## Ordinary Torculus

Let a be the positive ascent and b the positive descent. Set h=12 when a=1,
otherwise 10.5; z=h+12 when b=1, otherwise h+10.5. Let u=−12a and v=12(b−a).
Nominal anchors are `(6,0)`, `(h+6,u)`, `(z+6,v)`. The lyric anchor remains
x=6 for equal outer pitches and either asymmetric direction.

Torculus has three horizontally advancing heads, with no free leading Clivis
stem and no stacked Pes. Exposed crowns and undersides use the approved
calligraphic vocabulary; attachment edges are fitted rather than stamped with
complete Punctum outlines. The final head retains the same flat join-side top,
curved exposed right crown and scooped underside used by our Clivis terminal.

For **a=1**, the first head's top rises from the usual left crown through
`(6,−6)` to `(10.5,−6)`, then tapers to `(12,−7.5)`. This fits against the
middle head's lower-left edge at u+6=−6. The first head bounds are 12×13.5,
y=−7.5…6; its nominal pitch is still 0. For **a>1**, the first top-right
collar is flat; a 1.5-unit connection at x=10.5…12 reaches the middle head's
lower-left attachment. Its head bounds stay 12×12.

For **b=1**, the middle right edge ends at u+7.5 and tapers to
`(h+10.5,u+6)`. This meets the final head at x=z along a finite contact, as
in adjacent Clivis. The middle bounds are 12×13.5, y=u−6…u+7.5. For **b>1**,
the middle head is 12×12; a 1.5-unit right-side connection joins the final head.
The middle scoop terminates at `(h,u+6)` for adjacent ascent, otherwise
`(h+1.5,u+6)`, protecting the left attachment.

The whole Torculus is one traced outer contour. Each individual selection head
is also one fitted closed contour, including its tapered adjacent corner. No
specimen contact rectangles, overlapping paint pieces, or internal join seams
are rendered. Adjacent note hit padding is partitioned at the shared x edge;
wider intervals retain full padded head rectangles because their visible heads
are vertically separated. Exact shared boundaries belong to the later note
through SVG paint order.

Complete bounds are x=0…z+12, y=u−6…max(6,v+6). Width is 36, 34.5 or 33;
advance is 69, 67.5 or 66. The lower outer note determines the bottom bound.
Changing either interval can change width and wrapping, while whole-neume
transposition cannot change width. First-head half-width is 6 for both newly
engraved kinds, preserving the system's first musical anchor at x=150.

## Reference basis for the three-note constructions

[Research and original comparison sheets](verification/scandicus-torculus/README.md)
record the Gregorio/Greciliae structural evidence. The pinned
[font builder](https://github.com/gregorio-project/gregorio/blob/b63f074253bd2f6b837f9f9778bba299ac139ec0/fonts/squarize.py)
explicitly constructs Scandicus (1,1) from Punctum + PesOneNothing, uses
interval-dependent middle and upper members elsewhere, and draws ordinary
Torculus using three advancing heads with adjacent versus wider attachments.
The project paths are independently constructed, not copied font outlines.
The 12-unit cells, 1.5-unit joins, hook depth, optical lifts and contact tapers
are approved project drawing choices. The
[implementation verification](verification/scandicus-torculus/implementation.md)
records actual editor screenshots and browser checks.

## Extrapolations

The reviewed reference range ends at Δ5 for each interval. Scandicus and
Torculus continue their wider-interval construction beyond 5 by lengthening
connections without altering heads or imposing an interval cutoff. This is a
**project extrapolation**, not a verified Vatican rule. Generalizing the right connection above
Δ5 and retaining the Clivis Δ4–5 leading-stem plateau are **project
extrapolations**, not prescriptions verified against published large-interval
glyphs. No interval cutoff or semantic restriction is imposed. Extreme pitches
could exceed the fixed system height of that milestone; Stage 11A later
added ledger lines and Stage 11B
[measured system heights](#vertical-system-metrics-stage-11b).

## Climacus and Porrectus reference basis

The [approved research and visual specimens](verification/climacus-porrectus/README.md)
compare actual Greciliae outlines with independently constructed project paths.
Porrectus ribbons are referenced through descent/ascent Δ5, including distinct
adjacent-ascent ribbon sources. Explicit GregorioTeX descending-inclinatum
spacing cases cover Δ1, Δ2 and Δ3–4; the source's Δ5 fallback is not treated as
a conventional spacing rule. All dimensions, curvature, diamond proportions,
Virga length and spacing plateaus below are approved project optical choices.
The five preceding engraving recipes remain unchanged. No font ships in the app.

## Ordinary Climacus

Let `h=18` for a=1, `24` for a=2, otherwise `30`.
Let `k=10.5` for b=1, `19.5` for b=2, otherwise `27`.

| Note | Nominal anchor  | Black component / selection contour                              |
| ---- | --------------- | ---------------------------------------------------------------- |
| 1    | (6,0)           | New Virga; selection follows its square head, excludes free stem |
| 2    | (6+h,12a)       | Descending inclinatum, centered nominally at this anchor         |
| 3    | (6+h+k,12(a+b)) | Same descending inclinatum at final pitch                        |

Each inclinatum at `(cx,cy)` is exactly:

```text
M(cx−7),cy L(cx−1),(cy−10) L(cx+7),(cy−1) L(cx+1),(cy+10) Z
```

Its nominal anchor is not the quadrilateral's centroid. Bounds are 14×20.
These straight edges intentionally distinguish it from Punctum's curved crown
and scoop. The obliquity, dimensions and center offsets are independent project
choices inspired by the directional reference.

The initial Virga uses the approved exposed crown vocabulary, right outer edge
x=12 down to y=27, stem width 1.5 (return at x=10.5), and a fitted return to the
head's underside. It is traced once, not head and stem composited separately.
The initial selection contour is the ordinary 12×12 head. The initial head and
all five existing neume builders remain separate recipes; no existing path is
altered. Constant Virga length 27 is an approved simplified short profile, not a
context-dependent TeX queue algorithm.

Complete bounds: x=0…`13+h+k`, y=−6…`12(a+b)+10`.
Width `13+h+k`; height `12(a+b)+16`; advance `46+h+k`.
Lyric anchor x=6 regardless of diamond spacing or total width.

Spacing classes and all values h/k are project optical choices. Tight diamonds
can have overlapping horizontal projections while their paint remains separate.
For a or b beyond 4, the chosen spacing plateau is **project extrapolation**;
(5,5) is labeled accordingly, and (6,2) supplies the explicit beyond-reference
example. Do not copy the writer's tight default fallback for difference 5.
Neither spacing plateau limits valid semantic intervals.

## Ordinary Porrectus

Set `u=12a`, `v=12(a−b)`,
`W=34+8(a−1)+(b==1 ? 4 : 0)`, and `z=W−12`.
Set terminal crown top `T=v−8` for b=1, otherwise `T=v−6`.
Set queue tip `q=27` for a≤2, `39` for a=3, otherwise `45`.

| Note | Nominal anchor | Selection region                                                    |
| ---- | -------------- | ------------------------------------------------------------------- |
| 1    | (6,0)          | Left ribbon body, from left pitch edge to x=z; no fictitious square |
| 2    | (W−6,u)        | Ribbon toe at lower right, x=z…W, around the second pitch           |
| 3    | (W−6,v)        | Fitted upper terminal, including its optical crown and underside    |

Note 2's pitch is indicated by the low right terminal area of the ribbon,
independently of its toe's deepest point at u+9. Note 1's pitch is at the left
ribbon section: top −8 at the stem, with the lower edge meeting the stem at
+8.3. These anchors do not move when curvature or the adjacent terminal crown
is optically adjusted. On descents of three or more steps the ribbon's upper
edge passes below the nominal anchor at x=6 (by 0.1–2.9 units). This is an
expected consequence of anchors being nominal, not painted, positions
(ADR 0007): the pitch reads from the ribbon's top at the stem, and no anchor
consumer (signs, ledgers, placement, interval steps) assumes the anchor is
inked.

### Refined ribbon (porrectus-refinement)

The ribbon below supersedes the Climacus/Porrectus-stage sweep. It is the
owner-approved design B-eye-3.7 from the
[Porrectus refinement review](verification/porrectus-refinement/README.md).
The superseded command list, its specimens and its
[approved recipes](verification/climacus-porrectus/specimen-recipes.json)
remain the historical record. Every dimension above is unchanged: W, z, T,
q, the anchors, the targets, the bounds and the advance.

Each ribbon edge is one cubic with fixed end points. Its end slopes are
multiples of the edge's mean slope, and its handles are fractions of its run:

- **Upper edge.** From (0,−8) to (z,u−4.5), with mean slope `mU=(u+3.5)/z`,
  start slope `sU0=1.365·mU`, end slope `sU1=0.372·mU`, handles `0.2z` and
  `0.5z`.
- **Lower edge.** From the shoulder (1.5,8.3) to (z,u+7), with run `r=z−1.5`,
  mean slope `mL=(u−1.3)/r`, start slope `sL0=1.887·mL`, end slope
  `sL1=0.58·mL`, handles `0.3r` and `0.35r`.
- **Toe handle.** `h=min(3, 2/sL1)`, so the toe never passes u+9.

Trace the entire filled silhouette once, clockwise, with these commands:

```text
M0,−8
C(0.2z),(−8+0.2z·sU0) (0.5z),(u−4.5−0.5z·sU1) z,(u−4.5)
C(z+2.5),(u−4.5+2.5·sU1) (W−1.5),(u−2.2) (W−1.5),(u−6)
V(v+6)
C(W−1.5),(v+4.35) (z+1.5),(v+4.35) z,(v+5.6)
V(T+2)
Cz,(T+.6) (z+3),T (z+6),T
C(z+9),T W,(T+.6) W,(T+2)
V(u+6.2)
CW,(u+8.2) (W−1),(u+9) (W−2.5),(u+9)
C(W−5.5),(u+9) (z+h),(u+7+h·sL1) z,(u+7)
C(z−0.35r),(u+7−0.35r·sL1) (1.5+0.3r),(8.3+0.3r·sL0) 1.5,8.3
Vq H0 Z
```

The edges are steep at the stem and ease into the terminal. For a≤2 the
vertical ink weight falls from about 14.4 units near the shoulder to about 11.5
near the terminal column, and the perpendicular weight stays about 10–11.
Wider descents keep a broad pen's natural thinning: perpendicular weight about
8 at a=8. Measurements are in the review's
[`ribbon-weights.tsv`](verification/porrectus-refinement/specimens/ribbon-weights.tsv).
The upper edge continues tangentially into a flat lens-shaped eye about 3.7
units high, whose ends round into the right return. The lower edge sweeps
tangentially into a rounded toe whose lowest point is u+9.

The terminal selection path closes that same crown/right edge with the fitted
underside `V(v+6) H(W−1.5) C(W−1.5),(v+4.35) (z+1.5),(v+4.35) z,(v+5.6) Z`.
It is not the standalone Punctum path: it has a fitted lower return, protected
right connection and a two-unit optical lift for adjacent ascent. Its nominal
cell width remains 12, despite the reference's somewhat smaller terminal.
This equal-width choice is stylistic, not an assertion about `PunctumSmall`.

For note 1, take the upper cubic, close at `(z,u+7)`, follow the lower cubic
to `(1.5,8.3)`, then `(0,8.3)` and close. For note 2, begin at `(z,u−4.5)`,
follow the hook, go to `(W,u−6)`, follow the toe from `(W,u+6.2)` back to
`(z,u+7)` and close. The silhouette and the three regions are traced from one
set of segment commands in `neumes/porrectus.ts`. These closed interaction
regions introduce only colored selection boundaries; normal black paint always
comes from the single full silhouette. The initial queue is owned by note 1
but excluded from its selection contour. The narrow rising join belongs to the
terminal's control; no fourth control is created.

Complete bounds: x=0…W, y=`min(−8,T)`…`max(q,u+9)`.
Advance W+33. Lyric anchor x=6. Individual selection bounds are actual extrema
of their own paths. This was first recorded by browser measurement in the [proposal measurements](verification/climacus-porrectus/specimen-browser-results.json).
For the refined ribbon it is asserted analytically by
`layout/porrectus-contours.test.ts`. They are not substitute square cells at
nominal pitches.

For b=1 the ribbon is four units wider and the upper crown is two units higher,
protecting the small opening. For b>1 the right return lengthens while head
width stays fixed. For a>1 the ribbon grows horizontally and vertically; its
cubic controls scale with u and z. The queue plateau matches our simplified
Clivis-inspired profile, not the complete source stem schema. For a>5 or b>5,
continuing these formulas is **project extrapolation**, including curvature,
queue plateau and width growth. No font glyph cutoff or new semantic interval restriction is imposed.

## Climacus and Porrectus pointer ownership and feedback

Porrectus uses `m=(u+v)/2`:

| Control | Rectangular target (x,y,width,height) |
| ------- | ------------------------------------- |
| 1       | (−6, −14, z+6, max(q+6,u+15)+14)      |
| 2       | (z, m, 18, u+15−m)                    |
| 3       | (z, T−6, 18, m−(T−6))                 |

Thus the sweep left of the terminal column and initial queue select note 1;
the lower toe selects note 2; the upper terminal and exposed ascending return
select note 3. Every painted point belongs to a target. Exact shared edges
belong to the later note by SVG paint order. Rectangle corners also contain
some whitespace, as current padded controls do; that is intentional. Note 1's
broad region is deliberate and shown in the specimens. This mapping is approved.

Climacus keeps the first target at x=−6…c, y=−12…33, where
`c=(12+(6+h−7))/2`. Each descending target begins as a padded quadrilateral
at offsets `(−11,0),(−1,−16),(11,−1),(1,16)` around its nominal anchor.
Clip both to x≥c. Then partition at the oblique line
`(11/6)x+y=K`, where K is the average of `(11/6)cx+cy` for notes 2 and 3.
The earlier diamond owns the ≤ side; the later the ≥ side. This line lies
between the complete black contours even at (1,1). Store the resulting closed
polygons as `hitShape`, with their exact bounding boxes as `hitBounds`.
Painted diamond tips stay clickable and target interiors do not overlap.
Exact shared boundary belongs to the later note. All concrete polygon vertices
are recorded in the [approved recipes](verification/climacus-porrectus/specimen-recipes.json).

Selected-note feedback is stroke-only, following the actual head/diamond/ribbon
region; no white or colored head replaces normal ink. Whole-neume selection
continues to use complete painted bounds plus today's five-unit padding.
Keyboard focus follows the target contour (including polygonal targets), while
accessible labels, tab ordering,
pressed states, commands and pending-focus IDs remain owned by current code.
Controls remain three semantic notes in musical order, including Porrectus's
two ribbon pitches. Placement mode continues to disable committed targets and
remove them from tab order.

## Clefs (Stage 6A)

Original C/do geometry uses staff step s=12. F/fa shares that approved body
exactly, translated 0.20s right to preserve its existing right face. A separate,
overlapping attachment supplies a shallow left block with softened corners and
a gently tapered descending shaft. Both contours use the same winding so their
overlap fills once. The body, heel and reference-line opening are identical to
do; no scanned contour or font outline is shipped as an application glyph.
The attachment follows the musical F4 specimen from printed Solesmes
_Liber Usualis_, with the F3 instructional example as supporting evidence.

| Metric                                          | C/do              | F/fa              |
| ----------------------------------------------- | ----------------- | ----------------- |
| Horizontal ink extent, relative to anchor       | −0.48s…0.45s      | −1.30s…0.65s      |
| Vertical ink extent, relative to reference line | −1.62s…1.62s      | −1.62s…1.62s      |
| Occupied size at s=12                           | 11.16 × 38.88     | 23.40 × 38.88     |
| Padded hit bounds                               | s/2 on every side | s/2 on every side |

All Bézier controls lie inside the declared bounds, with extrema reached by
path endpoints; browser `getBBox()` independently checks the actual curve ink.
The small aperture straddles the reference staff line; translating between legal
lines changes y by 2s without changing contour or weight.

The clef anchor remains x=100. The first nominal note anchor is now x=150,
with its six-unit bearing: the ordinary leading ink gap is 38.6 units for do
and 36.2 for fa, down from 116.2. This puts it near the existing 33-unit gap
between independent neumes. The walker reserves 33 units from the larger of
the two clef right extents when considering leftward outgoing-reservation fits.
Measured lyric bearings can still increase the first anchor. Neume internal
geometry, inter-neume minima, lyric alignment and word-spacing rules are unchanged.
The extra musical room can change automatic system assignment.

The [shared-body adoption](verification/clefs/shared-body-adoption.md) records
the approved attachment comparison and production verification. The
[F-only follow-up](verification/clefs/refinement/f-review.md) remains historical
evidence for the superseded independent F contour.
The [earlier refinement review](verification/clefs/refinement/review.md) includes the
printed examples, measurements and actual-size C3/C4/F3/F4 comparisons. It
supersedes the earlier flag-like silhouettes, whose original screenshots remain
historical evidence. Visual fidelity is reviewed separately from bounds tests.
The [Gregorio clef convention](https://gregorio-project.github.io/gabc/#the-clef)
still supplies bottom-to-top line numbering; final owner visual acceptance
remains separate from numeric verification.

## Rhythmic signs (Stage 8A)

[Gregorio rhythmic signs](https://gregorio-project.github.io/gabc/details.html#rhythmic-signs)
and its [worked tutorial](https://gregorio-project.github.io/tutorial/tutorial-gabc-01.html)
supply qualitative note ownership, dots beside heads and contextual episema
placement. These are independently constructed project metrics, not GregorioTeX
optical rules or a promise of identical output.

Mora dots are circles of diameter 4. A space note uses its pitch row; a
line note uses the space above, with contextual exceptions. Singles start
5 units beyond the head cell; Porrectus singles trail the whole glyph by
3 units. A lower Podatus single on a line uses the space below for a one-step
ascent. Final Torculus and Climacus line singles use the space below, following
Gregorio's qualitative placement. A Clivis first-note single stays near its
upper head: heads and the left stem/connector partition the compound path's
empty right-hand area instead of treating its entire bounding box as filled.
This preserves the difference between first-only and second-only markings.

A supported pair is resolved together in one trailing column, starting 3 units
past the complete glyph. Sort its pitches: the lower line dot uses the space
below when the pitches are adjacent; other line dots use the space above.
Both dots retain their distinct affected-note modifier bounds. This follows
Gregorio's auctum-duplex writer and TeX pair composition rather than rendering
independent counts. Pair columns move together only for clearance from earlier
signs. Candidate columns are occupied right edges plus 3 units, with 2-unit
ink clearance. Single Punctum adds 9 units; ordinary Porrectus and pairs add
7 units. All signs enter shared bounds, advance and wrapping.

Horizontal episemata remain 12 × 2 rules centred on nominal note anchors.
Try 16, 22, 28, 34, 40 units above/below, preferring above at equal distance;
a conservative exterior fallback clears staff lines, occupied rectangles and
earlier signs. Its outer pair stands 16 units above the body (and above the
staff, 88 units over the bottom line) and 14 below it (and 16 below the
staff). In a group with no figure, when that pair is taken too, further
pairs follow outward 6 units apart, built only as needed. At most six are
used, 36 units beyond the outer pair, because at most three earlier
episemata lie within the 14 units at which episemata interfere; 2N + 1
for N placed is the loop's defensive limit (CN-5B-4 preflight;
[record](verification/cn-5b-4-rhythmic-signs/README.md)). Named figures
keep their candidates and throw an invariant error if those run out.
No requested episema is omitted. Separate strokes avoid unsafe bridges. Approved head silhouettes,
pitches and lyric anchors remain unchanged. Manual orientation and optical
joining remain deferred. See the [current comparison](verification/note-modifiers/conventional/README.md)
and [reference probes](verification/note-modifiers/rhythm-model/README.md).

## Authored forms (Stage 8B)

[Owner-clarified ADR 0019](adrs/0019-authored-note-forms-and-neume-contours.md)
selects the traditional connected middle-quilisma silhouette from Liber Usualis,
printed p. xxij, over Gregorio's ordinary separated initial punctum. See the
[retained source investigation](verification/note-shapes/README.md) and
[actual editor comparisons](verification/note-shapes/implementation.md).
Independent two-note quilisma-pes is deliberately permitted by the editor,
including without a preceding note; this is not a claim of traditional usage.

Standalone Virga repeats the approved Climacus virga's 12-unit head, 1.5-unit
right queue and tip at +27; nominal/lyric x=6, complete height=33. The selection
follows its head and the padded target includes its queue. Neutral Inclinatum
has vertices (7,-10), (14,0), (7,10), (0,0), nominal/lyric (7,0), and a measured
14×20 extent. The one-unit origin correction preserves the silhouette while
keeping input x equal to the left ink edge during lyric rebuilds and compaction.
Existing descending Climacus diamonds remain exactly unchanged.

For quilisma-pes let u=0 and v=-12Δ; for Scandicus set u=-12a,
v=-12(a+b) and upper-column offset h=10.5 (h=0 for pes). The jagged middle/lower
head occupies x=h…h+12, y=u-7…u+7, with three rising teeth and rounded lower
returns. The terminal keeps the approved crown vocabulary, with top v-10
for adjacent ascent and v-6 otherwise; its lower/inner returns are v+4/v+2
for adjacent ascent and v+6/v+4 otherwise. This optical adjacent lift protects
the opening above the teeth. Musical pitch anchors remain unchanged.

Scandicus's first head connects through the 1.5-unit right shaft to the left
of the quilisma; the quilisma's right shaft reaches the terminal. One traced
filled contour includes both joins, avoiding overlapping translucent bridge
pieces. Width is 22.5 for Scandicus, 12 for pes; lyric x stays 6. Adjacent/wider
intervals change shaft length; the terminal retains the interval-dependent
optical lift specified above rather than stretching the jagged head. Wider intervals are procedural
project extensions of the primary traditional silhouette, not claims of an exact
printed match at every interval. Ink bounds/advance include the whole contour.

First-note target ownership ends at x=h above the lower contact, then steps
right to x=18 below y=u+7.5 to include the whole lower head and its shaft.
The middle target ends at that same contact; its actual path-shaped neighbor
prevents overlapping target interiors. Within the upper column, ownership
splits at min((u+v)/2,u-7.5): the terminal owns the upper exposed shaft and
the quilisma owns its complete jagged head. Note selection paths remain head
contours rather than a new square replacement. Existing mora/episema placement
uses complete form ink, preserving collision clearance and affected-note identity.

## Vertical episema (Stage 8C)

[Accepted ADR 0020](adrs/0020-vertical-episema-presence-and-derived-placement.md)
keeps presence semantic and side derived. Actual Gregorio/Solesmes comparisons
and reproducible source files are in the [Stage 8C record](verification/vertical-episemata/README.md).
The independently constructed rule is 1.5 × 7 units: the existing stem weight,
shorter than a head. No substitute symbol, font outline or ownership label is used.

Resolve after existing signs. Try below then above; on each side try horizontal
anchor offsets 0, −9, +9, −15, +15, each with near-edge distances
10, 14, 18, 22, 26, 30 from nominal pitch. Keep the complete tick right of the
builder's existing left ink origin. Reject candidates within 2 units of occupied
head/shaft regions or earlier signs, or crossing a staff line's ±4-unit band. The wider staff clearance is based on
the [rendered stroke-weight investigation](verification/vertical-episemata/consolidation-and-weight.md):
fixed-width staff strokes previously visually joined space-note ticks at 320px.
For another note whose nominal x differs by at most 7 units, do not pass that
note's head: preserve 2 units on its nearer vertical edge. This prevents an
upper tick from migrating under the lower head and appearing to mark it.

Compound outer rectangles include empty space. The vertical pass conservatively
partitions the existing head regions, their 1.5-unit joining shafts and virga/
Clivis/Porrectus queues; the ribbon's constituent regions bound its sweep.
This is a collision partition of existing recipes, not alternate painted ink.
The search has at most 60 candidates per marked note, no exterior/unbounded
fallback, and never silently omits an authored tick. An exhausted search is an
explicit geometry error, covered by the supported interval/form/sign matrix.

These are project metrics, not GregorioTeX's font-specific optical formulas.
Gregorio sometimes uses another side or lateral offset; automatic placement is
not a facsimile promise. Manual orientation remains deferred, and owner visual
acceptance is separate from collision/bounds checks. Fixed inter-system/lyric
spacing and the pre-existing extreme-pitch limitations remain unchanged.

Vertical-tick screen rasterization is narrowly qualified in
[Accepted ADR 0020](adrs/0020-vertical-episema-presence-and-derived-placement.md#narrow-screen-rasterization-qualification-to-adr-0007):
the 1.5 × 7 vector recipe and all bounds remain unchanged, with at most half a
physical pixel of horizontal screen phase alignment. Print retains exact vector
ink. Under CSS `zoom`, the adapter corrects each tick parent's screen matrix
for Firefox's zoom-omitting `getScreenCTM()` (the same decision as pointer
conversion, `paintedScreenMatrix`) and scales the score viewport's own-pixel
clip metrics by its zoom (issue #146). See the [normal-size browser and print comparisons](verification/vertical-episemata/rasterization.md).

## B accidental metrics (Stage 8D)

Flat ink occupies 12 × 28 units, from nominal pitch y − 18 to y + 10;
natural ink occupies 8 × 39, from y − 20 to y + 19. Each default prefix reserves
20 units. Explicit placement starts at note anchor x − 5 and clears overlapping
ink outward: left for the first constituent, right for later constituents.
Lyric exclusions and any left overhang are resolved in the shared measured pass.
Hit padding (5 horizontal, 4 vertical) is reduced at adjacent ink midpoints.

These original procedural contours were compared with Greciliae 6.0.0 at a
12-unit staff step (approximately 12.34 × 28.11 and 8.23 × 38.67 respectively).
They are project contours, not a font facsimile. Staff lines remain visible,
as in Gregorio's default `hidealtlines=false` policy. See the retained
[printed/compiled/editor comparison](verification/b-accidentals/implementation.md).

## Liquescent figures (Stage 10B)

Units as for the ordinary recipes (12-unit head and staff step; y downward,
relative to the constituent's pitch centre). Constants live in
`liquescentMetrics`. Proportions were measured from Gregorio 6.0.0 renders at
1 unit ≈ 2.79 px (staff space 67 px) and checked qualitatively against the
_Liber Usualis_ p. xxij table and the _Completorium O.P._ 1949 p. 119 print
([research record](verification/liquescent-notation/README.md)).

| Constant                             | Value                                   | Source                                          |
| ------------------------------------ | --------------------------------------- | ----------------------------------------------- |
| Epiphonus horn top / body top / base | −10 / −5 / +9.4                         | Gregorio `PesOneDeminutus` −10 / −4.8 / +9.3    |
| Diminutive terminal extent           | −5.2 to +3.8 around its pitch, x 5.6–12 | Gregorio −5.2…+3.8 (Δ1 and Δ3), ≈5.7 units wide |
| Cephalicus terminal                  | −3.2 to +6.1 around the lower pitch     | Gregorio `FlexusOneDeminutus` −3.2…+6.1         |
| Cephalicus left stem                 | `clivisStemLength`                      | Gregorio ≈ 25.6 at Δ1 (project 27)              |
| Connecting stroke                    | x 10.5–12                               | ordinary Podatus/Clivis stroke                  |
| Augmentative head offset             | 10.5 (all intervals)                    | ordinary wider Clivis; Gregorio op heads abut   |
| Augmentative tail                    | 1.2 wide; bottom = upper pitch + 18     | Gregorio op ≈ +18 at Δ1 and Δ3 (constant)       |

Observed evidence covers seconds (print) and seconds to fifths (Gregorio,
both fonts, line and space starts). Wider valid intervals use the same
constructions: stems and strokes lengthen, terminals and tail stay
pitch-anchored (documented extrapolation, not historical evidence).

## Ledger lines (Stage 11A)

Neume ledger lines reuse the custos metrics unchanged (`ledger-lines.ts`).
They are proposed project conventions for owner visual acceptance, based on
the [Stage 11A plan](plans/stage-11a-neume-ledger-lines.md#motivation-and-evidence)
(Liber Usualis p. xvij supplementary lines; GregoBase #4577 for the Et Jesum
pitches), not measured from any printed edition.

| Property            | Project value                                               |
| ------------------- | ----------------------------------------------------------- |
| Stroke thickness    | 1.5 units (`s/8`, as stems and custos ledgers)              |
| Overhang            | 3 units each side of the pitch-bearing column               |
| Spacing             | 24 units (one staff-line interval)                          |
| Required levels     | -2, -4, … through the last even position at or above p ≤ -2 |
|                     | 8, 10, … through the last even position at or below p ≥ 8   |
| Ordinary head       | 12-unit column → 18-unit ledger                             |
| Diamond (inclinata) | 14-unit column → 20-unit ledger                             |
| Reduced terminal    | its own head contour (e.g. 6.4 units → 12.4-unit ledger)    |
| Ribbon endpoint     | nominal 12-unit cell about its anchor → 18-unit ledger      |

Merging is per neume: overlapping or touching overhung intervals at one level
form a single stroke (for example the three 18-unit-pitch Tristropha heads,
whose 3-unit overhangs touch, give one 54-unit stroke); a positive gap is
never bridged. Several levels beyond one Liber Usualis supplementary line are
an intentional editor extension for distant valid pitches, not a historical
Solesmes claim.

Optical adjustments: none to the ledger itself. A ledger may make a neume
wider (bounds and advance include it) and, when it overhangs the first head,
moves the whole body 3 units right inside its ink box. Signs keep their
ordinary placement rules and treat ledger strokes as ink: a horizontal
episema whose nominal 16-unit position above a note just below a ledger would
touch that stroke follows the existing above-then-below order and takes the
same distance below; a vertical episema moves to its next clear distance.

## Vertical system metrics (Stage 11B)

Project conventions (ADR 0028), in the canonical system-local frame (system
top 0, bottom staff line 124, staff lines 24 units apart). The full contract
and formulas are in
[layout and rendering](layout-and-rendering.md#dynamic-vertical-system-layout-stage-11b).

| Property                   | Project value                                    |
| -------------------------- | ------------------------------------------------ |
| Minimum system height      | 220                                              |
| Inter-system gap           | 24                                               |
| Ordinary lyric baseline    | 180                                              |
| Lyric row                  | 20 above / 5 below the baseline (20-unit font)   |
| Music-to-lyric clearance   | 3 (formerly the sign-band clearance)             |
| Ink-to-system-edge padding | 12                                               |
| Room below the lyric row   | 35                                               |
| Canonical maximum band     | 1,200 beyond the canonical 220-unit system edges |
| Resolved band (clip)       | canonical band ∩ the system's measured box       |

The lyric row is a fixed reservation. In the available Linux Chromium and
Firefox the lyric stack resolves to Liberation Serif; there accented Latin
capitals reached 19 units of ascent and descenders 5 units of descent (a
zero descent margin). Georgia and Times New Roman on other platforms were not
measured. A low punctum at -3 (ledger at -2; head ink 154–166) lowers its
system's baseline by 9 units (ink bottom 166 → baseline 189, height 229).
