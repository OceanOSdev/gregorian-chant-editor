import { describe, expect, it } from 'vitest';
import { staffPosition, type NoteGroup } from './chant-document';
import { validateGroup } from './neume';
import { openGroupsActive } from './open-groups';
import { inSwitchState } from './open-groups-test-support';

// CN-5B plan, section 2 (owner decision O1): the switch is false in source,
// only the domain consults it, and nothing in the build can change it.

// Every application source file and the deployment inputs, as text.
const sources: Record<string, string> = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const deployment: Record<string, string> = import.meta.glob(
  ['/vite.config.ts', '/package.json', '/.github/workflows/pages.yml'],
  { query: '?raw', import: 'default', eager: true },
);

const isTestOnly = (path: string) =>
  /\.test\.tsx?$/.test(path) || /test-support\.ts$/.test(path);

/** Production source files whose text matches `pattern`. */
const productionMatching = (pattern: RegExp) =>
  Object.entries(sources)
    .filter(([path, text]) => !isTestOnly(path) && pattern.test(text))
    .map(([path]) => path);

describe('the CN-5B activation switch', () => {
  it('is false in source', () => {
    expect(openGroupsActive).toBe(false);
    expect(sources['/src/editor/domain/open-groups.ts']).toMatch(
      /^export const openGroupsActive: boolean = false;$/m,
    );
  });

  it('is imported by the domain validity check alone', () => {
    expect(productionMatching(/open-groups'/)).toEqual([
      '/src/editor/domain/neume.ts',
    ]);
  });

  it('has no build, environment or URL path to it', () => {
    // The application's Vite configuration, its package scripts and the Pages
    // workflow do not name it; production code reads no environment value.
    expect(Object.keys(deployment).sort()).toEqual([
      '/.github/workflows/pages.yml',
      '/package.json',
      '/vite.config.ts',
    ]);
    for (const text of Object.values(deployment))
      expect(text).not.toMatch(/open-?groups|openGroupsActive/i);
    expect(productionMatching(/import\.meta\.env|process\.env/)).toEqual([]);
  });

  it('decides validity: unnamed groups are refused with it off, accepted with it on', async () => {
    const unnamed: NoteGroup = {
      id: 'g',
      notes: [
        { id: 'a', staffPosition: staffPosition(0) },
        { id: 'b', staffPosition: staffPosition(0) },
        { id: 'c', staffPosition: staffPosition(1) },
      ],
    };
    expect(validateGroup(unnamed)).toEqual({
      figure: null,
      rejection: 'unsupported-contour',
    });
    const enabled = await inSwitchState(true, () => import('./neume'));
    expect(enabled.validateGroup(unnamed)).toEqual({
      figure: null,
      rejection: null,
    });
    const disabled = await inSwitchState(false, () => import('./neume'));
    expect(disabled.validateGroup(unnamed).rejection).toBe(
      'unsupported-contour',
    );
  });
});
