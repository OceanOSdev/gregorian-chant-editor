import v1Source from '../../../docs/verification/note-modifiers/baseline-v1.chant.json?raw';
import v2Source from '../../../docs/verification/note-modifiers/conventional/editor-cases.chant.json?raw';
import v3Source from '../../../docs/verification/note-shapes/editor-cases-v3.chant.json?raw';
import v4Source from '../../../docs/verification/vertical-episemata/cases-v4.chant.json?raw';
import v5Source from '../../../docs/verification/b-accidentals/laetatus-torculus.chant.json?raw';
import v9Source from '../../../docs/verification/liquescent-notation/fixtures/salve-regina-dominican-wip.chant.json?raw';
import v10Source from '../../../docs/verification/liquescent-notation/fixtures/salve-regina-liquescent-acceptance.chant.json?raw';
import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type Neume,
} from '../domain/chant-document';
import { classifyContour } from '../domain/classify-contour';
import { lyricGraphemes } from '../domain/lyric-alignment';
import { isValidNeume, withAppearance } from '../domain/neume';
import { layoutChant } from '../layout/layout-chant';
import type { MeasureLyricText } from '../layout/lyric-text-metrics';
import {
  documentOf,
  markedVariants,
  neumeAt,
  oracleKind,
  pitchWindow,
  signatureRealizations,
  supportedSequences,
  uncheckedNeume,
} from '../commands/structural-neume-test-support';
import {
  decodeDocument,
  encodeDocument,
  validateDocument,
} from './native-document';
import { figureShapedDocument } from './figure-projection-test-support';

