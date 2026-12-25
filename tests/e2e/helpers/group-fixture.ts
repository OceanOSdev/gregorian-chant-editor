import { expect, type Page } from '@playwright/test';
import { devOrigin, previewOrigin } from './origins.ts';
import { openWithCache } from './preview-document.ts';

// Documents of kind-less groups, named or unnamed (CN-5B-5; CN-5B-8).
//
// Two ways to show one, the same document either way:
// - the dev fixture page (`fixtures/group-fixture.html`, served by the
//   ordinary dev server only), which mounts it in memory and exposes the
//   source's structural commands;
// - the application page of the production preview, which reads it as the
//   cached native v11 document, exactly as a reload would.
// Through CN-5B-7 both ran on servers of their own, built with the
// open-groups switch substituted; CN-5B-8 removed the switch and those
// servers.
const fixturePath = '/tests/e2e/fixtures/group-fixture.html';

/** A structural command's result: the document, or the input refused. */
export interface StructuralResult<Document = unknown> {
  document: Document;
  rejection: string | null;
}

declare global {
  interface Window {
    mountGroupFixture?: (document: unknown) => void;
    /** CN-5B-7: the source's split, merge and insertion commands. */
    groupFixtureCommands?: {
      splitNeumeResult: (
        document: unknown,
        neumeId: string,
        rightFirstNoteId: string,
        rightNeumeId: string,
      ) => StructuralResult;
      mergeNeumesResult: (
        document: unknown,
        leftNeumeId: string,
        rightNeumeId: string,
      ) => StructuralResult;
      insertNoteInNeumeResult: (
        document: unknown,
        neumeId: string,
        beforeNoteId: string | null,
        note: { id: string; staffPosition: number },
      ) => StructuralResult;
    };
  }
}

export interface FixtureNote {
  id: string;
  staffPosition: number;
  mora?: 1;
  episema?: true;
  verticalEpisema?: true;
}

/** A kind-less group with notes `${id}0`, `${id}1`, … at `positions`. */
export const group = (
  id: string,
  positions: readonly number[],
  marks: Record<number, Partial<FixtureNote>> = {},
) => ({
  id,
  notes: positions.map((staffPosition, index): FixtureNote => ({
    id: `${id}${index}`,
    staffPosition,
    ...marks[index],
  })),
});

/** The fixture page's defaults for the fields a test leaves out. */
export const groupDocument = (document: Record<string, unknown>) => ({
  title: 'Note groups',
  lyricLanguage: 'la',
  clef: { type: 'c', staffLine: 3 },
  syllables: [],
  divisions: [],
  clefChanges: [],
  accidentals: [],
  ...document,
});

/** The fixture page, on the dev server: the only one that serves it. */
export async function openGroupFixture(page: Page): Promise<void> {
  await page.goto(`${devOrigin}${fixturePath}`);
  await page.waitForFunction(
    () => typeof window.mountGroupFixture === 'function',
  );
}

/** A fresh editor session on `document` in the fixture page. */
export async function mountGroups(
  page: Page,
  document: Record<string, unknown>,
): Promise<void> {
  await page.evaluate((doc) => window.mountGroupFixture?.(doc), document);
  await expect(
    page.getByRole('toolbar', { name: 'Notation tools' }),
  ).toBeVisible();
}

/** The same document, read by the application as its cached v11 file. */
export async function loadGroupsInApplication(
  page: Page,
  document: Record<string, unknown>,
): Promise<void> {
  const chant = groupDocument(document);
  await openWithCache(
    page,
    JSON.stringify({
      format: 'gregorian-chant-editor',
      version: 11,
      document: chant,
    }),
  );
  // Read, not refused: every group is drawn.
  const neumes = (document.neumes ?? []) as readonly unknown[];
  await expect(page.locator('[data-neume-id]')).toHaveCount(neumes.length);
  await expect(
    page.getByRole('toolbar', { name: 'Notation tools' }),
  ).toBeVisible();
}

/**
 * The two places a fixture document is shown: the dev fixture page, and the
 * production preview's application page. `open` prepares the page; `mount`
 * shows a document (the application reloads with it cached).
 */
export const groupSurfaces = [
  {
    name: 'dev fixture',
    origin: devOrigin,
    open: openGroupFixture,
    mount: mountGroups,
  },
  {
    name: 'production preview',
    origin: previewOrigin,
    open: async () => {},
    mount: loadGroupsInApplication,
  },
] as const;
