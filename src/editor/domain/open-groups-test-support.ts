import { vi } from 'vitest';

/**
 * Test-only (CN-5B plan, section 2): loads fresh copies of the modules that
 * `load` imports, with the activation switch module replaced by one whose
 * `openGroupsActive` is `active`. Each call gets its own module graph, so a
 * suite can run the same cases through the disabled and the enabled domain
 * side by side. Never imported by production code.
 *
 * `load` must import with `import()` from the calling test file, so that
 * its paths resolve there.
 */
export async function inSwitchState<T>(
  active: boolean,
  load: () => Promise<T>,
): Promise<T> {
  vi.resetModules();
  vi.doMock('./open-groups', () => ({ openGroupsActive: active }));
  try {
    return await load();
  } finally {
    vi.doUnmock('./open-groups');
  }
}
