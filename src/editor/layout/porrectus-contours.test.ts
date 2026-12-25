import { describe, expect, it } from 'vitest';
import { staffPosition } from '../domain/chant-document';
import { buildPorrectus } from './neumes/porrectus';
import type { InkShape, LayoutBounds } from './neumes/shared';

type Point = readonly [number, number];

/** Roots in (0, 1) of a t² + b t + c. */
function unitRoots(a: number, b: number, c: number): number[] {
  if (Math.abs(a) < 1e-12)
    return Math.abs(b) < 1e-12 ? [] : [-c / b].filter((t) => t > 0 && t < 1);
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return [];
  const r = Math.sqrt(discriminant);
  return [(-b - r) / (2 * a), (-b + r) / (2 * a)].filter((t) => t > 0 && t < 1);
}

/** Interior extrema of a cubic Bézier, per axis, from its derivative's roots. */
function cubicExtrema(p: readonly Point[]): Point[] {
  const axis = (k: 0 | 1) => {
    const [p0, p1, p2, p3] = p.map((point) => point[k]);
    const d0 = p1 - p0;
    const d1 = p2 - p1;
    const d2 = p3 - p2;
    return unitRoots(d0 - 2 * d1 + d2, 2 * (d1 - d0), d0);
  };
  return [...axis(0), ...axis(1)].map((t) => {
    const m = 1 - t;
    const at = (k: 0 | 1) =>
      m ** 3 * p[0][k] +
      3 * m * m * t * p[1][k] +
      3 * m * t * t * p[2][k] +
      t ** 3 * p[3][k];
    return [at(0), at(1)];
  });
}

/** Interior extrema of a quadratic Bézier. */
function quadraticExtrema(p: readonly Point[]): Point[] {
  const axis = (k: 0 | 1) => {
    const d0 = p[1][k] - p[0][k];
    const d1 = p[2][k] - p[1][k];
    return d0 === d1 ? [] : [d0 / (d0 - d1)].filter((t) => t > 0 && t < 1);
  };
  return [...axis(0), ...axis(1)].map((t) => {
    const m = 1 - t;
    const at = (k: 0 | 1) =>
      m * m * p[0][k] + 2 * m * t * p[1][k] + t * t * p[2][k];
    return [at(0), at(1)];
  });
}

/**
 * Analytical extent of an absolute path of M, L, H, V, C, Q and Z commands:
 * every segment end point plus every curve's interior extrema.
 */
function pathExtent(d: string): LayoutBounds {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const points: Point[] = [];
  let i = 0;
  let command = '';
  let current: Point = [0, 0];
  const next = () => Number(tokens[i++]);
  const pair = (): Point => [next(), next()];
  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i] ?? '')) command = tokens[i++] ?? '';
    switch (command) {
      case 'M':
      case 'L':
        current = pair();
        break;
      case 'H':
        current = [next(), current[1]];
        break;
      case 'V':
        current = [current[0], next()];
        break;
      case 'C': {
        const curve = [current, pair(), pair(), pair()];
        points.push(...cubicExtrema(curve));
        current = curve[3];
        break;
      }
      case 'Q': {
        const curve = [current, pair(), pair()];
        points.push(...quadraticExtrema(curve));
        current = curve[2];
        break;
      }
      case 'Z':
        continue;
      default:
        throw new Error(`Unsupported path command ${command}`);
    }
    points.push(current);
  }
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

function expectExtent(shape: InkShape, label: string) {
  if (shape.kind !== 'path') throw new Error(`${label}: expected a path`);
  const actual = pathExtent(shape.d);
  const { bounds } = shape;
  // Floating-point slack only: extrema are solved, not sampled.
  const tolerance = 1e-9;
  expect(Math.abs(actual.x - bounds.x), label).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(actual.y - bounds.y), label).toBeLessThanOrEqual(tolerance);
  expect(
    Math.abs(actual.x + actual.width - bounds.x - bounds.width),
    label,
  ).toBeLessThanOrEqual(tolerance);
  expect(
    Math.abs(actual.y + actual.height - bounds.y - bounds.height),
    label,
  ).toBeLessThanOrEqual(tolerance);
}

describe('refined Porrectus contours (porrectus-refinement)', () => {
  it('declared ink and selection bounds equal the analytical extrema', () => {
    let cases = 0;
    for (let a = 1; a <= 8; a++)
      for (let b = 1; b <= 8; b++)
        for (const first of [-4, 3, 10])
          for (const leftX of [0, 13.37])
            // Ordinary stems, and the lengthened stems of a rising Porrectus
            // or Torculus resupinus, down to the shortest (one step + 6).
            for (const stem of [undefined, 18, 30, 66]) {
              const positions = [first, first - a, first - a + b].map(
                staffPosition,
              );
              const g = buildPorrectus(positions, leftX, 140, stem);
              const label = `(${a},${b}) from ${first} at ${leftX}, stem ${stem ?? 'own'}`;
              g.ink.forEach((shape) => expectExtent(shape, `${label} ink`));
              g.notes.forEach((n, index) =>
                expectExtent(n.head, `${label} selection ${index + 1}`),
              );
              cases++;
            }
    expect(cases).toBe(1536);
  });

  it('the ribbon meets the stem above its end, even at the shortest lengthened stem', () => {
    for (let a = 1; a <= 8; a++) {
      const g = buildPorrectus(
        [4, 4 - a, 5 - a].map(staffPosition),
        0,
        140,
        18,
      );
      const shape = g.ink[0];
      if (shape?.kind !== 'path') throw new Error('Expected a path');
      // `… C… 1.5,<shoulder> V<stem end> H0 Z`.
      const match = /1\.5,(-?[\d.]+) V(-?[\d.]+) H/.exec(shape.d);
      expect(match).not.toBeNull();
      expect(Number(match?.[2])).toBeGreaterThan(Number(match?.[1]));
    }
  });
});
