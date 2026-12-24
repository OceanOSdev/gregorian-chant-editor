import { beforeAll, describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteGroup,
} from '../domain/chant-document';
import type { MusicalClipboard } from '../commands/musical-passage-clipboard';
import {
  canonicalJson,
  documentOf,
  sign,
} from '../commands/structural-neume-test-support';
import { v10Text } from '../domain/neume-test-support';

// CN-5B-6: native v11 (CN-5B plan, CN-5B-6; CN-5A design, section 6.3;
// ADR 0016), the sole writer since CN-5B-8:
//
// - the v11 reader accepts any valid group;
// - the writer writes v11, whatever the document holds;
// - v1 to v10 are still read, by their unchanged readers.

async function modules() {
  return {
    ...(await import('./native-document')),
    ...(await import('./browser-document')),
    ...(await import('../commands/musical-passage-clipboard')),
    ...(await import('../domain/accidentals')),
    ...(await import('../domain/neume')),
    ...(await import('../state/selection')),
  };
}
type Modules = Awaited<ReturnType<typeof modules>>;
let on: Modules;
beforeAll(async () => {
  on = await modules();
});

const exampleSources = import.meta.glob<string>('../examples/*.chant.json', {
  query: '?raw',
  import: 'default',
  eager: true,
});
/** Every committed native file: the bundled examples and the fixtures. */
const fixtureSources = {
  ...exampleSources,
  ...import.meta.glob<string>('../../../docs/verification/**/*.chant.json', {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
};

const utf8 = (text: string) => new TextEncoder().encode(text).length;

/** The outcome of a read or write: `ok`, or the error class and message. */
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

function note(
  id: string,
  position: number,
  marks: Partial<ChantNote> = {},
): ChantNote {
  return { id, staffPosition: staffPosition(position), ...marks };
}

function group(
  id: string,
  positions: readonly number[],
  marks: Record<number, Partial<ChantNote>> = {},
  liquescence?: NoteGroup['liquescence'],
): NoteGroup {
  const [first, ...rest] = positions.map((position, index) =>
    note(`${id}${index}`, position, marks[index]),
  );
  if (!first) throw new Error('empty');
  return liquescence
    ? { id, notes: [first, ...rest], liquescence }
    : { id, notes: [first, ...rest] };
}

/**
 * The representative document of the G-C record: a liquescent Podatus, a
 * seven-note unnamed group with both episemata and a final mora, an unnamed
 * group whose B owns a flat placed above the final note of the group before
 * it, a Punctum, lyrics
 * anchored to three groups, a division and a clef change.
 */
const specimen = (): ChantDocument =>
  documentOf(
    [
      group('p', [0, 1], {}, 'diminutive'),
      group('u', [2, 2, 3, 5, 4, 4, 6], {
        1: { verticalEpisema: true },
        3: { episema: true },
        6: { mora: 1 },
      }),
      group('b', [1, 1, 3]),
      group('c', [1]),
    ],
    {
      title: 'v11 specimen',
      syllables: [
        { id: 's0', text: 'Sal', startsAtNeumeId: 'p', boundaryBefore: 'word' },
        {
          id: 's1',
          text: 've',
          startsAtNeumeId: 'u',
          boundaryBefore: 'continuation',
        },
        {
          id: 's2',
          text: 're',
          startsAtNeumeId: 'b',
          boundaryBefore: 'continuation',
        },
      ],
      divisions: [{ id: 'd0', kind: 'minor', beforeNeumeId: 'c' }],
      clefChanges: [
        {
          id: 'k0',
          clef: { type: 'c', staffLine: 4 },
          beforeNeumeId: 'c',
          beforeDivisionId: null,
        },
      ],
      accidentals: [sign('a0', 'flat', 'b2', 'u6')],
    },
  );

/** The exact v11 bytes of the specimen (gate G-C). */
const specimenV11 = `{
  "format": "gregorian-chant-editor",
  "version": 11,
  "document": {
    "accidentals": [
      {
        "id": "a0",
        "kind": "flat",
        "ownerNoteId": "b2",
        "placement": {
          "kind": "above-note",
          "noteId": "u6"
        }
      }
    ],
    "title": "v11 specimen",
    "lyricLanguage": "la",
    "clef": {
      "type": "c",
      "staffLine": 3
    },
    "neumes": [
      {
        "id": "p",
        "notes": [
          {
            "id": "p0",
            "staffPosition": 0
          },
          {
            "id": "p1",
            "staffPosition": 1
          }
        ],
        "liquescence": "diminutive"
      },
      {
        "id": "u",
        "notes": [
          {
            "id": "u0",
            "staffPosition": 2
          },
          {
            "id": "u1",
            "staffPosition": 2,
            "verticalEpisema": true
          },
          {
            "id": "u2",
            "staffPosition": 3
          },
          {
            "id": "u3",
            "staffPosition": 5,
            "episema": true
          },
          {
            "id": "u4",
            "staffPosition": 4
          },
          {
            "id": "u5",
            "staffPosition": 4
          },
          {
            "id": "u6",
            "staffPosition": 6,
            "mora": 1
          }
        ]
      },
      {
        "id": "b",
        "notes": [
          {
            "id": "b0",
            "staffPosition": 1
          },
          {
            "id": "b1",
            "staffPosition": 1
          },
          {
            "id": "b2",
            "staffPosition": 3
          }
        ]
      },
      {
        "id": "c",
        "notes": [
          {
            "id": "c0",
            "staffPosition": 1
          }
        ]
      }
    ],
    "syllables": [
      {
        "id": "s0",
        "text": "Sal",
        "startsAtNeumeId": "p",
        "boundaryBefore": "word"
      },
      {
        "id": "s1",
        "text": "ve",
        "startsAtNeumeId": "u",
        "boundaryBefore": "continuation"
      },
      {
        "id": "s2",
        "text": "re",
        "startsAtNeumeId": "b",
        "boundaryBefore": "continuation"
      }
    ],
    "divisions": [
      {
        "id": "d0",
        "kind": "minor",
        "beforeNeumeId": "c"
      }
    ],
    "clefChanges": [
      {
        "id": "k0",
        "clef": {
          "type": "c",
          "staffLine": 4
        },
        "beforeNeumeId": "c",
        "beforeDivisionId": null
      }
    ]
  }
}`;

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** A one-record v11 file over the specimen's other fields. */
const v11File = (neumes: unknown[], document: Record<string, unknown> = {}) =>
  JSON.stringify({
    format: 'gregorian-chant-editor',
    version: 11,
    document: {
      accidentals: [],
      title: 'T',
      lyricLanguage: 'la',
      clef: { type: 'c', staffLine: 3 },
      neumes,
      syllables: [],
      divisions: [],
      clefChanges: [],
      ...document,
    },
  });
const wireNotes = (positions: readonly number[], prefix = 'w') =>
  positions.map((p, i) => ({ id: `${prefix}${i}`, staffPosition: p }));

describe('the v11 schema and its serialization', () => {
  it('pins the exact v11 bytes of the representative document', () => {
    const text = on.encodeDocument(specimen());
    expect(text).toBe(specimenV11);
    // Nothing derived is written: no kind, construction, part, profile,
    // rule, fallback, break, cut or geometry.
    expect(text).not.toMatch(
      /"(kind": "(punctum|podatus|clivis|torculus)|construction|parts?|profile|rule|fallback|break|cut|geometry|width|x|y)"/,
    );
    expect(on.decodeDocument(text)).toEqual(specimen());
  });

  it('preserves group and note IDs, order, pitches, marks, anchors and accidental ownership', () => {
    const read = on.decodeDocument(on.encodeDocument(specimen()));
    expect(read.neumes.map((g) => g.id)).toEqual(['p', 'u', 'b', 'c']);
    expect(read.neumes[1].notes.map((n) => [n.id, n.staffPosition])).toEqual(
      [2, 2, 3, 5, 4, 4, 6].map((p, i) => [`u${i}`, p]),
    );
    expect(read.neumes[1].notes[1].verticalEpisema).toBe(true);
    expect(read.neumes[1].notes[3].episema).toBe(true);
    expect(read.neumes[1].notes[6].mora).toBe(1);
    expect(read.neumes[0].liquescence).toBe('diminutive');
    expect(read.syllables.map((s) => s.startsAtNeumeId)).toEqual([
      'p',
      'u',
      'b',
    ]);
    expect(read.accidentals).toEqual([sign('a0', 'flat', 'b2', 'u6')]);
    expect(on.resolveEffectivePitches(read)).toEqual(
      on.resolveEffectivePitches(specimen()),
    );
  });

  it('pins the v11 bytes of every bundled example', async () => {
    const rows: string[] = [];
    for (const name of Object.keys(exampleSources).sort()) {
      const document = on.decodeDocument(exampleSources[name]);
      const text = on.encodeDocument(document);
      expect(JSON.parse(text).version).toBe(11);
      expect(on.decodeDocument(text)).toEqual(document);
      rows.push(`${name.replace('../examples/', '')} ${await sha256(text)}`);
    }
    expect(rows).toEqual(bundledV11Pins);
  });
});

/** SHA-256 of the enabled v11 encoding of each bundled example. */
const bundledV11Pins: string[] = [
  'Canticle-of-Simeon.chant.json 8eb579120db53e187ee26db839b6bfb5aa2d866586a48d9d1d0a5c496c2ea774',
  'Dies-Irae.chant.json 20682905eab22ccd691f2dc8a5cf5deb4349e9347acc3acbf001751d2ac586fd',
  'In-manus-tuas.chant.json a2ba64c2ac2be35944cbd3ec0963835cedd627823a7f53f2dc78db4b80adf424',
  'Kyrie-XI.chant.json afc9e0292d32c9cf09b3ccb2ce80657e9c559ccd7d8500a823286473f8a50679',
  'Requiem-Aeternam-Graduale.chant.json 187bd29ecaa5f62cff4e71d4a806b262d821c194a25bb4662c468367059ef7f0',
  'Salve-Regina-Dominican.chant.json 982d2baf81d632f62a995b8774da2c63b0ebedc8c3f2f0ab1522b147b041bf8f',
  'Te-lucis-ante-terminum.chant.json 35886ba95e2bf06b7916a0b157700732fe30b9179c3e863cc4dd810e0635f6d6',
  'blessing-at-the-end-of-Compline.chant.json ce336d8a0e957bd284e14f6bcec5dd2bdb9fd61631e9dd97d9229ba9a301e2fa',
  'de-profundis-antiphon.chant.json 1f05055256345c75ad0e2e4c78435a02509fca74db5da62b2da2e7afc23683a5',
  'pater-noster.chant.json 9c24e75c34fc073dd4cf83100edccc6c1eb6188570fdc77a83f457c60cc7c3cf',
  'salva-nos.chant.json 49b06fadf334a5bd48cc9e98373b8f92f50af362e6a71d9b5ff7d786d961bad8',
];

describe('the writer writes v11 alone', () => {
  it('writes v11 for any document, named figures only or not', () => {
    expect(on.currentSchemaVersion).toBe(11);
    const namedOnly = [
      ...Object.values(exampleSources).map((s) => on.decodeDocument(s)),
      documentOf([group('p', [0, 1], {}, 'diminutive'), group('c', [1])]),
      on.blankDocument(),
    ];
    const withUnnamed = [
      specimen(),
      documentOf([group('u', [0, 0, 1])]),
      documentOf([
        group(
          'l',
          Array.from({ length: 255 }, (_, i) => i % 5),
        ),
      ]),
    ];
    for (const document of [...namedOnly, ...withUnnamed])
      expect(JSON.parse(on.encodeDocument(document)).version).toBe(11);
  });

  it('writes stable v11 for every committed file', () => {
    // Restated for v11 at CN-5B-8: the v11 bytes of the bundled examples
    // are pinned above, and the legacy files' reading by the persistence
    // pins.
    for (const [name, source] of Object.entries(fixtureSources)) {
      if (JSON.parse(source).version === 2) continue; // draft v2: no write
      const document = on.decodeDocument(source);
      const text = on.encodeDocument(document);
      expect(JSON.parse(text).version, name).toBe(11);
      expect(on.encodeDocument(on.decodeDocument(text)), name).toBe(text);
    }
  });
});

describe('v11 read', () => {
  it('loads the v11 form of every committed file to the same document', () => {
    for (const [name, source] of Object.entries(fixtureSources)) {
      if (JSON.parse(source).version === 2) continue;
      const document = on.decodeDocument(source);
      const v11 = on.encodeDocument(document);
      const read = on.decodeDocument(v11);
      expect(read, name).toEqual(document);
      // No semantic loss: saved again, it is the same v11 bytes.
      expect(on.encodeDocument(read), name).toBe(v11);
    }
  });

  it('accepts an unnamed, a six-note and a 255-note group, and refuses an over-limit group', () => {
    for (const positions of [
      [0, 0, 1],
      [0, 1, 2, 3, 4, 5],
      [2, 2, 3, 5, 4, 4, 6],
      Array.from({ length: 255 }, (_, i) => i % 3),
    ]) {
      const file = v11File([{ id: 'w', notes: wireNotes(positions) }]);
      expect(outcome(() => on.decodeDocument(file))).toBe('ok');
    }
    const over = v11File([
      {
        id: 'w',
        notes: wireNotes(Array.from({ length: 256 }, (_, i) => i % 3)),
      },
    ]);
    expect(outcome(() => on.decodeDocument(over))).toBe(
      'Error: A note group may hold at most 255 notes.',
    );
  });
});

describe('v11 strictness', () => {
  // Each row: a mutation of a valid one-group file, and its exact outcome.
  const valid = () => ({ id: 'w', notes: wireNotes([0, 0, 1, 3]) });
  const named = () => ({ id: 'w', notes: wireNotes([0, 1]) });
  const rows: [string, () => string, string][] = [
    [
      'stored kind on an unnamed group',
      () => v11File([{ ...valid(), kind: 'scandicus' }]),
      'Error: Expected fields: id, notes.',
    ],
    [
      'stored kind that is the figure of its notes',
      () => v11File([{ ...named(), kind: 'podatus' }]),
      'Error: Expected fields: id, notes.',
    ],
    ...(
      [
        'construction',
        'parts',
        'profile',
        'rule',
        'fallback',
        'breaks',
        'cut',
        'geometry',
      ] as const
    ).map((field): [string, () => string, string] => [
      `stored ${field}`,
      () => v11File([{ ...valid(), [field]: [] }]),
      'Error: Expected fields: id, notes.',
    ]),
    [
      'missing notes',
      () => v11File([{ id: 'w' }]),
      'Error: Expected fields: id, notes.',
    ],
    [
      'empty note list',
      () => v11File([{ id: 'w', notes: [] }]),
      'Error: A note group requires at least one note.',
    ],
    [
      'notes not a list',
      () => v11File([{ id: 'w', notes: {} }]),
      'Error: Expected an array.',
    ],
    [
      'unknown note field',
      () =>
        v11File([
          { id: 'w', notes: [{ id: 'n', staffPosition: 0, glyph: 'x' }] },
        ]),
      'Error: Expected fields: id, staffPosition.',
    ],
    [
      'unsafe position',
      () =>
        v11File([{ id: 'w', notes: [{ id: 'n', staffPosition: 2 ** 53 }] }]),
      'Error: Note positions must be safe integers.',
    ],
    [
      'blank group ID',
      () => v11File([{ id: ' ', notes: wireNotes([0]) }]),
      'Error: IDs must be nonblank.',
    ],
    [
      'null liquescence',
      () => v11File([{ ...named(), liquescence: null }]),
      'Error: Unknown liquescent appearance.',
    ],
    [
      'unknown liquescence',
      () => v11File([{ ...named(), liquescence: 'semivocalis' }]),
      'Error: Unknown liquescent appearance.',
    ],
    [
      'liquescence the figure does not allow',
      () =>
        v11File([
          {
            id: 'w',
            notes: wireNotes([1, 0]),
            liquescence: 'augmentative-descending',
          },
        ]),
      'Error: Invalid neume contour, note form or rhythmic pattern.',
    ],
    [
      'liquescence on an unnamed group',
      () => v11File([{ ...valid(), liquescence: 'diminutive' }]),
      'Error: Invalid neume contour, note form or rhythmic pattern.',
    ],
    [
      'form on an unnamed group',
      () =>
        v11File([
          {
            id: 'w',
            notes: wireNotes([0, 0, 1, 3]).map((n, i) =>
              i === 1 ? { ...n, form: 'quilisma' } : n,
            ),
          },
        ]),
      'Error: Invalid neume contour, note form or rhythmic pattern.',
    ],
    [
      'interior mora on an unnamed group',
      () =>
        v11File([
          {
            id: 'w',
            notes: wireNotes([0, 0, 1, 3]).map((n, i) =>
              i === 1 ? { ...n, mora: 1 } : n,
            ),
          },
        ]),
      'Error: Invalid neume contour, note form or rhythmic pattern.',
    ],
    [
      'duplicate note IDs',
      () =>
        v11File([{ id: 'w', notes: wireNotes([0, 0, 1, 3], 'same') }]).replace(
          /same\d/g,
          'same',
        ),
      'Error: Duplicate IDs or invalid division/clef slot anchors.',
    ],
    [
      'missing document accidentals',
      () => {
        const file = JSON.parse(v11File([valid()]));
        delete file.document.accidentals;
        return JSON.stringify(file);
      },
      'Error: Expected fields: title, lyricLanguage, clef, neumes, syllables, divisions, clefChanges, accidentals.',
    ],
    [
      'accidental owned by a missing note',
      () => v11File([valid()], { accidentals: [sign('a', 'flat', 'missing')] }),
      'Error: Invalid accidental identity, B ownership or placement span.',
    ],
    [
      'version as text',
      () => v11File([valid()]).replace('"version":11', '"version":"11"'),
      'Error: Unsupported schema version. This editor reads versions 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 and 11.',
    ],
  ];
  it.each(rows)('%s', (_name, file, expected) => {
    expect(outcome(() => on.decodeDocument(file()))).toBe(expected);
  });

  it('the writer refuses an in-memory group with a stored kind or an own undefined appearance', () => {
    const base = documentOf([group('u', [0, 0, 1])]);
    const withKind = {
      ...base,
      neumes: [{ ...base.neumes[0], kind: 'torculus' }],
    } as unknown as ChantDocument;
    expect(outcome(() => on.encodeDocument(withKind))).toBe(
      'Error: Expected fields: id, notes.',
    );
    const undefinedLiquescence = {
      ...base,
      neumes: [{ ...base.neumes[0], liquescence: undefined }],
    } as ChantDocument;
    expect(outcome(() => on.encodeDocument(undefinedLiquescence))).toBe(
      'Error: Unknown liquescent appearance.',
    );
  });
});

describe('long groups through the technical limit', () => {
  it('round-trips a valid marked group of every length from 1 to 255', () => {
    // One generated group per length, never skipped: a group the domain
    // refuses fails the test. The short ones are named figures and carry
    // only the marks their figure allows; from four notes on they are
    // unnamed.
    const named: Record<number, string> = {
      1: 'punctum',
      2: 'podatus',
      3: 'climacus',
    };
    const lengths: number[] = [];
    for (let length = 1; length <= 255; length++) {
      const positions = Array.from(
        { length },
        (_, i) => [2, 4, 3, 5, 1, 0][(i * 7 + length) % 6],
      );
      const middle = Math.floor(length / 2);
      const marks: Record<number, Partial<ChantNote>> = {
        [middle]: { episema: true, verticalEpisema: true },
      };
      marks[length - 1] = { ...marks[length - 1], mora: 1 };
      const document = documentOf([group('g', positions, marks)]);
      const [generated] = document.neumes;
      expect(on.validateGroup(generated).rejection, `length ${length}`).toBe(
        null,
      );
      expect(on.groupKind(generated), `length ${length}`).toBe(
        named[length] ?? null,
      );
      expect(
        generated.notes.filter((n) => n.mora || n.episema).length,
        `length ${length}`,
      ).toBeGreaterThan(0);
      const text = on.encodeDocument(document);
      expect(on.decodeDocument(text), `length ${length}`).toEqual(document);
      lengths.push(length);
    }
    expect(lengths).toEqual(Array.from({ length: 255 }, (_, i) => i + 1));
  });

  it('loads a document of long groups at the 1 MiB limit, and refuses one byte more', () => {
    const groups = (count: number) =>
      Array.from({ length: count }, (_, k) =>
        group(
          `g${k}-`,
          Array.from({ length: 255 }, (_, i) => [0, 2, 1, 3][(i + k) % 4]),
          { 254: { mora: 1 } },
        ),
      );
    // The largest whole number of groups that fits: estimated from the size
    // of one and two groups, then confirmed on both sides of the limit.
    const fits = (count: number) =>
      outcome(() => on.encodeDocument(documentOf(groups(count)))) === 'ok';
    const bytes = (count: number) =>
      new TextEncoder().encode(on.encodeDocument(documentOf(groups(count))))
        .length;
    const one = bytes(1);
    let count =
      Math.floor((on.maximumDocumentBytes - one) / (bytes(2) - one)) + 1;
    while (!fits(count)) count--;
    while (fits(count + 1)) count++;
    const atLimit = documentOf(groups(count));
    const text = on.encodeDocument(atLimit);
    const size = utf8(text);
    expect(size).toBeLessThanOrEqual(on.maximumDocumentBytes);
    expect(size).toBeGreaterThan(on.maximumDocumentBytes - 40_000);
    expect(on.decodeDocument(text)).toEqual(atLimit);
    // Padded to exactly 1,048,576 bytes the file loads, and is written back
    // byte for byte; at 1,048,577 it is refused by the existing check.
    const padded = (extra: number) => ({
      ...atLimit,
      title: `Structural test${'x'.repeat(on.maximumDocumentBytes - size + extra)}`,
    });
    const exact = on.encodeDocument(padded(0));
    expect(utf8(exact)).toBe(1_048_576);
    expect(on.decodeDocument(exact)).toEqual(padded(0));
    const over = exact.replace('"Structural test', '"Structural testx');
    expect(utf8(over)).toBe(1_048_577);
    expect(outcome(() => on.decodeDocument(over))).toBe(
      'Error: Document exceeds the 1 MiB limit.',
    );
    expect(outcome(() => on.encodeDocument(padded(1)))).toBe(
      'Error: Document exceeds the 1 MiB limit.',
    );
    // A writer never produces a file it refuses.
    expect(
      outcome(() => on.encodeDocument(documentOf(groups(count + 1)))),
    ).toBe('Error: Document exceeds the 1 MiB limit.');
  });
});

describe('no v10 projection limit (O5, retired at CN-5B-8)', () => {
  // Each Punctum costs more as v10 (its kind), so a canonical v11 file well
  // inside 1 MiB can be over it as v10. Until CN-5B-8 such a file was
  // refused while the v10 writer could not save it; v11 alone is written
  // now, so it is read and written as v11. The v10 text is the kind-bearing
  // wire form as the retired writer wrote it (`v10Text`). Sizes are
  // UTF-8 bytes of the canonical text.
  const limit = 1_048_576;
  const punctums = (count: number, title: string): ChantDocument => ({
    ...documentOf(
      Array.from({ length: count }, (_, k) => group(`g${k}-`, [k % 4])),
    ),
    title,
  });
  let count = 0;
  let base = 0;
  /** Punctums whose canonical v10 text is `limit + over` UTF-8 bytes. */
  const sized = (over: number, last = 'x') =>
    punctums(
      count,
      `Punctums${'x'.repeat(limit - base + over - utf8(last))}${last}`,
    );
  beforeAll(() => {
    // The largest number of Punctums whose v10 text fits, by bisection.
    const fits = (c: number) => utf8(v10Text(punctums(c, 'Punctums'))) <= limit;
    let low = 1;
    let high = 8_192;
    expect(fits(low) && !fits(high)).toBe(true);
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if (fits(middle)) low = middle;
      else high = middle;
    }
    count = low;
    base = utf8(v10Text(punctums(count, 'Punctums')));
  });

  it('reads and writes as v11 a named-only file whose v10 text would be 1,048,577 bytes', () => {
    const document = sized(1);
    expect(utf8(v10Text(document))).toBe(1_048_577);
    const v11 = on.encodeDocument(document);
    expect(utf8(v11)).toBeLessThan(limit - 100_000);
    const read = on.decodeDocument(v11);
    expect(read).toEqual(document);
    expect(on.encodeDocument(read)).toBe(v11);
  });

  it('loads such a cached file, with no recovery', () => {
    const v11 = on.encodeDocument(sized(1));
    let stored: string | null = v11;
    const tab = new on.BrowserDocument(() => ({
      getItem: (key: string) => (key === on.autosaveKey ? stored : null),
      setItem: (key: string, value: string) => {
        if (key === on.autosaveKey) stored = value;
      },
    }));
    expect(tab.load(on.blankDocument())).toEqual(sized(1));
    expect(tab.needsRecovery).toBe(false);
  });
});

describe('the 1 MiB limit counts UTF-8 bytes', () => {
  it('accepts 1,048,576 bytes and refuses 1,048,577, not string length', () => {
    // Restated at CN-5B-8 from the retired O5 check onto the limit that
    // stays: a two-byte letter ends the title, so the refused text is
    // 1,048,576 UTF-16 code units but 1,048,577 bytes.
    const document = (title: string) => ({
      ...documentOf([group('p', [0, 1])]),
      title,
    });
    const size = utf8(on.encodeDocument(document('α')));
    const accepted = on.encodeDocument(
      document(`${'x'.repeat(1_048_576 - size)}α`),
    );
    expect([accepted.length, utf8(accepted)]).toEqual([1_048_575, 1_048_576]);
    expect(outcome(() => on.decodeDocument(accepted))).toBe('ok');
    const refused = accepted.replace('"title": "', '"title": "x');
    expect([refused.length, utf8(refused)]).toEqual([1_048_576, 1_048_577]);
    expect(outcome(() => on.decodeDocument(refused))).toBe(
      'Error: Document exceeds the 1 MiB limit.',
    );
  });
});

describe('browser persistence surfaces', () => {
  const storageOf = (initial: string | null = null) => {
    let stored = initial;
    return {
      read: () => stored,
      storage: {
        getItem: (key: string) => (key === on.autosaveKey ? stored : null),
        setItem: (key: string, value: string) => {
          if (key === on.autosaveKey) stored = value;
        },
      },
    };
  };

  it('autosave writes v11, and hydration and recovery restore the unnamed groups', () => {
    const shared = storageOf();
    const tab = new on.BrowserDocument(() => shared.storage);
    tab.load(on.blankDocument());
    tab.save(specimen());
    expect(tab.status).toBe('Committed score saved in this browser.');
    expect(shared.read()).toBe(specimenV11);
    const reloaded = new on.BrowserDocument(() => shared.storage);
    expect(reloaded.load(on.blankDocument())).toEqual(specimen());
    expect(reloaded.status).toBe(
      'Recovered committed score from this browser.',
    );
    expect(reloaded.needsRecovery).toBe(false);
  });

  it('a cross-tab write blocks this tab and keeps the other tab bytes', () => {
    const shared = storageOf();
    const first = new on.BrowserDocument(() => shared.storage);
    const second = new on.BrowserDocument(() => shared.storage);
    first.load(on.blankDocument());
    second.load(on.blankDocument());
    first.save(specimen());
    second.check();
    expect(second.needsRecovery).toBe(true);
    expect(second.recoverySource).toBe(specimenV11);
    second.save(documentOf([group('c', [1])]));
    expect(shared.read()).toBe(specimenV11);
  });
});

describe('legacy readers', () => {
  // Every contour of one to six notes over three pitches, under every kind
  // whose stored tuple has that many notes, in every legacy version: no
  // legacy record whose kind is not the figure of its notes, or whose notes
  // form no figure, is accepted with open groups. Until CN-5B-8 each
  // outcome was compared with the disabled state's, the reader then in
  // production; it is now compared with that reader's recorded outcomes
  // (preactivationLegacySweep).
  const kindsByLength: Record<number, readonly string[]> = {
    1: ['punctum'],
    2: ['bistropha', 'podatus', 'clivis'],
    3: ['tristropha', 'torculus', 'porrectus', 'scandicus', 'climacus'],
    4: [
      'scandicus',
      'climacus',
      'torculus-resupinus',
      'porrectus-flexus',
      'scandicus-flexus',
      'climacus-resupinus',
      'pes-subpunctis',
    ],
    5: ['scandicus', 'climacus', 'pes-subpunctis'],
    6: ['scandicus', 'climacus'],
  };
  const contours: number[][] = [];
  for (let length = 1; length <= 6; length++)
    for (let code = 0; code < 3 ** length; code++)
      contours.push(
        Array.from({ length }, (_, i) => Math.floor(code / 3 ** i) % 3),
      );
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    'v%i records of every kind over every short contour',
    async (version) => {
      const lines: string[] = [];
      const diagnostics = new Set<string>();
      let accepted = 0;
      const differences: string[] = [];
      for (const positions of contours)
        for (const kind of kindsByLength[positions.length]) {
          const file = JSON.stringify({
            format: 'gregorian-chant-editor',
            version,
            document: {
              ...(version >= 5 ? { accidentals: [] } : {}),
              title: 'T',
              lyricLanguage: 'la',
              clef: { type: 'c', staffLine: 3 },
              neumes: [{ id: 'w', kind, notes: wireNotes(positions) }],
              syllables: [],
              divisions: [],
              clefChanges: [],
            },
          });
          const enabled = outcome(() => on.decodeDocument(file));
          const read = legacyRead(file);
          if (enabled === 'ok') accepted++;
          else diagnostics.add(enabled);
          lines.push(`${kind} ${positions.join(' ')} => ${read}`);
          // Accepted only when the stored kind is the figure its notes
          // form: never a six-note record or one whose notes form none.
          const figure = on.neumeFigure(group('w', positions));
          if (enabled === 'ok' && figure?.kind !== kind)
            differences.push(`accepted: ${kind} ${positions.join(' ')}`);
        }
      expect(differences).toEqual([]);
      expect(lines).toHaveLength(legacyCaseCount);
      // The exact outcome of every case against the preactivation reader:
      // which are accepted, each refusal's class and message, and each
      // accepted file's decoded document.
      expect({
        accepted,
        rejected: lines.length - accepted,
        diagnostics: [...diagnostics].sort(),
        digest: await sha256(lines.join('\n')),
      }).toEqual(preactivationLegacySweep[version]);
    },
  );

  it('reads every committed v1 to v10 file exactly as the preactivation reader did', async () => {
    const reads: Record<string, string> = {};
    for (const [name, source] of Object.entries(fixtureSources)) {
      const { version } = JSON.parse(source) as { version: unknown };
      if (typeof version === 'number' && version <= 10)
        reads[name] = `v${version} ${await sha256(legacyRead(source))}`;
    }
    expect(reads).toEqual(preactivationLegacyFiles);
  });
});

