import { describe, expect, it } from 'vitest';
import {
  clientToSvgPoint,
  paintedScreenMatrix,
  type ScreenMatrix,
} from './client-to-svg-point';

const viewBox = { width: 720, height: 220 };

const apply = (m: ScreenMatrix, x: number, y: number) => ({
  x: m.a * x + m.c * y + m.e,
  y: m.b * x + m.d * y + m.f,
});

// The painted border box of a viewBox drawn with matrix `m`, plus a 1 CSS px
// border on each side scaled by `scale` client px per CSS px.
function paintedBox(m: ScreenMatrix, scale: number) {
  const corners = [
    apply(m, 0, 0),
    apply(m, viewBox.width, 0),
    apply(m, 0, viewBox.height),
    apply(m, viewBox.width, viewBox.height),
  ];
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  return {
    width: Math.max(...xs) - Math.min(...xs) + 2 * scale,
    height: Math.max(...ys) - Math.min(...ys) + 2 * scale,
  };
}

// Firefox's reported matrix under CSS zoom: the zoom left out of the
// linear part, the translation kept.
const omittingZoom = (m: ScreenMatrix, zoom: number): ScreenMatrix => ({
  a: m.a / zoom,
  b: m.b / zoom,
  c: m.c / zoom,
  d: m.d / zoom,
  e: m.e,
  f: m.f,
});

const rotatedSkewed = (scale: number): ScreenMatrix => {
  const r = (4 * Math.PI) / 180;
  const k = Math.tan((-3 * Math.PI) / 180);
  // rotate(4deg) skewX(-3deg), then uniform scale, then a translation.
  return {
    a: scale * Math.cos(r),
    b: scale * Math.sin(r),
    c: scale * (Math.cos(r) * k - Math.sin(r)),
    d: scale * (Math.sin(r) * k + Math.cos(r)),
    e: -33.5,
    f: 742.9,
  };
};

const cases: { name: string; truth: ScreenMatrix; zoom: number }[] = [
  {
    name: '150% CSS zoom',
    truth: { a: 1.8645, b: 0, c: 0, d: 1.8645, e: 49, f: 746.4 },
    zoom: 1.5,
  },
  { name: 'rotated and skewed at 150%', truth: rotatedSkewed(1.86), zoom: 1.5 },
  {
    name: 'nested 1.8 zoom, scaled score',
    truth: { a: 1.6776, b: 0, c: 0, d: 1.6776, e: 60, f: 900 },
    zoom: 1.8,
  },
  {
    name: '67% CSS zoom',
    truth: { a: 0.83, b: 0, c: 0, d: 0.83, e: 10, f: 20 },
    zoom: 0.67,
  },
];

describe('paintedScreenMatrix', () => {
  for (const { name, truth, zoom } of cases) {
    const painted = paintedBox(truth, zoom);

    it(`${name}: restores the zoom a reported matrix omits (Firefox)`, () => {
      const fixed = paintedScreenMatrix(
        omittingZoom(truth, zoom),
        viewBox,
        painted,
        zoom,
      );
      for (const key of ['a', 'b', 'c', 'd', 'e', 'f'] as const)
        expect(fixed[key]).toBeCloseTo(truth[key], 9);
    });

    it(`${name}: keeps a reported matrix that includes the zoom (Chromium)`, () => {
      expect(paintedScreenMatrix(truth, viewBox, painted, zoom)).toBe(truth);
    });

    it(`${name}: the corrected inverse returns the painted user point`, () => {
      const fixed = paintedScreenMatrix(
        omittingZoom(truth, zoom),
        viewBox,
        painted,
        zoom,
      );
      const client = apply(truth, 186.5, 52);
      const point = clientToSvgPoint(fixed, client.x, client.y);
      expect(point?.x).toBeCloseTo(186.5, 9);
      expect(point?.y).toBeCloseTo(52, 9);
    });
  }

  it('uses browser readings: Firefox 150% CSS zoom at 1440px is corrected, Chromium is kept', () => {
    const painted = { width: 1344, height: 412.05 };
    const firefox = { a: 1.243, b: 0, c: 0, d: 1.243, e: 49.009, f: 746.4 };
    const chromium = { a: 1.864, b: 0, c: 0, d: 1.864, e: 49.014, f: 707.3 };
    expect(paintedScreenMatrix(firefox, viewBox, painted, 1.5).a).toBeCloseTo(
      1.8645,
      9,
    );
    expect(paintedScreenMatrix(chromium, viewBox, painted, 1.5)).toBe(chromium);
  });

  it('returns the reported matrix without zoom, with an invalid zoom, or with nothing measurable', () => {
    const reported = { a: 1.24, b: 0, c: 0, d: 1.24, e: 273, f: 600 };
    const painted = paintedBox(reported, 1);
    expect(paintedScreenMatrix(reported, viewBox, painted, 1)).toBe(reported);
    for (const zoom of [Number.NaN, 0, -1, Number.POSITIVE_INFINITY])
      expect(paintedScreenMatrix(reported, viewBox, painted, zoom)).toBe(
        reported,
      );
    expect(
      paintedScreenMatrix(reported, viewBox, { width: 0, height: 0 }, 1.5),
    ).toBe(reported);
    expect(
      paintedScreenMatrix(reported, { width: 0, height: 0 }, painted, 1.5),
    ).toBe(reported);
  });
});

describe('clientToSvgPoint', () => {
  it('inverts a translated, rotated and skewed matrix', () => {
    const m = rotatedSkewed(1.3);
    const client = apply(m, -12.25, 300.5);
    const point = clientToSvgPoint(m, client.x, client.y);
    expect(point?.x).toBeCloseTo(-12.25, 9);
    expect(point?.y).toBeCloseTo(300.5, 9);
  });

  it('gives no point for a non-invertible matrix or non-finite input', () => {
    expect(
      clientToSvgPoint({ a: 1, b: 2, c: 2, d: 4, e: 0, f: 0 }, 5, 5),
    ).toBeNull();
    expect(
      clientToSvgPoint({ a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 }, 5, 5),
    ).toBeNull();
    const identity = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    expect(clientToSvgPoint(identity, Number.NaN, 5)).toBeNull();
    expect(
      clientToSvgPoint({ ...identity, a: Number.POSITIVE_INFINITY }, 5, 5),
    ).toBeNull();
  });
});
