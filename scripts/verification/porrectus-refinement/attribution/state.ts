/**
 * Shared attribution state: which recipe the redirected `buildPorrectus`
 * draws ('old' = replica of the superseded master recipe, 'new' = the
 * production recipe; 'new' outside the comparisons), and every
 * (superseded, refined) path pair a single recipe call produced.
 */
export interface Attribution {
  mode: 'old' | 'new';
  readonly pairs: Set<string>;
  lines: number;
  changed: number;
}

/** `ATTRIBUTION_RETURN=old` returns superseded lines, for master's pins. */
export const returnOld = process.env.ATTRIBUTION_RETURN === 'old';

const key = '__porrectusAttribution';
const store = globalThis as typeof globalThis & { [key]?: Attribution };

export function attribution(): Attribution {
  store[key] ??= {
    mode: returnOld ? 'old' : 'new',
    pairs: new Set(),
    lines: 0,
    changed: 0,
  };
  return store[key];
}

export const pair = (old: string, next: string) => `${old}\u0000${next}`;

/**
 * True when two values are identical except for `d` strings, and each
 * differing `d` is an (approved, refined) pair of one Porrectus recipe call.
 */
export function attributable(old: unknown, next: unknown, key = ''): boolean {
  if (key === 'd' && typeof old === 'string' && typeof next === 'string')
    return old === next || attribution().pairs.has(pair(old, next));
  if (Array.isArray(old) && Array.isArray(next))
    return (
      old.length === next.length &&
      old.every((item, i) => attributable(item, next[i]))
    );
  if (
    old !== null &&
    next !== null &&
    typeof old === 'object' &&
    typeof next === 'object' &&
    !Array.isArray(old) &&
    !Array.isArray(next)
  ) {
    const a = Object.keys(old);
    const b = Object.keys(next);
    return (
      a.join() === b.join() &&
      a.every((k) =>
        attributable(
          (old as Record<string, unknown>)[k],
          (next as Record<string, unknown>)[k],
          k,
        ),
      )
    );
  }
  return Object.is(old, next);
}
