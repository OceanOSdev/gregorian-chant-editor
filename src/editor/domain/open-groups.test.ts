import { describe, expect, it } from 'vitest';
import { staffPosition, type NoteGroup } from './chant-document';
import { validateGroup } from './neume';
import { openGroupsActive } from './open-groups';
import { inSwitchState } from './open-groups-test-support';
import { documentOf } from '../commands/structural-neume-test-support';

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

  it('is imported by the domain validity check and the writer selection alone', () => {
    // CN-5B-6 (owner decision O4): the native writer's version is the one
    // other consumer, and it reads the switch exactly once, to choose v10 or
    // v11. Nothing else in production names it.
    expect(productionMatching(/open-groups'/)).toEqual([
      '/src/editor/domain/neume.ts',
      '/src/editor/persistence/native-document.ts',
    ]);
    const writer = sources['/src/editor/persistence/native-document.ts'];
    expect(writer.match(/openGroupsActive/g)).toHaveLength(2);
    expect(writer).toMatch(
      /^import \{ openGroupsActive \} from '\.\.\/domain\/open-groups';$/m,
    );
    expect(writer).toMatch(
      /export const currentSchemaVersion: 10 \| 11 = openGroupsActive\s*\?\s*nativeSchemaVersion\s*:\s*legacySchemaVersion;/,
    );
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

  it('reaches a browser only through the Playwright launcher, into an ignored directory', () => {
    // CN-5B-5: the enabled dev fixture and optimized build. The launcher
    // alone substitutes the module; its enabled builds write below
    // .playwright/, which Git ignores; no workflow and no application source
    // names the substitution.
    const files: Record<string, string> = import.meta.glob(
      [
        '/tests/e2e/support/vite-server.mjs',
        '/playwright.config.ts',
        '/.gitignore',
        '/.github/workflows/*.yml',
      ],
      { query: '?raw', import: 'default', eager: true },
    );
    const launcher = files['/tests/e2e/support/vite-server.mjs'];
    expect(launcher).toMatch(/export const openGroupsActive = true;/);
    expect(launcher).toMatch(/must write below \.playwright\//);
    const config = files['/playwright.config.ts'];
    const enabled = config
      .split('\n')
      .filter((line) => /command:.*--open-groups/.test(line));
    expect(enabled).toHaveLength(2);
    expect(config).toMatch(/openGroupsOut = '\.playwright\/open-groups-dist'/);
    expect(files['/.gitignore']).toMatch(/^\.playwright\/$/m);
    const workflows = Object.entries(files).filter(([path]) =>
      path.startsWith('/.github/workflows/'),
    );
    expect(workflows.length).toBeGreaterThan(0);
    // No workflow passes the launcher's substitution flag or builds the
    // application itself with it enabled.
    for (const [, text] of workflows) expect(text).not.toMatch(/--open-groups/);
    expect(files['/.github/workflows/pages.yml']).not.toMatch(
      /playwright|open-?groups/i,
    );
    // Hosted CI may select the isolated enabled test projects by name, and
    // only through Playwright, so the config alone builds and serves them.
    // The enabled output directory appears there only in the cleanup check
    // and the failure artifacts are only reports and results.
    const ci = files['/.github/workflows/ci.yml'];
    const lines = ci.split('\n');
    const naming = lines.filter((line) => /open-?groups/i.test(line));
    expect(naming.length).toBeGreaterThan(0);
    for (const line of naming)
      expect(line).toMatch(
        /^\s*#|npx playwright test --project=chromium-open-groups --project=firefox-open-groups|for project in chromium-open-groups firefox-open-groups|pgrep -af/,
      );
    expect(lines.filter((line) => /open-groups-dist/.test(line))).toEqual([
      expect.stringMatching(/^\s*if pgrep -af /),
    ]);
    expect(ci).not.toMatch(/upload-pages-artifact|deploy-pages/);
    for (const [path, text] of workflows)
      if (path !== '/.github/workflows/ci.yml')
        expect(text).not.toMatch(/open-?groups/i);
    expect(
      Object.entries(sources)
        .filter(([, text]) =>
          /openGroupsActive\s*(:\s*boolean\s*)?=\s*true/.test(text),
        )
        .map(([path]) => path),
    ).toEqual([]);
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

describe('the dual-state test loader (open-groups-test-support.ts)', () => {
  const unnamed = (): NoteGroup => ({
    id: 'g',
    notes: [
      { id: 'a', staffPosition: staffPosition(0) },
      { id: 'b', staffPosition: staffPosition(0) },
      { id: 'c', staffPosition: staffPosition(1) },
    ],
  });

  it('loads each requested state, alternating, with every graph independent', async () => {
    // Cold-cache regression: the loader once left a second graph on the real
    // module. Alternate states, keep every graph, then check each one
    // through a command, so a graph that changed after loading also fails.
    const graphs: {
      active: boolean;
      insert: typeof import('../commands/insert-neume');
    }[] = [];
    for (const active of [true, false, true, false, true])
      graphs.push({
        active,
        insert: await inSwitchState(
          active,
          () => import('../commands/insert-neume'),
        ),
      });
    expect(new Set(graphs.map((g) => g.insert)).size).toBe(graphs.length);
    const document = documentOf([]);
    for (const { active, insert } of graphs) {
      const after = insert.insertNeume(document, unnamed(), 0);
      expect(after !== document).toBe(active);
    }
  });

  it("leaves the file's own static graph disabled", async () => {
    await inSwitchState(true, () => import('./neume'));
    // The statically imported modules were loaded before any replacement.
    expect(openGroupsActive).toBe(false);
    expect(validateGroup(unnamed()).rejection).toBe('unsupported-contour');
  });

  it('is used by test files only, and only it replaces the switch', () => {
    const importers = Object.entries(sources)
      .filter(([, text]) => /open-groups-test-support'/.test(text))
      .map(([path]) => path);
    expect(importers.length).toBeGreaterThan(0);
    for (const path of importers) expect(path).toMatch(/\.test\.tsx?$/);
    // No other file mocks a module: the substitution lives in one place.
    expect(
      Object.entries(sources)
        .filter(([, text]) => /vi\.(doMock|mock)\(/.test(text))
        .map(([path]) => path),
    ).toEqual(['/src/editor/domain/open-groups-test-support.ts']);
  });
});