// CN-3b baseline pins (docs/plans/cn-3-kind-less-representation.md, section
// 8, CN-3b first commit). Established against the unchanged production reader
// and encoder before the persistence boundary changes. Every value here is
// what that production code produced; none may be redefined afterwards.
//
// porrectus-refinement: the layout digests of Dies Irae, Requiem Aeternam
// (Graduale) and Salve Regina (Dominican), the bundled examples containing a
// Porrectus (tagged `porrectus-refinement`), were deliberately re-pinned for
// the owner-approved refined Porrectus silhouette. An attribution run showed
// each refined layout differs from the superseded one only in Porrectus path
// strings of one recipe call (docs/verification/porrectus-refinement/README.md,
// section 10).

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const exampleSources = import.meta.glob<string>('../examples/*.chant.json', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const exampleNames = Object.keys(exampleSources).sort();

/** The deterministic grapheme measurer of `layout/lyric-spacing.test.ts`. */
const measure: MeasureLyricText = (text) => {
  const count = lyricGraphemes(text).length;
  return {
    width: count * 10,
    boundaries: Array.from({ length: count + 1 }, (_, i) => i * 10),
  };
};

/** The outcome of reading or writing: `ok`, or the error class and message. */
function outcome(run: () => unknown): string {
  try {
    run();
    return 'ok';
  } catch (error) {
    return error instanceof Error
      ? `${error.constructor.name}: ${error.message}`
      : `non-error: ${String(error)}`;
  }
}

// CN-5B-8 (gate G-E, decision G-E-4): the eleven SHA-256 pins of the v10
// bytes `encodeDocument` wrote are retired with the v10 writer; the writer
// is now v11. Before retirement each was reproduced exactly by the v10
// projection of the decoded example (`v10Text`), so the v10 wire they
// pinned was unchanged at activation. Each is listed in the CN-5B-8
// verification record. What stays: the layout pins, and an exact v11
// round trip.

/** SHA-256 of `JSON.stringify(layoutChant(document, measure))`, for CN-3d. */
const layoutPins: Record<string, string> = {
  '../examples/Canticle-of-Simeon.chant.json':
    '8598bf144ab1ce57c4f0c2bbe4559818d8bd895457bead5089e29013e7f7d008',
  '../examples/Dies-Irae.chant.json':
    '95afe269a8b306115250f7e748a56cd33583d6e0ef1a0ae3ae0f76ae53342f4e', // porrectus-refinement
  '../examples/In-manus-tuas.chant.json':
    '4b4bdc0bcd126aa3d21f33d18ea72b90ddc045770bb6108091ef83ac8d25608b',
  '../examples/Kyrie-XI.chant.json':
    '6cc30077fb79491650b6f705c627434314b4fd44c941257bb7e8dd3ed35ae522',
  '../examples/Requiem-Aeternam-Graduale.chant.json':
    '4232c3471cbd3efac8499a91704faa026f43beaac9a0e6bde49c1b5b097ce658', // porrectus-refinement
  '../examples/Salve-Regina-Dominican.chant.json':
    'bd567cf79db21d910adb4eff54560a509416eee9e74de6a327ef07094a17d4cb', // porrectus-refinement
  '../examples/Te-lucis-ante-terminum.chant.json':
    'f3f7ce3615886bddab06510a3ebd206812dc65b67cca4f78e49113551b3e3de0',
  '../examples/blessing-at-the-end-of-Compline.chant.json':
    'a75c01eb233500cd78615be84c35bdecc7a35c32508dad2f302e376391d94e30',
  '../examples/de-profundis-antiphon.chant.json':
    '0f4ae2348b1bc60ef4d1b5396394646186365ae49ae8a3d399ce701c05ee5038',
  '../examples/pater-noster.chant.json':
    '0e9b4a21cd6d222a1e2a27d8e024ca15b0c6a19a28585fb20d813a37de7b3bbe',
  '../examples/salva-nos.chant.json':
    'f7b637dee0b5dadebf058e5915ff0dedd424e3ab7051ebdcf71fdaaf5e3d3e20',
};

describe('bundled examples: encoded round trip and layout (CN-3b baseline)', () => {
  it('pins the eleven bundled examples', async () => {
    expect(exampleNames).toHaveLength(11);
    const layouts: Record<string, string> = {};
    for (const name of exampleNames) {
      const document = decodeDocument(exampleSources[name]);
      const text = encodeDocument(document);
      expect(JSON.parse(text).version, name).toBe(11);
      expect(decodeDocument(text), name).toEqual(document);
      expect(encodeDocument(decodeDocument(text)), name).toBe(text);
      layouts[name] = await sha256(
        JSON.stringify(layoutChant(document, measure)),
      );
    }
    expect(layouts).toEqual(layoutPins);
  });
});

/** v5 plus the kinds each later version adds, appended after its last neume. */
function laterVersion(version: 6 | 7 | 8): string {
  const payload = JSON.parse(v5Source);
  payload.version = version;
  const notes = (prefix: string, positions: number[]) =>
    positions.map((p, i) => ({ id: `${prefix}-${i}`, staffPosition: p }));
  const added: unknown[] = [
    { id: 'bis', kind: 'bistropha', notes: notes('bis', [3, 3]) },
    { id: 'tris', kind: 'tristropha', notes: notes('tris', [2, 2, 2]) },
  ];
  if (version >= 7)
    added.push({
      id: 'ps',
      kind: 'pes-subpunctis',
      notes: notes('ps', [1, 4, 3, 2, 1]),
    });
  if (version >= 8)
    added.push(
      { id: 'sc4', kind: 'scandicus', notes: notes('sc4', [0, 1, 2, 3]) },
      { id: 'cl5', kind: 'climacus', notes: notes('cl5', [6, 5, 4, 3, 2]) },
    );
  payload.document.neumes.push(...added);
  return JSON.stringify(payload, null, 2);
}

const versionFixtures: [number, string, string][] = [
  [1, 'note-modifiers/baseline-v1', v1Source],
  [2, 'note-modifiers/conventional/editor-cases', v2Source],
  [3, 'note-shapes/editor-cases-v3', v3Source],
  [4, 'vertical-episemata/cases-v4', v4Source],
  [5, 'b-accidentals/laetatus-torculus', v5Source],
  [6, 'laetatus-torculus + bistropha, tristropha', laterVersion(6)],
  [7, '… + pes subpunctis', laterVersion(7)],
  [8, '… + four-note scandicus, five-note climacus', laterVersion(8)],
  [9, 'liquescent-notation/fixtures/salve-regina-dominican-wip', v9Source],
  [
    10,
    'liquescent-notation/fixtures/salve-regina-liquescent-acceptance',
    v10Source,
  ],
];

/**
 * version|fixture|neumes|SHA-256 of the decoded JSON
 *
 * CN-5B-8 (decision G-E-4): the fifth field, the SHA-256 of each fixture's
 * v10 encoding, is retired with the v10 writer; each was reproduced exactly
 * by the v10 projection (`v10Text`) before retirement, and each is listed in
 * the CN-5B-8 verification record. The four remaining fields are unchanged;
 * an exact v11 round trip replaces the fifth.
 *
 * The decoded JSON hashes are of the kind-bearing in-memory figures of
 * CN-3b. From CN-3d they are compared through the explicit compatibility
 * projection `figureShapedDocument` (CN-3c requirement 1), which writes each
 * decoded group in that figure-shaped form (`{ id, kind, notes,
 * liquescence? }`) with the kind from the test oracle, not from the encoder
 * under test. None of these values was regenerated.
 */
const versionPins = [
  '1|note-modifiers/baseline-v1|2|fd087dca56e8e8c79a1f0e48373dc9ca9cf9c4e1e0991bf807fa51783182a5da',
  '2|note-modifiers/conventional/editor-cases|14|eff5d7947e21d856ad758f36d8618d1a831ed529f45ab530cbf859e54bcf8de3',
  '3|note-shapes/editor-cases-v3|9|3efde7f177308b2db47feab616bfb38bc67fbd6bc47213a830374a73146aace7',
  '4|vertical-episemata/cases-v4|25|c0092f01f3831c5a5bf70f47df13325f74604fc72c6bba716c1c180d38df3ae4',
  '5|b-accidentals/laetatus-torculus|1|bb1264aa115693ea6b7705916a310ff68bde557a89e300a450a42e84299777fe',
  '6|laetatus-torculus + bistropha, tristropha|3|57e583434d64e93eecc7323dcec29a2cb124268668a71c8d8afcd0382f5e9c92',
  '7|… + pes subpunctis|4|6f3dfbf2662b4a5e8b26c6f6c538429eeff8b7a75752cbd9cd75ae5373e07529',
  '8|… + four-note scandicus, five-note climacus|6|13783f981edcc311b404d3c2b9ef3de13f203710ecb64a0bccd28f7b15b7b459',
  '9|liquescent-notation/fixtures/salve-regina-dominican-wip|35|c029d60c97909207b1fa29c9726b2edba8b878920a4d1421cdf3396d09aaf05c',
  '10|liquescent-notation/fixtures/salve-regina-liquescent-acceptance|14|1c4ffbc7d6a9571cd5eaa721ded5c76dee1d733be6926fb9d68ad815b6a0edd2',
];

describe('one accepted fixture per schema version (CN-3b baseline)', () => {
  it('pins the decoded JSON of each and round trips it as v11', async () => {
    const rows: string[] = [];
    for (const [version, name, source] of versionFixtures) {
      expect(JSON.parse(source).version).toBe(version);
      const document = decodeDocument(source);
      const text = encodeDocument(document);
      expect(JSON.parse(text).version, name).toBe(11);
      expect(decodeDocument(text), name).toEqual(document);
      rows.push(
        `${version}|${name}|${document.neumes.length}|${await sha256(JSON.stringify(figureShapedDocument(document)))}`,
      );
    }
    expect(rows).toEqual(versionPins);
  });
});

/**
 * The CN-3a.1 T1 sources and T2 variants, and the 87 liquescent figures:
 * figures built with the figure-level tools (class F), each serialized as the
 * kind-bearing wire neume of a v10 document (class W).
 */
function wireInventory(): Neume[] {
  const unmarked = supportedSequences(pitchWindow, [1, 2, 3, 4, 5]).map(
    (positions) => neumeAt('g', positions),
  );
  const marked = signatureRealizations().flatMap((positions) =>
    markedVariants(positions, 'g-').map((notes) => {
      const kind = oracleKind(notes);
      if (!kind) throw new Error('marked source must be valid');
      return uncheckedNeume('g', kind, notes);
    }),
  );
  const plain = [...unmarked, ...marked];
  const liquescent = plain.flatMap((neume) =>
    (['diminutive', 'augmentative-descending'] as const).flatMap((value) => {
      // `withAppearance` checks the kind only; ADR 0027 also limits marks.
      const figure = withAppearance(neume, value);
      return figure && isValidNeume(figure) ? [figure] : [];
    }),
  );
  return [...plain, ...liquescent];
}

/** Accepted one-neume v10 documents per kind and appearance (2,436 + 87). */
const wireCounts: Record<string, number> = {
  punctum: 31,
  bistropha: 14,
  podatus: 77,
  clivis: 49,
  tristropha: 17,
  torculus: 121,
  scandicus: 209,
  porrectus: 121,
  climacus: 179,
  'torculus-resupinus': 397,
  'scandicus-flexus': 201,
  'pes-subpunctis': 422,
  'porrectus-flexus': 397,
  'climacus-resupinus': 201,
  'podatus+diminutive': 29,
  'podatus+augmentative-descending': 29,
  'clivis+diminutive': 29,
};

describe('bounded wire inventory (CN-3b baseline)', () => {
  // CN-5B-8 (decision G-E-4): the SHA-256 of the 2,523 v10 encodings is
  // retired with the v10 writer; it was reproduced exactly by the v10
  // projection (`v10Text`) before retirement. The v10 reads, the counts and
  // an exact v11 round trip of each stay.
  it('pins the v10 reads and per-kind counts, and round trips each as v11', () => {
    const counts: Record<string, number> = {};
    const texts: string[] = [];
    const rejected: string[] = [];
    for (const neume of wireInventory()) {
      const wire = JSON.stringify({
        format: 'gregorian-chant-editor',
        version: 10,
        document: { ...documentOf([]), neumes: [neume] },
      });
      let text: string;
      let read: ChantDocument;
      try {
        read = decodeDocument(wire);
        text = encodeDocument(read);
      } catch (error) {
        rejected.push(
          `${neume.kind}: ${outcome(() => {
            throw error;
          })}`,
        );
        continue;
      }
      const key = `${neume.kind}${'liquescence' in neume ? `+${neume.liquescence}` : ''}`;
      counts[key] = (counts[key] ?? 0) + 1;
      texts.push(text);
      expect(decodeDocument(text), key).toEqual(read);
    }
    expect(rejected).toEqual([]);
    expect(texts).toHaveLength(2523);
    expect(counts).toEqual(wireCounts);
  });
});

// ---------------------------------------------------------------------------
// Reader error matrix.

type Envelope = {
  format: unknown;
  version: unknown;
  document: Record<string, unknown> & {
    neumes: Record<string, unknown>[];
    syllables: Record<string, unknown>[];
    accidentals: Record<string, unknown>[];
    divisions: Record<string, unknown>[];
    clefChanges: Record<string, unknown>[];
  };
};

/** A small valid v10 document with every entity class. */
function base(): Envelope {
  return {
    format: 'gregorian-chant-editor',
    version: 10,
    document: {
      accidentals: [{ id: 'flat', kind: 'flat', ownerNoteId: 'tor-0' }],
      clefChanges: [
        {
          id: 'cc',
          clef: { type: 'f', staffLine: 2 },
          beforeNeumeId: null,
          beforeDivisionId: 'div',
        },
      ],
      divisions: [{ id: 'div', kind: 'maior', beforeNeumeId: null }],
      lyricLanguage: 'la',
      title: 'matrix',
      clef: { type: 'c', staffLine: 4 },
      syllables: [
        {
          id: 'syl',
          text: 'ia',
          startsAtNeumeId: 'tor',
          boundaryBefore: 'word',
        },
      ],
      neumes: [
        {
          id: 'tor',
          kind: 'torculus',
          notes: [
            { id: 'tor-0', staffPosition: 5 },
            { id: 'tor-1', staffPosition: 6 },
            { id: 'tor-2', staffPosition: 5 },
          ],
        },
        {
          id: 'pod',
          kind: 'podatus',
          notes: [
            { id: 'pod-0', staffPosition: 2 },
            { id: 'pod-1', staffPosition: 3 },
          ],
          liquescence: 'diminutive',
        },
      ],
    },
  };
}

const notesOf = (prefix: string, positions: number[]) =>
  positions.map((p, i) => ({ id: `${prefix}-${i}`, staffPosition: p }));

/** Replaces the second neume (the Podatus) with this entry. */
const withNeume =
  (entry: Record<string, unknown>, version = 10) =>
  (e: Envelope) => {
    e.version = version;
    e.document.neumes[1] = entry;
  };

/** A v1 envelope over the base (no accidentals, no liquescence). */
const asV1 = (e: Envelope) => {
  e.version = 1;
  Reflect.deleteProperty(e.document, 'accidentals');
  delete e.document.neumes[1].liquescence;
};

/** A legacy draft-v2 envelope over the base. */
const asDraft = (e: Envelope) => {
  asV1(e);
  e.version = 2;
};

const readerCases: [string, (e: Envelope) => void][] = [
  ['valid base', () => {}],
  // Envelope.
  ['envelope: unknown field', (e) => Object.assign(e, { extra: 1 })],
  ['envelope: foreign format', (e) => (e.format = 'other')],
  ['envelope: version 11', (e) => (e.version = 11)],
  ['envelope: version 12', (e) => (e.version = 12)],
  ['envelope: version "10"', (e) => (e.version = '10')],
  // Document shape and header fields.
  ['document: missing title', (e) => delete e.document.title],
  ['document: unknown field', (e) => (e.document.extra = 1)],
  ['document: v4 with accidentals', (e) => (e.version = 4)],
  ['document: language', (e) => (e.document.lyricLanguage = 'fr')],
  ['document: title not text', (e) => (e.document.title = 1)],
  ['document: clef shape', (e) => (e.document.clef = { type: 'c' })],
  [
    'document: clef line 5',
    (e) => (e.document.clef = { type: 'c', staffLine: 5 }),
  ],
  ['document: neumes not array', (e) => (e.document.neumes = {} as never)],
  // Accidentals.
  ['accidental: shape', (e) => (e.document.accidentals[0].extra = 1)],
  ['accidental: kind', (e) => (e.document.accidentals[0].kind = 'sharp')],
  ['accidental: blank ID', (e) => (e.document.accidentals[0].id = ' ')],
  [
    'accidental: placement kind',
    (e) =>
      (e.document.accidentals[0].placement = {
        kind: 'below',
        noteId: 'tor-0',
      }),
  ],
  [
    'accidental: placement shape',
    (e) => (e.document.accidentals[0].placement = { kind: 'above-note' }),
  ],
  [
    'accidental: owner not a B',
    (e) => (e.document.accidentals[0].ownerNoteId = 'tor-1'),
  ],
  // Neume level: liquescence pre-check, shape, gates and tuples.
  [
    'liquescence: before v10',
    (e) => {
      e.version = 9;
    },
  ],
  [
    'liquescence: on a Torculus',
    (e) => (e.document.neumes[0].liquescence = 'diminutive'),
  ],
  [
    'liquescence: unknown value',
    (e) => (e.document.neumes[1].liquescence = 'auctus'),
  ],
  [
    'liquescence: Clivis augmentative',
    withNeume({
      id: 'pod',
      kind: 'clivis',
      notes: notesOf('pod', [3, 2]),
      liquescence: 'augmentative-descending',
    }),
  ],
  [
    'liquescence: own undefined is absent in JSON',
    (e) => (e.document.neumes[1].liquescence = undefined),
  ],
  ['neume: unknown field', (e) => (e.document.neumes[0].extra = 1)],
  ['neume: missing kind', (e) => delete e.document.neumes[0].kind],
  ['neume: blank ID', (e) => (e.document.neumes[0].id = '')],
  ['neume: unknown kind', (e) => (e.document.neumes[0].kind = 'quilisma')],
  ['neume: notes not array', (e) => (e.document.neumes[0].notes = 'x')],
  [
    'gate: bistropha in v5',
    (e) => {
      asV1(e);
      e.version = 5;
      e.document.accidentals = [];
      e.document.neumes[1] = {
        id: 'pod',
        kind: 'bistropha',
        notes: notesOf('pod', [3, 3]),
      };
    },
  ],
  [
    'gate: pes subpunctis in v6',
    (e) => {
      asV1(e);
      e.version = 6;
      e.document.accidentals = [];
      e.document.neumes[1] = {
        id: 'pod',
        kind: 'pes-subpunctis',
        notes: notesOf('pod', [1, 4, 3, 2]),
      };
    },
  ],
  [
    'gate: torculus resupinus in v8',
    (e) => {
      asV1(e);
      e.version = 8;
      e.document.accidentals = [];
      e.document.neumes[1] = {
        id: 'pod',
        kind: 'torculus-resupinus',
        notes: notesOf('pod', [1, 3, 2, 4]),
      };
    },
  ],
  [
    'gate: four-note scandicus in v7',
    (e) => {
      asV1(e);
      e.version = 7;
      e.document.accidentals = [];
      e.document.neumes[1] = {
        id: 'pod',
        kind: 'scandicus',
        notes: notesOf('pod', [0, 1, 2, 3]),
      };
    },
  ],
  [
    'tuple: punctum with two notes',
    withNeume({ id: 'pod', kind: 'punctum', notes: notesOf('pod', [2, 3]) }),
  ],
  [
    'tuple: punctum with no notes',
    withNeume({ id: 'pod', kind: 'punctum', notes: [] }),
  ],
  [
    'tuple: podatus with three notes',
    withNeume({ id: 'pod', kind: 'podatus', notes: notesOf('pod', [1, 2, 3]) }),
  ],
  [
    'tuple: bistropha with one note',
    withNeume({ id: 'pod', kind: 'bistropha', notes: notesOf('pod', [2]) }),
  ],
  [
    'tuple: torculus with two notes',
    withNeume({ id: 'pod', kind: 'torculus', notes: notesOf('pod', [1, 3]) }),
  ],
  [
    'tuple: scandicus with six notes',
    withNeume({
      id: 'pod',
      kind: 'scandicus',
      notes: notesOf('pod', [0, 1, 2, 3, 4, 5]),
    }),
  ],
  [
    'tuple: scandicus with two notes',
    withNeume({ id: 'pod', kind: 'scandicus', notes: notesOf('pod', [0, 1]) }),
  ],
  [
    'tuple: pes subpunctis with three notes',
    withNeume({
      id: 'pod',
      kind: 'pes-subpunctis',
      notes: notesOf('pod', [1, 4, 3]),
    }),
  ],
  [
    'tuple: compound with five notes',
    withNeume({
      id: 'pod',
      kind: 'porrectus-flexus',
      notes: notesOf('pod', [4, 1, 3, 2, 1]),
    }),
  ],
  // Stored kind against notes (CN-3 plan: per version gate).
  [
    'mismatch v1: clivis ascending',
    (e) => {
      asV1(e);
      e.document.neumes[1] = {
        id: 'pod',
        kind: 'clivis',
        notes: notesOf('pod', [2, 3]),
      };
    },
  ],
  [
    'mismatch v7: scandicus with four notes',
    (e) => {
      asV1(e);
      e.version = 7;
      e.document.accidentals = [];
      e.document.neumes[1] = {
        id: 'pod',
        kind: 'scandicus',
        notes: notesOf('pod', [0, 1, 2, 3]),
      };
    },
  ],
  [
    'mismatch v10: clivis augmentative-descending',
    withNeume({
      id: 'pod',
      kind: 'clivis',
      notes: notesOf('pod', [3, 1]),
      liquescence: 'augmentative-descending',
    }),
  ],
  [
    'mismatch v10: torculus notes stored as porrectus',
    withNeume({
      id: 'pod',
      kind: 'porrectus',
      notes: notesOf('pod', [1, 3, 2]),
    }),
  ],
  [
    'mismatch v10: podatus notes stored as clivis',
    withNeume({ id: 'pod', kind: 'clivis', notes: notesOf('pod', [2, 3]) }),
  ],
  [
    'mismatch v10: scandicus notes stored as climacus',
    withNeume({
      id: 'pod',
      kind: 'climacus',
      notes: notesOf('pod', [1, 2, 3, 4]),
    }),
  ],
  [
    'mismatch v10: unison stored as podatus',
    withNeume({ id: 'pod', kind: 'podatus', notes: notesOf('pod', [3, 3]) }),
  ],
  // Notes.
  [
    'note: unknown field',
    (e) =>
      ((e.document.neumes[0].notes as Record<string, unknown>[])[0].extra = 1),
  ],
  [
    'note: v1 mora',
    (e) => {
      asV1(e);
      (e.document.neumes[0].notes as Record<string, unknown>[])[0].mora = 1;
    },
  ],
  [
    'note: vertical episema false',
    (e) =>
      ((
        e.document.neumes[0].notes as Record<string, unknown>[]
      )[0].verticalEpisema = false),
  ],
  [
    'note: unknown form',
    (e) =>
      ((e.document.neumes[0].notes as Record<string, unknown>[])[0].form =
        'oriscus'),
  ],
  [
    'note: mora 2',
    (e) =>
      ((e.document.neumes[0].notes as Record<string, unknown>[])[0].mora = 2),
  ],
  [
    'note: episema 1',
    (e) =>
      ((e.document.neumes[0].notes as Record<string, unknown>[])[0].episema =
        1),
  ],
  [
    'note: position 1.5',
    (e) =>
      ((
        e.document.neumes[0].notes as Record<string, unknown>[]
      )[0].staffPosition = 1.5),
  ],
  [
    'note: blank ID',
    (e) =>
      ((e.document.neumes[0].notes as Record<string, unknown>[])[0].id = ' '),
  ],
  [
    'notation: virga in a torculus',
    (e) =>
      ((e.document.neumes[0].notes as Record<string, unknown>[])[1].form =
        'virga'),
  ],
  // Syllables, divisions, clef changes.
  ['syllable: shape', (e) => (e.document.syllables[0].extra = 1)],
  [
    'syllable: boundary',
    (e) => (e.document.syllables[0].boundaryBefore = 'space'),
  ],
  [
    'syllable: alignment shape',
    (e) => (e.document.syllables[0].alignment = { start: 0 }),
  ],
  [
    'syllable: alignment not numbers',
    (e) => (e.document.syllables[0].alignment = { start: '0', end: 1 }),
  ],
  ['division: shape', (e) => (e.document.divisions[0].extra = 1)],
  ['division: kind', (e) => (e.document.divisions[0].kind = 'huge')],
  ['clef change: shape', (e) => (e.document.clefChanges[0].extra = 1)],
  [
    'clef change: clef',
    (e) => (e.document.clefChanges[0].clef = { type: 'g', staffLine: 2 }),
  ],
  [
    'clef change: anchors',
    (e) => (e.document.clefChanges[0].beforeDivisionId = 'missing'),
  ],
  // Document-level checks.
  [
    'anchors: unknown neume',
    (e) => (e.document.syllables[0].startsAtNeumeId = 'missing'),
  ],
  [
    'anchors: alignment out of range',
    (e) => (e.document.syllables[0].alignment = { start: 0, end: 9 }),
  ],
  ['divisions: duplicate ID', (e) => (e.document.divisions[0].id = 'tor')],
  [
    'accidentals: unknown owner',
    (e) => (e.document.accidentals[0].ownerNoteId = 'missing'),
  ],
  // Precedence pairs.
  [
    'precedence: clef and neume',
    (e) => {
      e.document.clef = { type: 'c', staffLine: 5 };
      e.document.neumes[0].kind = 'quilisma';
    },
  ],
  [
    'precedence: accidental and neume',
    (e) => {
      e.document.accidentals[0].kind = 'sharp';
      e.document.neumes[0].kind = 'quilisma';
    },
  ],
  [
    'precedence: title and neume',
    (e) => {
      e.document.title = 1;
      e.document.neumes[0].kind = 'quilisma';
    },
  ],
  [
    'precedence: neume and syllable',
    (e) => {
      e.document.neumes[0].kind = 'quilisma';
      e.document.syllables[0].boundaryBefore = 'space';
    },
  ],
  [
    'precedence: neume and division',
    (e) => {
      e.document.neumes[0].kind = 'quilisma';
      e.document.divisions[0].kind = 'huge';
    },
  ],
  [
    'precedence: first neume before second',
    (e) => {
      e.document.neumes[0].kind = 'quilisma';
      e.document.neumes[1].kind = 'punctum';
    },
  ],
  [
    'precedence: mismatch and syllable',
    (e) => {
      e.document.neumes[1].kind = 'clivis';
      delete e.document.neumes[1].liquescence;
      e.document.syllables[0].boundaryBefore = 'space';
    },
  ],
  [
    'precedence: liquescence pre-check and missing kind',
    (e) => {
      delete e.document.neumes[1].kind;
    },
  ],
  [
    'precedence: liquescence pre-check and missing notes',
    (e) => {
      delete e.document.neumes[1].notes;
    },
  ],
  [
    'precedence: liquescence pre-check and unknown field',
    (e) => {
      e.document.neumes[1].extra = 1;
    },
  ],
  [
    'precedence: neume and lyric anchors',
    (e) => {
      e.document.neumes[0].kind = 'quilisma';
      e.document.syllables[0].startsAtNeumeId = 'missing';
    },
  ],
  [
    'precedence: anchors and duplicate IDs',
    (e) => {
      e.document.syllables[0].startsAtNeumeId = 'missing';
      e.document.divisions[0].id = 'tor';
    },
  ],
  [
    'precedence: duplicate IDs and accidentals',
    (e) => {
      e.document.divisions[0].id = 'tor';
      e.document.accidentals[0].ownerNoteId = 'missing';
    },
  ],
  // Draft v2.
  ['draft-v2: valid, no marks', asDraft],
  [
    'draft-v2: mora 1 on the final note',
    (e) => {
      asDraft(e);
      (e.document.neumes[0].notes as Record<string, unknown>[])[2].mora = 1;
    },
  ],
  [
    'draft-v2: mora 2',
    (e) => {
      asDraft(e);
      (e.document.neumes[0].notes as Record<string, unknown>[])[2].mora = 2;
    },
  ],
  [
    'draft-v2: mora on the first note',
    (e) => {
      asDraft(e);
      (e.document.neumes[0].notes as Record<string, unknown>[])[0].mora = 1;
    },
  ],
  [
    'draft-v2: mora 3',
    (e) => {
      asDraft(e);
      (e.document.neumes[0].notes as Record<string, unknown>[])[0].mora = 3;
    },
  ],
  [
    'draft-v2: episema false',
    (e) => {
      asDraft(e);
      (e.document.neumes[0].notes as Record<string, unknown>[])[0].episema =
        false;
    },
  ],
  [
    'draft-v2: liquescence',
    (e) => {
      asDraft(e);
      e.document.neumes[1].liquescence = 'diminutive';
    },
  ],
  [
    'draft-v2: form',
    (e) => {
      asDraft(e);
      (e.document.neumes[0].notes as Record<string, unknown>[])[0].form =
        'virga';
    },
  ],
  [
    'draft-v2: unknown note field before mora 2',
    (e) => {
      asDraft(e);
      const n = (e.document.neumes[0].notes as Record<string, unknown>[])[0];
      n.mora = 2;
      n.extra = 1;
    },
  ],
  [
    'draft-v2: duplicate ID before mora 2',
    (e) => {
      asDraft(e);
      const notes = e.document.neumes[0].notes as Record<string, unknown>[];
      notes[0].mora = 2;
      notes[1].id = 'tor-0';
    },
  ],
  [
    'draft-v2: mismatch before mora 2',
    (e) => {
      asDraft(e);
      (e.document.neumes[0].notes as Record<string, unknown>[])[0].mora = 2;
      e.document.neumes[1].kind = 'clivis';
    },
  ],
  [
    'draft-v2: unsupported kind before mora 2',
    (e) => {
      asDraft(e);
      (e.document.neumes[0].notes as Record<string, unknown>[])[0].mora = 2;
      e.document.neumes[1] = {
        id: 'pod',
        kind: 'bistropha',
        notes: notesOf('pod', [3, 3]),
      };
    },
  ],
];

function readerOutcomes(): string[] {
  return readerCases.map(([name, mutate]) => {
    const envelope = base();
    mutate(envelope);
    return `${name} → ${outcome(() => decodeDocument(JSON.stringify(envelope)))}`;
  });
}

const textCases: [string, () => string][] = [
  ['text: over 1 MiB', () => ' '.repeat(1024 * 1024 + 1)],
  ['text: invalid JSON', () => '{'],
  ['text: not an object', () => '[]'],
];

const readerPins = [
  'text: over 1 MiB → Error: Document exceeds the 1 MiB limit.',
  'text: invalid JSON → Error: Invalid JSON. Choose an intact .chant.json file.',
  'text: not an object → Error: Expected a JSON object.',
  'valid base → ok',
  'envelope: unknown field → Error: Expected fields: format, version, document.',
  'envelope: foreign format → Error: This is not a Gregorian Chant Editor file.',
  // CN-5B-6 (owner-authorized exception, gate G-C): v11 is read, so this
  // v10-shaped document relabelled v11 is rejected by the strict v11 group
  // shape, and the supported-version diagnostic includes 11.
  'envelope: version 11 → Error: Expected fields: id, notes.',
  'envelope: version 12 → Error: Unsupported schema version. This editor reads versions 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 and 11.',
  'envelope: version "10" → Error: Unsupported schema version. This editor reads versions 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 and 11.',
  'document: missing title → Error: Expected fields: title, lyricLanguage, clef, neumes, syllables, divisions, clefChanges, accidentals.',
  'document: unknown field → Error: Expected fields: title, lyricLanguage, clef, neumes, syllables, divisions, clefChanges, accidentals.',
  'document: v4 with accidentals → Error: Expected fields: title, lyricLanguage, clef, neumes, syllables, divisions, clefChanges.',
  'document: language → Error: Unsupported lyric language.',
  'document: title not text → Error: Expected text.',
  'document: clef shape → Error: Expected fields: type, staffLine.',
  'document: clef line 5 → Error: Clefs require C/F and staff line 1–4.',
  'document: neumes not array → Error: Expected an array.',
  'accidental: shape → Error: Expected fields: id, kind, ownerNoteId.',
  'accidental: kind → Error: Unknown accidental kind.',
  'accidental: blank ID → Error: IDs must be nonblank.',
  'accidental: placement kind → Error: Unknown accidental placement.',
  'accidental: placement shape → Error: Expected fields: kind, noteId.',
  'accidental: owner not a B → Error: Invalid accidental identity, B ownership or placement span.',
  'liquescence: before v10 → Error: Unsupported neume appearance for this schema version.',
  'liquescence: on a Torculus → Error: Only a Podatus or Clivis may be liquescent.',
  'liquescence: unknown value → Error: Unknown liquescent appearance for this neume.',
  'liquescence: Clivis augmentative → Error: Unknown liquescent appearance for this neume.',
  'liquescence: own undefined is absent in JSON → ok',
  'neume: unknown field → Error: Expected fields: id, kind, notes.',
  'neume: missing kind → Error: Expected fields: id, kind, notes.',
  'neume: blank ID → Error: IDs must be nonblank.',
  'neume: unknown kind → Error: Unsupported neume kind.',
  'neume: notes not array → Error: Expected an array.',
  'gate: bistropha in v5 → Error: Unsupported neume kind for this schema version.',
  'gate: pes subpunctis in v6 → Error: Unsupported neume kind for this schema version.',
  'gate: torculus resupinus in v8 → Error: Unsupported neume kind for this schema version.',
  'gate: four-note scandicus in v7 → Error: Three-note neume requires three notes.',
  'tuple: punctum with two notes → Error: Punctum requires one note.',
  'tuple: punctum with no notes → Error: Punctum requires one note.',
  'tuple: podatus with three notes → Error: Two-note neume requires two notes.',
  'tuple: bistropha with one note → Error: Two-note neume requires two notes.',
  'tuple: torculus with two notes → Error: Three-note neume requires three notes.',
  'tuple: scandicus with six notes → Error: Scandicus and Climacus require three, four or five notes.',
  'tuple: scandicus with two notes → Error: Scandicus and Climacus require three, four or five notes.',
  'tuple: pes subpunctis with three notes → Error: Pes subpunctis requires four or five notes.',
  'tuple: compound with five notes → Error: Compound neume requires four notes.',
  'mismatch v1: clivis ascending → Error: Invalid neume contour, note form or rhythmic pattern.',
  'mismatch v7: scandicus with four notes → Error: Three-note neume requires three notes.',
  'mismatch v10: clivis augmentative-descending → Error: Unknown liquescent appearance for this neume.',
  'mismatch v10: torculus notes stored as porrectus → Error: Invalid neume contour, note form or rhythmic pattern.',
  'mismatch v10: podatus notes stored as clivis → Error: Invalid neume contour, note form or rhythmic pattern.',
  'mismatch v10: scandicus notes stored as climacus → Error: Invalid neume contour, note form or rhythmic pattern.',
  'mismatch v10: unison stored as podatus → Error: Invalid neume contour, note form or rhythmic pattern.',
  'note: unknown field → Error: Expected fields: id, staffPosition.',
  'note: v1 mora → Error: Expected fields: id, staffPosition.',
  'note: vertical episema false → Error: Vertical episema must be true or omitted.',
  'note: unknown form → Error: Unknown note form.',
  'note: mora 2 → Error: Mora must be 1 or omitted.',
  'note: episema 1 → Error: Horizontal episema must be true or omitted.',
  'note: position 1.5 → Error: Note positions must be safe integers.',
  'note: blank ID → Error: IDs must be nonblank.',
  'notation: virga in a torculus → Error: Invalid neume contour, note form or rhythmic pattern.',
  'syllable: shape → Error: Expected fields: id, text, startsAtNeumeId, boundaryBefore.',
  'syllable: boundary → Error: Invalid lyric boundary.',
  'syllable: alignment shape → Error: Expected fields: start, end.',
  'syllable: alignment not numbers → Error: Alignment requires grapheme indexes.',
  'division: shape → Error: Expected fields: id, kind, beforeNeumeId.',
  'division: kind → Error: Invalid division.',
  'clef change: shape → Error: Expected fields: id, clef, beforeNeumeId, beforeDivisionId.',
  'clef change: clef → Error: Clefs require C/F and staff line 1–4.',
  'clef change: anchors → Error: Duplicate IDs or invalid division/clef slot anchors.',
  'anchors: unknown neume → Error: Invalid lyric text, anchor order, boundary or alignment.',
  'anchors: alignment out of range → Error: Invalid lyric text, anchor order, boundary or alignment.',
  'divisions: duplicate ID → Error: Duplicate IDs or invalid division/clef slot anchors.',
  'accidentals: unknown owner → Error: Invalid accidental identity, B ownership or placement span.',
  'precedence: clef and neume → Error: Clefs require C/F and staff line 1–4.',
  'precedence: accidental and neume → Error: Unknown accidental kind.',
  'precedence: title and neume → Error: Expected text.',
  'precedence: neume and syllable → Error: Unsupported neume kind.',
  'precedence: neume and division → Error: Unsupported neume kind.',
  'precedence: first neume before second → Error: Unsupported neume kind.',
  'precedence: mismatch and syllable → Error: Invalid neume contour, note form or rhythmic pattern.',
  'precedence: liquescence pre-check and missing kind → Error: Only a Podatus or Clivis may be liquescent.',
  'precedence: liquescence pre-check and missing notes → Error: Expected fields: id, kind, notes.',
  'precedence: liquescence pre-check and unknown field → Error: Expected fields: id, kind, notes.',
  'precedence: neume and lyric anchors → Error: Unsupported neume kind.',
  'precedence: anchors and duplicate IDs → Error: Invalid lyric text, anchor order, boundary or alignment.',
  'precedence: duplicate IDs and accidentals → Error: Duplicate IDs or invalid division/clef slot anchors.',
  'draft-v2: valid, no marks → ok',
  'draft-v2: mora 1 on the final note → ok',
  'draft-v2: mora 2 → IncompatibleDraftDocumentError: This draft-v2 score requires resolution: unsupported mora assignments on tor-2. Its original data has not been converted. Retain the original file or download the cached source, then explicitly revise its notation in a compatible editor.',
  'draft-v2: mora on the first note → IncompatibleDraftDocumentError: This draft-v2 score requires resolution: unsupported mora assignments on tor-0. Its original data has not been converted. Retain the original file or download the cached source, then explicitly revise its notation in a compatible editor.',
  'draft-v2: mora 3 → Error: Mora must be 1 or 2 in the legacy draft, or omitted.',
  'draft-v2: episema false → Error: Horizontal episema must be true or omitted.',
  'draft-v2: liquescence → Error: Unsupported neume appearance for this schema version.',
  'draft-v2: form → Error: Expected fields: id, staffPosition.',
  'draft-v2: unknown note field before mora 2 → Error: Expected fields: id, staffPosition.',
  'draft-v2: duplicate ID before mora 2 → Error: Duplicate IDs or invalid division/clef slot anchors.',
  'draft-v2: mismatch before mora 2 → Error: Invalid neume contour, note form or rhythmic pattern.',
  'draft-v2: unsupported kind before mora 2 → Error: Unsupported neume kind for this schema version.',
];

describe('reader error matrix (CN-3b baseline)', () => {
  it('pins the exact class and message of every reader failure site', () => {
    const rows = [
      ...textCases.map(
        ([name, text]) => `${name} → ${outcome(() => decodeDocument(text()))}`,
      ),
      ...readerOutcomes(),
    ];
    expect(rows).toHaveLength(readerPins.length);
    expect(rows).toEqual(readerPins);
  });
});

// ---------------------------------------------------------------------------
// Encoder error matrix: in-memory documents that `encodeDocument` refuses.

const p = staffPosition;
const memoryBase = (): ChantDocument =>
  validateDocument(base().document, 10) as ChantDocument;

/** The first neume's notes over an unsupported contour, with no kind. */
const unsupportedTorculus = (d: ChantDocument) => ({
  ...d.neumes[0],
  notes: [
    { id: 'tor-0', staffPosition: p(5) },
    { id: 'tor-1', staffPosition: p(6) },
    { id: 'tor-2', staffPosition: p(6) },
  ],
});

/** The first neume with a virga on its second note: authored notation. */
const virgaTorculus = (d: ChantDocument) => ({
  ...d.neumes[0],
  notes: d.neumes[0].notes.map((n, i) =>
    i === 1 ? { ...n, form: 'virga' } : n,
  ),
});

// CN-5B-8 (decision G-E-4): the encoder writes v11, so the matrix is
// restated for the v11 reader, row by row in the CN-5B-8 verification
// record. Own-kind rows keep failing, with the v11 field message; the
// six-note and unsupported-contour rows are valid unnamed groups and
// encode; the empty group and the liquescence rows take the v11 reader's
// messages.
//
// CN-3d (plan 5.2): a group stores no kind, and the encoder's strict shape
// rejects any own `kind`, `undefined` included, as an unknown field. Rows
// that state or override a kind (own kind undefined, unknown kind, the four
// mismatches and the three combined mismatch rows) therefore fail with that
// message; the "six-note scandicus" and "empty punctum" rows lose their
// kind and fail as unclassifiable groups. The CN-3b messages of every
// changed row are recorded in the verification README.
const encoderCases: [string, (d: ChantDocument) => unknown][] = [
  ['valid base', (d) => d],
  [
    'unknown neume field',
    (d) => ({ ...d, neumes: [{ ...d.neumes[0], extra: 1 }, d.neumes[1]] }),
  ],
  [
    'own kind undefined',
    (d) => ({
      ...d,
      neumes: [{ ...d.neumes[0], kind: undefined }, d.neumes[1]],
    }),
  ],
  [
    'unknown kind',
    (d) => ({
      ...d,
      neumes: [{ ...d.neumes[0], kind: 'quilisma' }, d.neumes[1]],
    }),
  ],
  [
    'mismatch: podatus stored as clivis',
    (d) => ({
      ...d,
      neumes: [
        d.neumes[0],
        {
          id: 'pod',
          kind: 'clivis',
          notes: [
            { id: 'pod-0', staffPosition: p(2) },
            { id: 'pod-1', staffPosition: p(3) },
          ],
        },
      ],
    }),
  ],
  [
    'mismatch: unison stored as podatus',
    (d) => ({
      ...d,
      neumes: [
        d.neumes[0],
        {
          id: 'pod',
          kind: 'podatus',
          notes: [
            { id: 'pod-0', staffPosition: p(3) },
            { id: 'pod-1', staffPosition: p(3) },
          ],
        },
      ],
    }),
  ],
  [
    'mismatch: torculus notes stored as porrectus',
    (d) => ({
      ...d,
      neumes: [{ ...d.neumes[0], kind: 'porrectus' }, d.neumes[1]],
    }),
  ],
  [
    'mismatch: three notes stored as podatus',
    (d) => ({
      ...d,
      neumes: [{ ...d.neumes[0], kind: 'podatus' }, d.neumes[1]],
    }),
  ],
  [
    'six-note scandicus',
    (d) => ({
      ...d,
      neumes: [
        d.neumes[0],
        {
          id: 'pod',
          notes: [0, 1, 2, 3, 4, 5].map((x) => ({
            id: `pod-${x}`,
            staffPosition: p(x),
          })),
        },
      ],
    }),
  ],
  [
    'empty punctum',
    (d) => ({
      ...d,
      neumes: [d.neumes[0], { id: 'pod', notes: [] }],
    }),
  ],
  [
    'unsupported contour stored as torculus',
    (d) => ({
      ...d,
      neumes: [
        {
          ...d.neumes[0],
          notes: [
            { id: 'tor-0', staffPosition: p(5) },
            { id: 'tor-1', staffPosition: p(6) },
            { id: 'tor-2', staffPosition: p(6) },
          ],
        },
        d.neumes[1],
      ],
    }),
  ],
  [
    'liquescence on a torculus',
    (d) => ({
      ...d,
      neumes: [{ ...d.neumes[0], liquescence: 'diminutive' }, d.neumes[1]],
    }),
  ],
  [
    'own liquescence undefined',
    (d) => ({
      ...d,
      neumes: [d.neumes[0], { ...d.neumes[1], liquescence: undefined }],
    }),
  ],
  [
    'virga in a torculus',
    (d) => ({
      ...d,
      neumes: [
        {
          ...d.neumes[0],
          notes: d.neumes[0].notes.map((n, i) =>
            i === 1 ? { ...n, form: 'virga' } : n,
          ),
        },
        d.neumes[1],
      ],
    }),
  ],
  [
    'unknown note field',
    (d) => ({
      ...d,
      neumes: [
        {
          ...d.neumes[0],
          notes: d.neumes[0].notes.map((n, i) =>
            i === 0 ? { ...n, extra: 1 } : n,
          ),
        },
        d.neumes[1],
      ],
    }),
  ],
  [
    'clef error and mismatch',
    (d) => ({
      ...d,
      clef: { type: 'c', staffLine: 5 },
      neumes: [{ ...d.neumes[0], kind: 'porrectus' }, d.neumes[1]],
    }),
  ],
  [
    'mismatch and syllable error',
    (d) => ({
      ...d,
      neumes: [{ ...d.neumes[0], kind: 'porrectus' }, d.neumes[1]],
      syllables: [{ ...d.syllables[0], boundaryBefore: 'space' }],
    }),
  ],
  [
    'mismatch and duplicate IDs',
    (d) => ({
      ...d,
      neumes: [{ ...d.neumes[0], kind: 'porrectus' }, d.neumes[1]],
      divisions: [{ ...d.divisions[0], id: 'tor' }],
    }),
  ],
  // CN-3d: the three combined rows above now fail at the own `kind`, a
  // neume fault like the mismatch they named. These kind-less rows keep the
  // other fault of each beside a neume fault a group can express (an
  // unsupported contour), so the precedence stays pinned.
  [
    'clef error and unsupported contour',
    (d) => ({
      ...d,
      clef: { type: 'c', staffLine: 5 },
      neumes: [unsupportedTorculus(d), d.neumes[1]],
    }),
  ],
  [
    'unsupported contour and syllable error',
    (d) => ({
      ...d,
      neumes: [unsupportedTorculus(d), d.neumes[1]],
      syllables: [{ ...d.syllables[0], boundaryBefore: 'space' }],
    }),
  ],
  [
    'unsupported contour and duplicate IDs',
    (d) => ({
      ...d,
      neumes: [unsupportedTorculus(d), d.neumes[1]],
      divisions: [{ ...d.divisions[0], id: 'tor' }],
    }),
  ],
  // CN-5B-8: an unsupported contour is now a valid unnamed group, so the
  // two rows above reach the later fault. These rows keep a kind-less neume
  // fault (authored notation: a virga a Torculus does not allow) beside the
  // same faults, so the precedence stays pinned.
  [
    'authored notation and syllable error',
    (d) => ({
      ...d,
      neumes: [virgaTorculus(d), d.neumes[1]],
      syllables: [{ ...d.syllables[0], boundaryBefore: 'space' }],
    }),
  ],
  [
    'authored notation and duplicate IDs',
    (d) => ({
      ...d,
      neumes: [virgaTorculus(d), d.neumes[1]],
      divisions: [{ ...d.divisions[0], id: 'tor' }],
    }),
  ],
  [
    'duplicate IDs',
    (d) => ({ ...d, divisions: [{ ...d.divisions[0], id: 'tor' }] }),
  ],
  ['unknown document field', (d) => ({ ...d, extra: 1 })],
];

const encoderPins = [
  'valid base → ok',
  'unknown neume field → Error: Expected fields: id, notes.',
  'own kind undefined → Error: Expected fields: id, notes.',
  'unknown kind → Error: Expected fields: id, notes.',
  'mismatch: podatus stored as clivis → Error: Expected fields: id, notes.',
  'mismatch: unison stored as podatus → Error: Expected fields: id, notes.',
  'mismatch: torculus notes stored as porrectus → Error: Expected fields: id, notes.',
  'mismatch: three notes stored as podatus → Error: Expected fields: id, notes.',
  'six-note scandicus → ok',
  'empty punctum → Error: A note group requires at least one note.',
  'unsupported contour stored as torculus → ok',
  'liquescence on a torculus → Error: Invalid neume contour, note form or rhythmic pattern.',
  'own liquescence undefined → Error: Unknown liquescent appearance.',
  'virga in a torculus → Error: Invalid neume contour, note form or rhythmic pattern.',
  'unknown note field → Error: Expected fields: id, staffPosition.',
  'clef error and mismatch → Error: Clefs require C/F and staff line 1–4.',
  'mismatch and syllable error → Error: Expected fields: id, notes.',
  'mismatch and duplicate IDs → Error: Expected fields: id, notes.',
  'clef error and unsupported contour → Error: Clefs require C/F and staff line 1–4.',
  'unsupported contour and syllable error → Error: Invalid lyric boundary.',
  'unsupported contour and duplicate IDs → Error: Duplicate IDs or invalid division/clef slot anchors.',
  'authored notation and syllable error → Error: Invalid neume contour, note form or rhythmic pattern.',
  'authored notation and duplicate IDs → Error: Invalid neume contour, note form or rhythmic pattern.',
  'duplicate IDs → Error: Duplicate IDs or invalid division/clef slot anchors.',
  'unknown document field → Error: Expected fields: title, lyricLanguage, clef, neumes, syllables, divisions, clefChanges, accidentals.',
];

describe('encoder error matrix (CN-3b baseline)', () => {
  it('pins the exact class and message for in-memory documents', () => {
    const rows = encoderCases.map(([name, build]) => {
      const input = build(memoryBase()) as ChantDocument;
      return `${name} → ${outcome(() => encodeDocument(input))}`;
    });
    expect(rows).toEqual(encoderPins);
  });
});

it('classification agrees with every stored kind of the inventory', () => {
  for (const neume of wireInventory())
    expect(classifyContour(neume.notes)).toBe(neume.kind);
});
