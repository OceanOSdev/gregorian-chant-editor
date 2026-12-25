// CN-5B-8 practical transcription acceptance, structural half (CN-5B plan,
// section 4). For each of the 22 CN-5A corpus examples, entered with its
// printed cuts, each element is resolved by the production resolver as one
// group, and its parts are compared with the printed constituents. This
// answers acceptance questions 1 to 3 from the code; question 4, visual
// approval, is the owner's. The browser half (`enter.mjs`) enters the same
// elements with the Note entry tool and checks the saved file.
//
//   npx vitest run --config scripts/verification/transcription-acceptance/vitest.config.ts
//
// Writes docs/verification/cn-5b-8-activation/transcription/structural.generated.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format } from 'prettier';
import { expect, it } from 'vitest';
import { corpus, parseReference } from '../../research/cn-5a/corpus';
import type { Part } from '../../research/cn-5a/model';
import { staffPosition } from '../../../src/editor/domain/chant-document';
import type {
  OpenEngravingConstruction,
  OpenEngravingPart,
} from '../../../src/editor/layout/engraving/open-engraving-construction';
import { resolveGroupEngraving } from '../../../src/editor/layout/engraving/resolve-group-engraving';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const out = join(root, 'docs/verification/cn-5b-8-activation/transcription');

const letters = 'abcdefghijklm';
const letter = (p: number) => letters[p + 3] ?? `(${p})`;

/** The production part's name: its element or specialized construction. */
const partName = (part: OpenEngravingPart) =>
  part.type === 'element' ? part.element : part.construction;

/**
 * The production element each printed constituent type is drawn as, when
 * its shape is reproduced. Forms (`vi`, `q`) and the liquescent Podatus
 * (`lpes`) have none inside a longer group in the first release (CN-6).
 */
const printedAs: Record<string, string | null> = {
  pu: 'punctum',
  vi: null,
  q: null,
  pes: 'podatus',
  lpes: null,
  cl: 'clivis',
  tor: 'torculus',
  por: 'porrectus',
  pf: 'porrectus-flexus',
  sc: 'scandicus-fitted',
  cli: 'climacus',
  tail: 'diamond-tail',
};
/** The normalised comparison of CN-5A: a form counts as one square head. */
const normalised: Record<string, string> = {
  vi: 'punctum',
  q: 'punctum',
  lpes: 'podatus',
};

/**
 * An element that is one printed virga or one liquescent Podatus is
 * expressible today as its own group (CN-5B plan, section 4: “an isolated
 * virga and a liquescent pair after a cut … stay so”), so it is resolved with
 * that authored appearance. Every other element is resolved bare: the first
 * release allows no form or liquescence inside a longer group.
 */
function resolve(
  pitches: readonly number[],
  printed: readonly Part[],
): OpenEngravingConstruction {
  const only = printed.length === 1 ? printed[0].type : null;
  return resolveGroupEngraving({
    positions: pitches.map(staffPosition),
    appearance: pitches.map(() =>
      only === 'vi' ? { form: 'virga' as const } : {},
    ),
    ...(only === 'lpes' ? { liquescence: 'diminutive' as const } : {}),
  });
}

/** The production element of a lone authored constituent. */
const authoredAs: Record<string, string> = {
  vi: 'authored-virga',
  lpes: 'epiphonus',
};

interface Element {
  readonly text: string;
  readonly pitches: readonly number[];
  readonly printed: readonly Part[];
  readonly construction: OpenEngravingConstruction;
}

function elementsOf(reference: string): Element[] {
  return reference
    .split(/\s*\/+\s*/)
    .filter((text) => text.trim().length > 0)
    .map((text) => {
      const { positions, parts } = parseReference(text);
      return {
        text,
        pitches: positions,
        printed: parts,
        construction: resolve(positions, parts),
      };
    });
}

const span = (pitches: readonly number[], start: number, count: number) =>
  pitches
    .slice(start, start + count)
    .map(letter)
    .join('');

