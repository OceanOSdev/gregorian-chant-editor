/**
 * The CN-5B activation switch (owner decision O1; CN-5B plan, section 2):
 * whether a valid group may have no named figure. It is false in deployed
 * production until CN-5B-8, which sets it true and deletes it.
 *
 * It is the only activation mechanism, and a compile-time constant: no
 * toggle, URL parameter, stored preference or environment variable reaches
 * it. Only `validateGroup` consults it (and, from CN-5B-6, the choice of
 * native writer). Tests reach the enabled state by replacing this module
 * (`vi.mock`), never by changing it; `open-groups.test.ts` asserts that the
 * value in source is false.
 */
export const openGroupsActive: boolean = false;