const legacyCaseCount = 2_919;

/**
 * The legacy readers' exact contract, recorded from the preactivation
 * implementation (master at 4856f73, open groups disabled: the reader then
 * in production) and never from the activated one. A read is `ok ` and the
 * decoded document's canonical JSON, or the error's class and message.
 * Per version of the sweep: the accepted and rejected counts, the distinct
 * refusals, and the SHA-256 of every case's outcome line in order. Per
 * committed v1 to v10 file: the SHA-256 of its read.
 */
const preactivationLegacySweep: Record<
  number,
  {
    accepted: number;
    rejected: number;
    diagnostics: readonly string[];
    digest: string;
  }
> = {
  1: {
    accepted: 21,
    rejected: 2898,
    diagnostics: [
      'Error: Invalid neume contour, note form or rhythmic pattern.',
      'Error: Three-note neume requires three notes.',
      'Error: Unsupported neume kind for this schema version.',
    ],
    digest: 'f190740cd76a2ea313f590684b6e0c0c2fce10d6019024359ff08bf548fb14fe',
  },
  2: {
    accepted: 21,
    rejected: 2898,
    diagnostics: [
      'Error: Invalid neume contour, note form or rhythmic pattern.',
      'Error: Three-note neume requires three notes.',
      'Error: Unsupported neume kind for this schema version.',
    ],
    digest: 'f190740cd76a2ea313f590684b6e0c0c2fce10d6019024359ff08bf548fb14fe',
  },
  3: {
    accepted: 21,
    rejected: 2898,
    diagnostics: [
      'Error: Invalid neume contour, note form or rhythmic pattern.',
      'Error: Three-note neume requires three notes.',
      'Error: Unsupported neume kind for this schema version.',
    ],
    digest: 'f190740cd76a2ea313f590684b6e0c0c2fce10d6019024359ff08bf548fb14fe',
  },
  4: {
    accepted: 21,
    rejected: 2898,
    diagnostics: [
      'Error: Invalid neume contour, note form or rhythmic pattern.',
      'Error: Three-note neume requires three notes.',
      'Error: Unsupported neume kind for this schema version.',
    ],
    digest: 'f190740cd76a2ea313f590684b6e0c0c2fce10d6019024359ff08bf548fb14fe',
  },
  5: {
    accepted: 21,
    rejected: 2898,
    diagnostics: [
      'Error: Invalid neume contour, note form or rhythmic pattern.',
      'Error: Three-note neume requires three notes.',
      'Error: Unsupported neume kind for this schema version.',
    ],
    digest: 'f190740cd76a2ea313f590684b6e0c0c2fce10d6019024359ff08bf548fb14fe',
  },
  6: {
    accepted: 27,
    rejected: 2892,
    diagnostics: [
      'Error: Invalid neume contour, note form or rhythmic pattern.',
      'Error: Three-note neume requires three notes.',
      'Error: Unsupported neume kind for this schema version.',
    ],
    digest: 'bcc729d5af7d0b88acab416b23af24014d3ed6ce855b8e0ab97e6717a24f7d73',
  },
  7: {
    accepted: 29,
    rejected: 2890,
    diagnostics: [
      'Error: Invalid neume contour, note form or rhythmic pattern.',
      'Error: Three-note neume requires three notes.',
      'Error: Unsupported neume kind for this schema version.',
    ],
    digest: '3671fcb99d8ee5ad0b774190c2adcab726702a0273bd7705af9742fe28d4f2e3',
  },
  8: {
    accepted: 29,
    rejected: 2890,
    diagnostics: [
      'Error: Invalid neume contour, note form or rhythmic pattern.',
      'Error: Scandicus and Climacus require three, four or five notes.',
      'Error: Unsupported neume kind for this schema version.',
    ],
    digest: '18d8b4252c1e3c5584b0f9aaa7c4dd309cfc01da8ed5cb6dd05c4eb3fef75431',
  },
  9: {
    accepted: 49,
    rejected: 2870,
    diagnostics: [
      'Error: Invalid neume contour, note form or rhythmic pattern.',
      'Error: Scandicus and Climacus require three, four or five notes.',
    ],
    digest: '1eb29134d87ec36ee7a8d36dbecfee5c8da40cb0e034c74015e66269ce08124b',
  },
  10: {
    accepted: 49,
    rejected: 2870,
    diagnostics: [
      'Error: Invalid neume contour, note form or rhythmic pattern.',
      'Error: Scandicus and Climacus require three, four or five notes.',
    ],
    digest: '1eb29134d87ec36ee7a8d36dbecfee5c8da40cb0e034c74015e66269ce08124b',
  },
};

