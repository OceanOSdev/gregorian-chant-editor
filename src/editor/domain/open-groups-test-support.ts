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
 * second graph on the real module.
 *
 * So a wrong state fails loudly rather than silently, the loaded graph is
 * checked twice before it is returned. The switch value it holds must be
 * `active`. Its own `validateGroup`, the one instance every module of
 * the graph shares, must also behave in that state on a probe: an unnamed
 * group (0, 0, 1) is refused for its contour with the switch off and
 * valid with it on.
 */
export async function inSwitchState<T>(
  active: boolean,
  load: () => Promise<T>,
): Promise<T> {
  vi.resetModules();
  vi.doMock('./open-groups', () => ({ openGroupsActive: active }));
  const loaded = await load();
  const [{ openGroupsActive }, { validateGroup }, { staffPosition }] =
    await Promise.all([
      import('./open-groups'),
      import('./neume'),
      import('./chant-document'),
    ]);
  if (openGroupsActive !== active)
    throw new Error(
      `The switch module was not replaced: ${openGroupsActive}, not ${active}`,
    );
  const probe = validateGroup({
    id: 'probe',
    notes: [
      { id: 'p0', staffPosition: staffPosition(0) },
      { id: 'p1', staffPosition: staffPosition(0) },
      { id: 'p2', staffPosition: staffPosition(1) },
    ],
  }).rejection;
  if (probe !== (active ? null : 'unsupported-contour'))
    throw new Error(
      `The loaded domain does not behave with the switch ${active ? 'on' : 'off'}: ${probe}`,
    );
  return loaded;
}
