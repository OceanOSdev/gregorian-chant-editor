/**
 * CN-4 supplemental geometry pins
 * (docs/plans/cn-4-compositional-engraving-resolution.md, section 7.2).
 *
 * Captured once, at the CN-4 base, against the unchanged production
 * pipeline, for what the geometry baseline does not cover: accidentals,
 * ledgers beyond its window, staffless icons, other origins, the mark
 * subsets it omits and larger intervals. Each line is a case key and the
 * exact `JSON.stringify` of its geometry, so values, order and property
 * order are all pinned. A mismatch is a regression to explain, never a pin
 * to regenerate.
 *
 * porrectus-refinement: digests tagged `porrectus-refinement` were
 * deliberately re-pinned for the refined Porrectus silhouette and selection
 * contours (owner-approved design B-eye-3.7). An attribution run built every case with the superseded and the
 * refined recipe: the superseded lines reproduced the previous digests, and
 * each changed line differed only in Porrectus path strings of one recipe
 * call (docs/verification/porrectus-refinement/README.md, section 10).
 */
import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type Neume,
  type NoteForm,
} from '../domain/chant-document';
import {
  createNeumeEntryPitches,
  entryGeometryKind,
  type GraphicalNeumeKind,
} from '../neume-entry-pitches';
import { entryAppearance } from '../state/editor-tool';
import type { AccidentalSpec } from './accidental-geometry';
import {
  exactLine,
  figureCases,
  moraMasks,
  sha256,
  type FigureCase,
  type MarkMasks,
} from './geometry-cases-test-support';
import {
  buildNeumeBodyGeometry,
  buildNeumeGeometry,
  geometryKindFor,
} from './neume-geometry';

interface Pin {
  readonly cases: number;
  /** Cases whose build throws: an outcome pinned like any other. */
  readonly throws: number;
  readonly digest: string;
}

async function pinOf(lines: readonly string[]): Promise<Pin> {
  return {
    cases: lines.length,
    throws: lines.filter((line) => line.includes('\tthrow\t')).length,
    digest: await sha256(lines),
  };
}

/** The full pipeline, as layout calls it, for one case. */
function geometryLine(
  { key, figure, positions }: FigureCase,
  leftX = 50,
  bottomStaffY = 140,
  accidentals: readonly AccidentalSpec[] = [],
  suffix = '',
): string {
  return exactLine(`${key}${suffix}`, () =>
    buildNeumeGeometry(
      geometryKindFor(figure),
      positions,
      leftX,
      bottomStaffY,
      figure.notes,
      accidentals,
    ),
  );
}

/** Steps of one and two staff steps, and the unison of repeated notes. */
const nearSteps = [-2, -1, 0, 1, 2] as const;