/** A printed constituent drawn by a part with the same notes and shape. */
function reproduced(element: Element, part: Part, strict: boolean): boolean {
  const alone = element.printed.length === 1 ? authoredAs[part.type] : null;
  const name =
    alone ?? printedAs[part.type] ?? (strict ? null : normalised[part.type]);
  if (!name) return false;
  return element.construction.parts.some(
    (drawn) =>
      drawn.notes.start === part.start &&
      drawn.notes.count === part.count &&
      partName(drawn) === name,
  );
}

/** Question 2: the withheld rule whose case the print's construction is. */
function withheldRules(element: Element): string[] {
  const rules: string[] = [];
  const { printed, pitches } = element;
  printed.forEach((part, index) => {
    const next = printed[index + 1];
    if (!next) return;
    const at = (offset: number) => pitches[part.start + offset];
    // G11a: down, up to the starting pitch, then two or more down:
    // Porrectus and a diamond tail.
    if (
      part.type === 'por' &&
      next.type === 'tail' &&
      next.count >= 2 &&
      at(2) === at(0)
    )
      rules.push(
        `G11a: \`${span(pitches, part.start, part.count + next.count)}\``,
      );
    // G12: four ascending notes, then one down: Podatus, Torculus.
    if (part.type === 'pes' && next.type === 'tor') {
      const five = pitches.slice(part.start, part.start + 5);
      if (
        five.length === 5 &&
        five[0] < five[1] &&
        five[1] < five[2] &&
        five[2] < five[3] &&
        five[4] < five[3]
      )
        rules.push(`G12: \`${span(pitches, part.start, 5)}\``);
    }
    // G13: down, up, down, up: Clivis, then Porrectus when no descent
    // follows.
    if (part.type === 'cl' && next.type === 'por') {
      const after = printed[index + 2];
      if (!after || pitches[after.start] >= pitches[next.start + 2])
        rules.push(`G13: \`${span(pitches, part.start, 5)}\``);
    }
  });
  return rules;
}

/** Question 3: the deferred authored notation the print needs (CN-6). */
function cn6Capabilities(element: Element): string[] {
  const needs: string[] = [];
  const { printed, pitches, construction } = element;
  const longer = pitches.length > printed[0].count || printed.length > 1;
  for (const part of printed) {
    const text = `\`${part.type}:${span(pitches, part.start, part.count)}\``;
    if ((part.type === 'q' || part.type === 'vi') && longer)
      needs.push(
        `${part.type === 'q' ? 'a quilisma' : 'a virga'} inside a longer element (${text})`,
      );
    if (part.type === 'lpes' && longer)
      needs.push(`a liquescent shape inside a longer element (${text})`);
    if (part.type === 'pu') {
      const drawn = construction.parts.find(
        (candidate) =>
          candidate.notes.start <= part.start &&
          part.start < candidate.notes.start + candidate.notes.count,
      );
      const name = drawn && partName(drawn);
      if (
        drawn &&
        (name === 'diamond-tail' ||
          (name === 'climacus' && drawn.notes.start < part.start))
      )
        needs.push(`a square where the default is a diamond (${text})`);
    }
  }
  return needs;
}

const drawnText = (element: Element) =>
  element.construction.parts
    .map(
      (part) =>
        `${partName(part)}:${span(element.pitches, part.notes.start, part.notes.count)}${part.junction ? `<${part.junction}>` : ''}`,
    )
    .join(' ');