const preactivationLegacyFiles: Record<string, string> = {
  '../../../docs/verification/b-accidentals/beata-editor.chant.json':
    'v5 9d68e7b6a7290b4b464872bb541c1938415d9ce8ee5b57b5ec76dfd1b2f9c09d',
  '../../../docs/verification/b-accidentals/beata-natural.chant.json':
    'v5 fde73caec6c824f0167080e9e43bfff86d895d85a9e71831b953f9a60fb47117',
  '../../../docs/verification/b-accidentals/benedicta-mater.chant.json':
    'v5 e366f00d77c6e23a8041bcf2bd99f8653a17bc410707e98cc7fe61e964d36dda',
  '../../../docs/verification/b-accidentals/ecce-porrectus.chant.json':
    'v5 d310e961a55c794ff8e2d9e04af3fb8704588cb6237b7078ee8eec2b0761fa77',
  '../../../docs/verification/b-accidentals/laetatus-torculus.chant.json':
    'v5 6f4ef16c31040c2e4f9417dcc3cefe875f3c2a4cb3700151c6e78834aa6a27da',
  '../../../docs/verification/liquescent-notation/fixtures/salve-regina-dominican-wip.chant.json':
    'v9 0913f2756374390d8ccf8d1a032d3a197af5e10c357ebed275e2f0701e7d708e',
  '../../../docs/verification/liquescent-notation/fixtures/salve-regina-liquescent-acceptance.chant.json':
    'v10 87695ed7f1a0ac25cef9306931e0aac404aa0e27e27b36c6a80e9fb247553277',
  '../../../docs/verification/neume-ledger-lines/et-jesum.chant.json':
    'v10 e5721608d39492cec4411c162db10ebcd23d905478c983f7f00623f8fabab240',
  '../../../docs/verification/neume-ledger-lines/extreme-ribbon-continuation.chant.json':
    'v10 70384481b43707666530f35496cfc00ace837471f528ad702e9f23204680d5ba',
  '../../../docs/verification/note-modifiers/baseline-events-v1.chant.json':
    'v1 38cc0fc0bf21549c458fe53b8878bac9331d790b98234c54dbccd0ce42e5d3b3',
  '../../../docs/verification/note-modifiers/baseline-v1.chant.json':
    'v1 48d4abbe76281a0ff91f4120e6ba68f1e85dbebd91af6601693a7d470b61c422',
  '../../../docs/verification/note-modifiers/conventional/editor-cases.chant.json':
    'v2 4ee620bbd774c008eee0c69f42e6f66d99172445436e68c0061069cf61551085',
  '../../../docs/verification/note-modifiers/porrectus-mora/editor-cases.chant.json':
    'v2 9aebf0c8eafacf572afd19060c564751f054d7d30dc66b003be2bacca208a7d0',
  '../../../docs/verification/note-shapes/editor-cases-v3.chant.json':
    'v3 ef542f6e0b74e38e55272a47d584c71e2735794f915bca0f38ca408efd6cd00b',
  '../../../docs/verification/vertical-episemata/cases-v4.chant.json':
    'v4 4d99576dfa6a295569d40f42b534cad8713deb2f933f19970f214a0a3c347bca',
  '../examples/Canticle-of-Simeon.chant.json':
    'v10 8bbf60b605aafda0d25b60689b87f2a5ee44239e3a6d3be64055975bcf68e8e0',
  '../examples/Dies-Irae.chant.json':
    'v10 b7d6ee45e0f015af71e362a6a470d3b981feead656f92f6a9185a7b78710907f',
  '../examples/In-manus-tuas.chant.json':
    'v10 50a27dd9a6cc1c2cd2e0d0d750db0e04c4311d7bf76bc18113a5ef1c68bbf4b8',
  '../examples/Kyrie-XI.chant.json':
    'v9 61128d7318bbf82ef5e754f10579698b5e37d2469292fc9286304f4f478f3b8c',
  '../examples/Requiem-Aeternam-Graduale.chant.json':
    'v10 729d99f283ea6d56cdf980edfc319c18d61ad3e9576c4d89a00c6047b970873c',
  '../examples/Salve-Regina-Dominican.chant.json':
    'v10 dc1aaf2bc13c73e60557ef54f384d09f6381f33e14116c41b8a7f33bdbc011c7',
  '../examples/Te-lucis-ante-terminum.chant.json':
    'v10 86b899c50eb746d1ac41c0c474163b7f89860aa15f7c8cdf8f1098d5244d9e16',
  '../examples/blessing-at-the-end-of-Compline.chant.json':
    'v4 0bc702f66caad6a1025921e19c7bd8c6820766ede0d6032bb940a19d8a743cd1',
  '../examples/de-profundis-antiphon.chant.json':
    'v4 d57ec75773739cc518519fa663a54013c68ca332437f52b5d9b9da2a1f218726',
  '../examples/pater-noster.chant.json':
    'v4 8bfa5639ad1b6af0b91e025267b3a4b1f36921f02611f820b2c04161c074b153',
  '../examples/salva-nos.chant.json':
    'v4 b049b34736cc66e2aa28b9ab8017bc15591f91fa45fb4a1764e41db99fc46e71',
};