describe('supplemental geometry pins (CN-4a)', () => {
  it('accidentals, including the ledger-overhang and translation rebuilds', async () => {
    const lines = figureCases({ starts: [-4, 1], steps: [-1, 0, 1] }).flatMap(
      (item) => {
        const last = item.positions.length - 1;
        const at = (index: number) => item.positions[index];
        const specs: [string, AccidentalSpec[]][] = [
          [
            'prefix-flat',
            [{ kind: 'flat', staffPosition: at(0), noteIndex: null }],
          ],
          [
            'prefix-natural',
            [{ kind: 'natural', staffPosition: at(0) - 1, noteIndex: null }],
          ],
          ...item.positions.map((p, index): [string, AccidentalSpec[]] => [
            `note-${index}`,
            [{ kind: 'flat', staffPosition: p, noteIndex: index }],
          ]),
          [
            'prefix-and-last',
            [
              { kind: 'flat', staffPosition: at(0), noteIndex: null },
              { kind: 'natural', staffPosition: at(last), noteIndex: last },
            ],
          ],
        ];
        return specs.map(([name, accidentals]) =>
          geometryLine(item, 50, 140, accidentals, `|${name}`),
        );
      },
    );
    expect(await pinOf(lines)).toEqual(PINS.accidentals);
  });

  it('ledgers well above and below the staff', async () => {
    const lines = figureCases({
      starts: [-6, -4, 8, 10],
      steps: nearSteps,
    }).map((item) => geometryLine(item));
    expect(await pinOf(lines)).toEqual(PINS.ledgers);
  });

  it('staffless palette and family-menu icons', async () => {
    const graphical = {
      epiphonus: true,
      cephalicus: true,
      'augmentative-pes': true,
      'pes-subbipunctis': true,
      'pes-subtripunctis': true,
      'scandicus-4': true,
      'scandicus-5': true,
      'climacus-4': true,
      'climacus-5': true,
      bistropha: true,
      tristropha: true,
      punctum: true,
      podatus: true,
      clivis: true,
      scandicus: true,
      torculus: true,
      climacus: true,
      porrectus: true,
      'torculus-resupinus': true,
      'porrectus-flexus': true,
      'scandicus-flexus': true,
      'climacus-resupinus': true,
    } as const satisfies Record<GraphicalNeumeKind, true>;
    const entryIcon = (kind: GraphicalNeumeKind, form?: NoteForm) =>
      exactLine(`entry|${kind}|${form ?? '-'}`, () =>
        buildNeumeBodyGeometry(
          entryGeometryKind(kind),
          createNeumeEntryPitches(kind, staffPosition(0)).staffPositions,
          0,
          0,
          entryAppearance(kind, form),
        ),
      );
    const lines = [
      // PunctumIcon
      ...(['punctum', 'bistropha', 'tristropha'] as const).map((kind) =>
        exactLine(`punctum-icon|${kind}`, () =>
          buildNeumeBodyGeometry(
            kind,
            Array.from(
              { length: kind === 'punctum' ? 1 : kind === 'bistropha' ? 2 : 3 },
              () => staffPosition(0),
            ),
            0,
            10,
          ),
        ),
      ),
      // EntryIcon, plain and quilismatic
      ...(Object.keys(graphical) as GraphicalNeumeKind[]).map((kind) =>
        entryIcon(kind),
      ),
      entryIcon('podatus', 'quilisma'),
      entryIcon('scandicus', 'quilisma'),
      // NoteFormIcon
      ...(['virga', 'inclinatum'] as const).map((form) =>
        exactLine(`form-icon|${form}`, () =>
          buildNeumeBodyGeometry('punctum', [staffPosition(0)], 0, 0, [
            { form },
          ]),
        ),
      ),
      // Every valid figure near the staff, drawn staffless.
      ...figureCases({ starts: [-3, 0, 7], steps: nearSteps }).map(
        ({ key, figure, positions }) =>
          exactLine(`body|${key}`, () =>
            buildNeumeBodyGeometry(
              geometryKindFor(figure),
              positions,
              0,
              0,
              figure.notes,
            ),
          ),
      ),
    ];
    expect(await pinOf(lines)).toEqual(PINS.icons);
  });

  it('alternate origins', async () => {
    const items = figureCases({ starts: [1], steps: [-1, 0, 1] });
    const lines = [0, 17.25, 333.5].flatMap((leftX) =>
      [0, 257.5].flatMap((bottomStaffY) =>
        items.map((item) =>
          geometryLine(
            item,
            leftX,
            bottomStaffY,
            [],
            `|${leftX},${bottomStaffY}`,
          ),
        ),
      ),
    );
    expect(await pinOf(lines)).toEqual(PINS.origins);
  });

  // Mark subsets, on an all-step and an all-skip contour from first position
  // 1; the baseline keeps only none, all, each single note and the final
  // two. Candidates use only the mora masks the profile offers (none or the
  // final note, for every four- and five-note family); `figureAs` still
  // decides validity.
  //
  // - Four-note figures (`crossed`): those masks crossed with every episema
  //   and vertical-episema subset.
  // - Five-note figures: two pins that together cover the same full crossing
  //   (asserted below). `pairwise`, captured first, crosses the subsets of
  //   each pair of marks with the third absent; it reaches 65 combinations
  //   twice per test, and those duplicate lines stay so its digest stays as
  //   captured. `supplement` pins the rest: a final-note mora with both a
  //   horizontal and a vertical episema (961 combinations).
  //
  // Each generator keeps the order in which it was first captured.
  const subsets = (n: number) => Array.from({ length: 1 << n }, (_, i) => i);
  const crossed = (n: number, kind: Neume['kind']) =>
    moraMasks(kind, n).flatMap((mora) =>
      subsets(n).flatMap((h) => subsets(n).map((v): MarkMasks => [mora, h, v])),
    );
  const pairwise = (n: number, kind: Neume['kind']) => {
    const legal = new Set(moraMasks(kind, n));
    return subsets(n).flatMap((a) =>
      subsets(n).flatMap((b): MarkMasks[] => [
        ...(legal.has(a)
          ? ([
              [a, b, 0],
              [a, 0, b],
            ] satisfies MarkMasks[])
          : []),
        [0, a, b],
      ]),
    );
  };
  const supplement = (n: number, kind: Neume['kind']) => {
    const seen = new Set(pairwise(n, kind).map((masks) => masks.join()));
    return crossed(n, kind).filter((masks) => !seen.has(masks.join()));
  };
  const markCases = (
    kind: Neume['kind'],
    length: number,
    step: number,
    marks: (n: number, kind: Neume['kind']) => readonly MarkMasks[],
  ) =>
    figureCases({
      starts: [1],
      steps: [-step, step],
      marks,
      kinds: (k, n) => k === kind && n === length,
    });
  for (const [kind, length] of MARKED)
    for (const step of [1, 2] as const) {
      const pin = `${kind}/${length}/${step}`;
      it(`mark subsets: ${kind} (${length}), steps of ${step}`, async () => {
        const lines = markCases(
          kind,
          length,
          step,
          length === 4 ? crossed : pairwise,
        ).map((item) => geometryLine(item));
        expect(await pinOf(lines)).toEqual(PINS.marks[pin]);
      });
      if (length !== 5) continue;
      it(`mark subsets: ${kind} (5), steps of ${step}, supplement`, async () => {
        const lines = markCases(kind, 5, step, supplement).map((item) =>
          geometryLine(item),
        );
        expect(await pinOf(lines)).toEqual(PINS.marks[`${pin}/supplement`]);
      });
      it(`mark subsets: ${kind} (5), steps of ${step}, covered exactly`, () => {
        const keys = (marks: typeof crossed) =>
          markCases(kind, 5, step, marks).map((item) => item.key);
        const paired = keys(pairwise);
        const pairedSet = new Set(paired);
        const added = keys(supplement);
        const all = keys(crossed);
        expect(paired.length - pairedSet.size).toBe(65);
        expect(added.filter((key) => pairedSet.has(key))).toEqual([]);
        expect(new Set([...paired, ...added])).toEqual(new Set(all));
        expect(all.length).toBe(2048);
      });
    }

  it('larger intervals, beyond the widest bundled interval (4)', async () => {
    const lines = figureCases({
      starts: [1],
      steps: [-6, -5, -4, 4, 5, 6],
    }).map((item) => geometryLine(item));
    expect(await pinOf(lines)).toEqual(PINS.intervals);
  });
});

