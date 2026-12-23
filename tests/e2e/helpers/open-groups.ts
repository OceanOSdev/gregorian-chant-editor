import { expect, type Page } from '@playwright/test';

// CN-5B-5: the test-only open-groups fixture page (CN-5B plan, section 2).
// It mounts documents whose groups may have no figure, checked by the
// domain, and reports the loaded domain's actual activation state.
const fixturePath = '/tests/e2e/fixtures/open-groups-fixture.html';

/** A structural command's result: the document, or the input refused. */
export interface StructuralResult<Document = unknown> {
  document: Document;
  rejection: string | null;
}

declare global {
  interface Window {
    mountOpenGroupsFixture?: (document: unknown) => void;
    openGroupsProbe?: string;
    /** CN-5B-7: the loaded build's split, merge and insertion commands. */
    openGroupsCommands?: {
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

export async function openOpenGroupsFixture(page: Page): Promise<void> {
  await page.goto(fixturePath);
  await page.waitForFunction(
    () => typeof window.mountOpenGroupsFixture === 'function',
  );
}

/** The loaded domain's own answer: 'enabled' or 'disabled'. */
export const activationProbe = (page: Page) =>
  page.evaluate(() => window.openGroupsProbe);

/** A fresh editor session on `document` (missing fields take defaults). */
export async function mountGroups(
  page: Page,
  document: Record<string, unknown>,
): Promise<void> {
  await page.evaluate((doc) => window.mountOpenGroupsFixture?.(doc), document);
  await expect(
    page.getByRole('toolbar', { name: 'Notation tools' }),
  ).toBeVisible();
}
