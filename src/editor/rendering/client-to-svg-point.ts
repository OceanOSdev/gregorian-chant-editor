/**
 * The 2D components of an SVG screen matrix (`DOMMatrix` order): client
 * point = (a·x + c·y + e, b·x + d·y + f) for SVG user point (x, y).
 */
export interface ScreenMatrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export interface ClientSize {
  width: number;
  height: number;
}

export interface SvgUserPoint {
  x: number;
  y: number;
}

/**
 * The sum of the width and height of the client-space box that `matrix`
 * gives a `width` × `height` user-space rectangle. It is exact for any
 * affine transform (rotation and skew included) and does not depend on the
 * translation.
 */
function mappedExtent(matrix: ScreenMatrix, size: ClientSize): number {
  const { a, b, c, d } = matrix;
  return (
    Math.abs(a) * size.width +
    Math.abs(c) * size.height +
    Math.abs(b) * size.width +
    Math.abs(d) * size.height
  );
}

/**
 * The client-from-SVG matrix of an outer `<svg>` where it is painted, from
 * its reported `getScreenCTM()` (issue #139).
 *
 * Under an effective CSS `zoom` `zoom` (`Element.currentCSSZoom`), the true
 * matrix is `[zoom · L | t]`. Chromium reports it. Firefox reports `[L | t]`:
 * the same translation, with the zoom left out of the linear part, while
 * painting, client rects, hit testing and event client coordinates all
 * include it. The two readings make every mapped shape differ in size by
 * exactly `zoom`, so the matrix whose mapped `viewBox` extent is nearer (by
 * ratio) to the painted client box `painted` is the one used. The painted
 * box is the border box, a few pixels larger than the viewBox; that bias is
 * far smaller than any zoom worth correcting.
 *
 * With no zoom (1), an invalid zoom (an engine without `currentCSSZoom`), or
 * nothing measurable, the reported matrix is returned unchanged.
 */
export function paintedScreenMatrix(
  reported: ScreenMatrix,
  viewBox: ClientSize,
  painted: ClientSize,
  zoom: number,
): ScreenMatrix {
  if (!Number.isFinite(zoom) || zoom <= 0 || zoom === 1) return reported;
  const ratio =
    (painted.width + painted.height) / mappedExtent(reported, viewBox);
  if (!Number.isFinite(ratio) || ratio <= 0) return reported;
  const omitsZoom =
    Math.abs(Math.log(ratio / zoom)) < Math.abs(Math.log(ratio));
  if (!omitsZoom) return reported;
  return {
    a: reported.a * zoom,
    b: reported.b * zoom,
    c: reported.c * zoom,
    d: reported.d * zoom,
    e: reported.e,
    f: reported.f,
  };
}

/**
 * The SVG user point painted at a client point, by inverting `matrix`. A
 * non-invertible matrix or a non-finite result gives null.
 */
export function clientToSvgPoint(
  matrix: ScreenMatrix,
  clientX: number,
  clientY: number,
): SvgUserPoint | null {
  const { a, b, c, d, e, f } = matrix;
  const determinant = a * d - b * c;
  if (!Number.isFinite(determinant) || determinant === 0) return null;
  const dx = clientX - e;
  const dy = clientY - f;
  const x = (d * dx - c * dy) / determinant;
  const y = (a * dy - b * dx) / determinant;
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}