const MARKED = [
  ['scandicus', 4],
  ['scandicus', 5],
  ['climacus', 4],
  ['climacus', 5],
  ['pes-subpunctis', 4],
  ['pes-subpunctis', 5],
  ['torculus-resupinus', 4],
  ['porrectus-flexus', 4],
  ['scandicus-flexus', 4],
  ['climacus-resupinus', 4],
] as const;

const PINS: Record<
  'accidentals' | 'ledgers' | 'icons' | 'origins' | 'intervals',
  Pin
> & { marks: Record<string, Pin> } = {
  accidentals: {
    cases: 312,
    throws: 0,
    digest: '96fd06e2dca41051f2f9251f33dbd320086da203b08c58824b08e3ce306c54fe', // porrectus-refinement
  },
  ledgers: {
    cases: 564,
    throws: 0,
    digest: '8556987bb9d8c9ba626a8d34843821afff9619b61ac50f0c7973a267337d8553', // porrectus-refinement
  },
  icons: {
    cases: 452,
    throws: 0,
    digest: '5143c45c04a268f8bb319bbbf5f2f467bace29d27181f0d2bae873811b5f0145', // porrectus-refinement
  },
  origins: {
    cases: 156,
    throws: 0,
    digest: '7895e0c8b0ec37fe90e6c6de57d279b5bd9fafd7ef5c2634778e8500a4f3c724', // porrectus-refinement
  },
  intervals: {
    cases: 498,
    throws: 0,
    digest: '6eaa922ed20c11e6f16b91864196e8f0b5bc8b61e397f42007b3d7f6910b05e4', // porrectus-refinement
  },
  marks: {
    'scandicus/4/1': {
      cases: 512,
      throws: 0,
      digest:
        '9249b5e0226681442444a14e745139d450f5bd1571de881409847acba02a12a2',
    },
    'scandicus/4/2': {
      cases: 512,
      throws: 0,
      digest:
        '1218093ccd7150bb24737de2e83472fa5a2bbbf63d5b9d7f90f4c2e0cc327cbf',
    },
    'scandicus/5/1': {
      cases: 1152,
      throws: 0,
      digest:
        'ae06849ee8fa1fa2d717399719f05e7e669e8ff7ca9bbcc1333f9da0f0042802',
    },
    'scandicus/5/1/supplement': {
      cases: 961,
      throws: 0,
      digest:
        '5197621d98e74bef12d82b91e229273e91482fd852c87bc41802e3f2a510d196',
    },
    'scandicus/5/2': {
      cases: 1152,
      throws: 0,
      digest:
        'ee5c6c82f312216382baf24aaddc474d73b7fbb3c72ef3ef895ccde54f92a66a',
    },
    'scandicus/5/2/supplement': {
      cases: 961,
      throws: 0,
      digest:
        '55c30c7544133a54c78d055fd811b5336ea44528742a33e8beed0f2298e7f645',
    },
    'climacus/4/1': {
      cases: 512,
      throws: 0,
      digest:
        'c0bf93f0b38cca02f07650ce81b6f6f51e088cd2a03ad3ab73dc9e83aef11345',
    },
    'climacus/4/2': {
      cases: 512,
      throws: 0,
      digest:
        'a74755763e2cfdc05219174d74430cfe75ef91974dd6b935c49a1b723ae66660',
    },
    'climacus/5/1': {
      cases: 1152,
      throws: 0,
      digest:
        '3d163b44a6319aa6c468d78f0895fbdb20323a50e72bce6e508e3f61d3730ea5',
    },
    'climacus/5/1/supplement': {
      cases: 961,
      throws: 0,
      digest:
        'adb4fcd501e666889682d9ac723abadf95f802291a692f76180ca167e2fff4da',
    },
    'climacus/5/2': {
      cases: 1152,
      throws: 0,
      digest:
        'd95579f052e352f4a5a3b9dd7676d884b6e0949896ffb3b71a00446bbcc58964',
    },
    'climacus/5/2/supplement': {
      cases: 961,
      throws: 0,
      digest:
        '61ee8fa731ea0e3198145b01db20e659b5bbe033202e1ba9b6668957bd85eece',
    },
    'pes-subpunctis/4/1': {
      cases: 512,
      throws: 0,
      digest:
        'f987922aa997c5891f1cfafe7b55f9b6fcdbf2dfecb66369e7444447bf9e3a3a',
    },
    'pes-subpunctis/4/2': {
      cases: 512,
      throws: 0,
      digest:
        'bd160389c5d19cb0c39568f35e4c03078dd7fbe746ed537f192b7f18eb0a2880',
    },
    'pes-subpunctis/5/1': {
      cases: 1152,
      throws: 0,
      digest:
        '875ed6141f84179f10a19a16e44130316dfdeb53282ea834df7c4ad84d6db834',
    },
    'pes-subpunctis/5/1/supplement': {
      cases: 961,
      throws: 0,
      digest:
        '029cebec88cab2615ed6f435796e0f04316594ac80c20f6e6d24642b44fcedff',
    },
    'pes-subpunctis/5/2': {
      cases: 1152,
      throws: 0,
      digest:
        '7a59b81b410b3520579c6443edc2110c837a68bbd3949700eb3c657b6b27643f',
    },
    'pes-subpunctis/5/2/supplement': {
      cases: 961,
      throws: 0,
      digest:
        '24fff99f3b49f77fead228dc62b6d43f6f4878f76685a696ece880c85ee3fe0e',
    },
    'torculus-resupinus/4/1': {
      cases: 512,
      throws: 0,
      digest:
        '4eb6409a7cdcfbc06e817d70327a4447ae21bcad749aa7e091ed13120c9ab131', // porrectus-refinement
    },
    'torculus-resupinus/4/2': {
      cases: 512,
      throws: 0,
      digest:
        '7ef1f83e7241f042f0ab9be9f69db7af746ec3130d8da5f0f236c9570ff4ae5e', // porrectus-refinement
    },
    'porrectus-flexus/4/1': {
      cases: 512,
      throws: 0,
      digest:
        '59958a48cc1d38bf2d1496f60d7b2bc2a907bff0b51701848595234e73c2eb6b', // porrectus-refinement
    },
    'porrectus-flexus/4/2': {
      cases: 512,
      throws: 0,
      digest:
        'ad0d87c3ce46bed58e88b4eb4353cbb761477666c1fdcb8d20ea327307fe06e2', // porrectus-refinement
    },
    'scandicus-flexus/4/1': {
      cases: 512,
      throws: 0,
      digest:
        '6f48fb3080b984e9b073c9a26d178809bd332ed61ed1377cdc0c1ed536d8e208',
    },
    'scandicus-flexus/4/2': {
      cases: 512,
      throws: 0,
      digest:
        '2407c6ab1710cd482427aadbdb9572f1f2c790a73b16bf21d17c659f36bb9ce2',
    },
    'climacus-resupinus/4/1': {
      cases: 512,
      throws: 0,
      digest:
        '274b0046aaa46c389c4189109e8ae6d3ff28dca44d2bc95bce379f70e3525915',
    },
    'climacus-resupinus/4/2': {
      cases: 512,
      throws: 0,
      digest:
        '23ad92433e303e66a3f23221cc57cd6de882125cff968f88e948ac8f3abe1bb5',
    },
  },
};