it('answers questions 1 to 3 for every corpus example', async () => {
  expect(corpus).toHaveLength(22);
  const summary: string[] = [];
  const details: string[] = [];
  let exactStrict = 0;
  let exactNormalised = 0;
  let constituents = 0;
  let strictCount = 0;
  let normalisedCount = 0;
  for (const example of corpus) {
    const elements = elementsOf(example.reference);
    const differing: string[] = [];
    let allNormalised = true;
    let extraParts = 0;
    for (const element of elements) {
      for (const part of element.printed) {
        constituents++;
        const strict = reproduced(element, part, true);
        const loose = reproduced(element, part, false);
        if (strict) strictCount++;
        if (loose) normalisedCount++;
        if (!loose) allNormalised = false;
        if (!strict)
          differing.push(
            `\`${part.type}:${span(element.pitches, part.start, part.count)}\``,
          );
      }
      extraParts += Math.max(
        0,
        element.construction.parts.length - element.printed.length,
      );
    }
    const exact = differing.length === 0 && extraParts === 0;
    if (exact) exactStrict++;
    if (allNormalised && extraParts === 0) exactNormalised++;
    const rules = elements.flatMap(withheldRules);
    const needs = elements.flatMap(cn6Capabilities);
    summary.push(
      `| ${example.id} | ${elements.length} | ${elements.reduce((n, e) => n + e.pitches.length, 0)} | ${exact ? 'Yes' : `No: ${differing.join(', ') || `${extraParts} extra part(s)`}`} | ${rules.join('; ') || 'None'} | ${needs.join('; ') || 'None'} | ${example.modifiers ?? ''} |`,
    );
    details.push(
      `### ${example.id}: ${example.title}`,
      '',
      `Print reference: \`${example.reference}\` (confidence: ${example.confidence}).`,
      '',
      '| Element | Notes | Printed constituents | CN-5B parts (profile) |',
      '| ------: | ----- | -------------------- | --------------------- |',
      ...elements.map(
        (element, index) =>
          `| ${index + 1} | \`${element.pitches.map(letter).join('')}\` | \`${element.text.trim()}\` | \`${drawnText(element)}\` (${element.construction.profile}) |`,
      ),
      '',
    );
  }
  const text = [
    '# CN-5B-8 transcription acceptance: structural comparison (generated)',
    '',
    'Generated by `scripts/verification/transcription-acceptance/acceptance.sheets.ts`. Do not edit; rerun the tool. The [CN-5B-8 record](../README.md) interprets it.',
    '',
    'Each element between two printed cuts is one group, resolved by production geometry (`resolveGroupEngraving`), first release: no form, liquescence or mark inside the comparison. A printed constituent is **reproduced** when one part has the same notes and the same shape (strict: a virga or quilisma is not a square head). An example is exact when every printed constituent is reproduced and no other part exists.',
    '',
    `Totals: ${constituents} printed constituents; ${strictCount} reproduced strictly, ${normalisedCount} normalised (a form as one square head, a liquescent Podatus as a Podatus). Examples exact: ${exactStrict} of 22 strictly, ${exactNormalised} of 22 normalised.`,
    '',
    '## Questions 1 to 3',
    '',
    'Question 2 names the withheld rule whose case the print shows, read from the printed constituents; what stands in is the CN-5B parts in the detail below. Question 3 lists the deferred authored notation the print needs. The printed signs the reference does not carry (the last column) are read by hand in the record.',
    '',
    '| Example | Elements | Notes | 1. Structural constituents match | 2. Withheld rules involved | 3. CN-6 capabilities required | Printed signs not in the reference |',
    '| ------- | -------: | ----: | -------------------------------- | -------------------------- | ----------------------------- | ---------------------------------- |',
    ...summary,
    '',
    '## Detail',
    '',
    ...details,
  ].join('\n');
  mkdirSync(out, { recursive: true });
  writeFileSync(
    join(out, 'structural.generated.md'),
    await format(text, { parser: 'markdown' }),
  );
  // What the browser half (enter.mjs) enters: each example's elements, as
  // staff positions, from the same parse.
  const entry = corpus.map((example) => ({
    id: example.id,
    reference: example.reference,
    elements: elementsOf(example.reference).map((element) => element.pitches),
  }));
  writeFileSync(
    join(out, 'corpus-entry.generated.json'),
    await format(JSON.stringify(entry), { parser: 'json' }),
  );
});