/** A read as the preactivation outcomes record it. */
function legacyRead(text: string): string {
  try {
    return `ok ${canonicalJson(on.decodeDocument(text))}`;
  } catch (error) {
    return error instanceof Error
      ? `${error.constructor.name}: ${error.message}`
      : 'non-error';
  }
}

describe('the musical-passage clipboard', () => {
  /**
   * A snapshot exactly as the base build's `copyMusicalPassage` produced it
   * for a Podatus and a Torculus with a mark (CN-5B-5 head `67edc4e`). The
   * clipboard is transient and never serialized; this pins its structure.
   */
  const baseSnapshot = {
    events: [
      {
        type: 'neume',
        neume: {
          template: {
            id: '',
            notes: [
              { id: '', staffPosition: 0 },
              { id: '', staffPosition: 1, episema: true },
            ],
          },
          pitches: [
            { degree: 0, alteration: 0 },
            { degree: 1, alteration: 0 },
          ],
        },
      },
      { type: 'division', kind: 'minima' },
      {
        type: 'neume',
        neume: {
          template: {
            id: '',
            notes: [
              { id: '', staffPosition: 0 },
              { id: '', staffPosition: 2 },
              { id: '', staffPosition: 1, mora: 1 },
            ],
          },
          pitches: [
            { degree: 0, alteration: 0 },
            { degree: 2, alteration: 0 },
            { degree: 1, alteration: 0 },
          ],
        },
      },
    ],
    accidentals: [],
    neumeCount: 2,
    noteCount: 5,
    divisionCount: 1,
    restoredPlacementCount: 0,
  } as const;

  it('a passage copied by the base build pastes', () => {
    const target = documentOf([group('c', [1])]);
    const clipboard = baseSnapshot as unknown as MusicalClipboard;
    const ids = Array.from(
      { length: on.pasteIdCount(clipboard) },
      (_, i) => `n${i}`,
    );
    const pasted = on.pasteMusicalPassage(
      target,
      on.selectNeume('c'),
      clipboard,
      ids,
    );
    expect(pasted.rejection).toBeNull();
    expect(pasted.document?.neumes.map((g) => g.notes.length)).toEqual([
      1, 2, 3,
    ]);
  });

  it('copy and paste of unnamed groups keeps marks, accidentals and effective pitches', () => {
    const source = specimen();
    const copied = on.copyMusicalPassage(source, {
      kind: 'neume-range',
      anchorNeumeId: 'p',
      endpointNeumeId: 'b',
    });
    expect(copied.rejection).toBeNull();
    const clipboard = copied.clipboard;
    if (!clipboard) throw new Error('copy failed');
    const ids = Array.from(
      { length: on.pasteIdCount(clipboard) },
      (_, i) => `n${i}`,
    );
    // Pasted into a score of its own, under the same clef.
    const target = documentOf([group('t', [1])]);
    const pasted = on.pasteMusicalPassage(
      target,
      on.selectNeume('t'),
      clipboard,
      ids,
    );
    expect(pasted.rejection).toBeNull();
    const document = pasted.document;
    if (!document) throw new Error('paste failed');
    const [p, u, b] = document.neumes.slice(1);
    // Fresh IDs (the clipboard identity contract), the same notes and marks.
    const strip = (g: NoteGroup) => g.notes.map(({ id: _id, ...rest }) => rest);
    expect(strip(u)).toEqual(strip(source.neumes[1]));
    expect(strip(b)).toEqual(strip(source.neumes[2]));
    expect(on.neumeFigure(u)).toBeNull();
    expect(on.neumeFigure(b)).toBeNull();
    expect(
      new Set(document.neumes.flatMap((g) => g.notes.map((n) => n.id))).size,
    ).toBe(document.neumes.reduce((sum, g) => sum + g.notes.length, 0));
    // The flat is copied with its owner and its above-note anchor.
    expect(p.liquescence).toBe('diminutive');
    expect(document.accidentals).toHaveLength(1);
    expect(document.accidentals[0]).toMatchObject({
      kind: 'flat',
      ownerNoteId: b.notes[2].id,
      placement: { kind: 'above-note', noteId: u.notes[6].id },
    });
    const pitches = on.resolveEffectivePitches(document);
    const before = on.resolveEffectivePitches(source);
    for (const [pasted, original] of [
      [p, source.neumes[0]],
      [u, source.neumes[1]],
      [b, source.neumes[2]],
    ] as const)
      for (const [index, n] of original.notes.entries())
        expect(pitches?.get(pasted.notes[index].id)).toMatchObject({
          degree: before?.get(n.id)?.degree,
          alteration: before?.get(n.id)?.alteration,
        });
    expect(pitches?.get(b.notes[2].id)?.alteration).toBe(-1);
    // The pasted document is written and read again as v11.
    expect(on.decodeDocument(on.encodeDocument(document))).toEqual(document);
  });

  it('keeps the distinct technical-limit rejection for an oversized paste', () => {
    const long = documentOf([
      group(
        'g',
        Array.from({ length: 255 }, (_, i) => i % 3),
      ),
    ]);
    const copied = on.copyMusicalPassage(long, on.selectNeume('g'));
    const clipboard = copied.clipboard;
    if (!clipboard) throw new Error('copy failed');
    const event = clipboard.events[0];
    if (event.type !== 'neume') throw new Error('expected a group');
    const [first, ...rest] = event.neume.template.notes;
    const oversized = {
      ...clipboard,
      noteCount: 256,
      events: [
        {
          type: 'neume' as const,
          neume: {
            template: {
              ...event.neume.template,
              notes: [
                first,
                ...rest,
                { id: '', staffPosition: staffPosition(0) },
              ] as NoteGroup['notes'],
            },
            pitches: [
              ...event.neume.pitches,
              { degree: 0, alteration: 0 as const },
            ],
          },
        },
      ],
    };
    const ids = Array.from(
      { length: on.pasteIdCount(oversized) },
      (_, i) => `n${i}`,
    );
    expect(
      on.pasteMusicalPassage(long, on.selectNeume('g'), oversized, ids),
    ).toEqual({ document: null, rejection: { kind: 'technical-limit' } });
  });
});
