import { vi } from 'vitest';

/**
 * Test-only (CN-5B plan, section 2): loads fresh copies of the modules that
 * `load` imports, with the activation switch module replaced by one whose
 * `openGroupsActive` is `active`. Each call gets its own module graph, so a
 * suite can run the same cases through the disabled and the enabled domain
 * side by side. Never imported by production code.
 *
 * `load` must import with `import()` from the calling test file, so that
 * its paths resolve there. The replacement stays registered after the call
 * (each call replaces the previous one): an unmock between two calls was
 * found to race with the next mock on a cold transform cache, leaving the
 * second graph on the real module. The switch value is read back from the
 * loaded graph, so a wrong state fails loudly rather than silently.
 */
export async function inSwitchState<T>(
  active: boolean,
  load: () => Promise<T>,
): Promise<T> {
  vi.resetModules();
  vi.doMock('./open-groups', () => ({ openGroupsActive: active }));
  const loaded = await load();
  const { openGroupsActive } = await import('./open-groups');
  if (openGroupsActive !== active)
    throw new Error(
      `The switch module was not replaced: ${openGroupsActive}, not ${active}`,
    );
  return loaded;
}
