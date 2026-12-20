import { beforeAll, describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
  type NoteGroup,
} from '../domain/chant-document';
import { inSwitchState } from '../domain/open-groups-test-support';
import type { MusicalClipboard } from '../commands/musical-passage-clipboard';
import {
  canonicalJson,
  documentOf,
  sign,
} from '../commands/structural-neume-test-support';

// CN-5B-6: native v11 and the staged writer (CN-5B plan, CN-5B-6; CN-5A
// design, section 6.3; ADR 0016). Every case runs in the state it names,
// each state in its own module graph:
//
// - the v11 reader is in production: with the switch off it accepts only
//   named figures, which v10 represents exactly, and with it on any valid
//   group;
// - the writer writes v10 with the switch off and v11 with it on, whatever
//   the document holds;
// - v1 to v10 read identically in both states.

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
let off: Modules;
let on: Modules;
beforeAll(async () => {
  off = await inSwitchState(false, modules);
  on = await inSwitchState(true, modules);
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

describe('writer selection depends on the activation state alone', () => {
  it('writes v10 with the switch off and v11 with it on, for any document', () => {
    expect(off.currentSchemaVersion).toBe(10);
    expect(on.currentSchemaVersion).toBe(11);
    const namedOnly = [
      ...Object.values(exampleSources).map((s) => off.decodeDocument(s)),
      documentOf([group('p', [0, 1], {}, 'diminutive'), group('c', [1])]),
      off.blankDocument(),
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
    for (const document of namedOnly) {
      expect(JSON.parse(off.encodeDocument(document)).version).toBe(10);
      expect(JSON.parse(on.encodeDocument(document)).version).toBe(11);
    }
    for (const document of withUnnamed) {
      // The disabled writer never writes v11 instead: it refuses.
      expect(() => off.encodeDocument(document)).toThrow(
        'Invalid neume contour, note form or rhythmic pattern.',
      );
      expect(JSON.parse(on.encodeDocument(document)).version).toBe(11);
    }
  });

  it('with the switch off, writes stable v10 for every committed file', () => {
    // Equality with the base's bytes is pinned by the persistence pins
    // (bundled examples, one fixture per version, the wire inventory) and
    // shown over every committed file by the cross-revision comparison of
    // the CN-5B-6 record.
    for (const [name, source] of Object.entries(fixtureSources)) {
      if (JSON.parse(source).version === 2) continue; // draft v2: no write
      const document = off.decodeDocument(source);
      const text = off.encodeDocument(document);
      expect(JSON.parse(text).version, name).toBe(10);
      expect(off.encodeDocument(off.decodeDocument(text)), name).toBe(text);
    }
  });
});

describe('v11 read with the switch off', () => {
  it('loads a v11 file of named figures to the same document as its v10 form', () => {
    for (const [name, source] of Object.entries(fixtureSources)) {
      if (JSON.parse(source).version === 2) continue;
      const document = off.decodeDocument(source);
      const v10 = off.encodeDocument(document);
      const v11 = on.encodeDocument(on.decodeDocument(source));
      const read = off.decodeDocument(v11);
      expect(read, name).toEqual(off.decodeDocument(v10));
      // No semantic loss: saved again, it is the same v10 bytes.
      expect(off.encodeDocument(read), name).toBe(v10);
    }
  });

  it('refuses an unnamed, a six-note or an over-limit group, and accepts them with it on', () => {
    for (const positions of [
      [0, 0, 1],
      [0, 1, 2, 3, 4, 5],
      [2, 2, 3, 5, 4, 4, 6],
      Array.from({ length: 255 }, (_, i) => i % 3),
    ]) {
      const file = v11File([{ id: 'w', notes: wireNotes(positions) }]);
      expect(outcome(() => off.decodeDocument(file))).toBe(
        'Error: Invalid neume contour, note form or rhythmic pattern.',
      );
      expect(outcome(() => on.decodeDocument(file))).toBe('ok');
    }
    const over = v11File([
      {
        id: 'w',
        notes: wireNotes(Array.from({ length: 256 }, (_, i) => i % 3)),
      },
    ]);
    expect(outcome(() => off.decodeDocument(over))).toBe(
      'Error: Invalid neume contour, note form or rhythmic pattern.',
    );
    expect(outcome(() => on.decodeDocument(over))).toBe(
      'Error: A note group may hold at most 255 notes.',
    );
  });
});

describe('v11 strictness', () => {
  // Each row: a mutation of a valid one-group file, and the exact outcome in
  // the disabled and the enabled state.
  const valid = () => ({ id: 'w', notes: wireNotes([0, 0, 1, 3]) });
  const named = () => ({ id: 'w', notes: wireNotes([0, 1]) });
  const rows: [string, () => string, string, string][] = [
    [
      'stored kind on an unnamed group',
      () => v11File([{ ...valid(), kind: 'scandicus' }]),
      'Error: Expected fields: id, notes.',
      'Error: Expected fields: id, notes.',
    ],
    [
      'stored kind that is the figure of its notes',
      () => v11File([{ ...named(), kind: 'podatus' }]),
      'Error: Expected fields: id, notes.',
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
    ).map((field): [string, () => string, string, string] => [
      `stored ${field}`,
      () => v11File([{ ...valid(), [field]: [] }]),
      'Error: Expected fields: id, notes.',
      'Error: Expected fields: id, notes.',
    ]),
    [
      'missing notes',
      () => v11File([{ id: 'w' }]),
      'Error: Expected fields: id, notes.',
      'Error: Expected fields: id, notes.',
    ],
    [
      'empty note list',
      () => v11File([{ id: 'w', notes: [] }]),
      'Error: A note group requires at least one note.',
      'Error: A note group requires at least one note.',
    ],
    [
      'notes not a list',
      () => v11File([{ id: 'w', notes: {} }]),
      'Error: Expected an array.',
      'Error: Expected an array.',
    ],
    [
      'unknown note field',
      () =>
        v11File([
          { id: 'w', notes: [{ id: 'n', staffPosition: 0, glyph: 'x' }] },
        ]),
      'Error: Expected fields: id, staffPosition.',
      'Error: Expected fields: id, staffPosition.',
    ],
    [
      'unsafe position',
      () =>
        v11File([{ id: 'w', notes: [{ id: 'n', staffPosition: 2 ** 53 }] }]),
      'Error: Note positions must be safe integers.',
      'Error: Note positions must be safe integers.',
    ],
    [
      'blank group ID',
      () => v11File([{ id: ' ', notes: wireNotes([0]) }]),
      'Error: IDs must be nonblank.',
      'Error: IDs must be nonblank.',
    ],
    [
      'null liquescence',
      () => v11File([{ ...named(), liquescence: null }]),
      'Error: Unknown liquescent appearance.',
      'Error: Unknown liquescent appearance.',
    ],
    [
      'unknown liquescence',
      () => v11File([{ ...named(), liquescence: 'semivocalis' }]),
      'Error: Unknown liquescent appearance.',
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
      'Error: Invalid neume contour, note form or rhythmic pattern.',
    ],
    [
      'liquescence on an unnamed group',
      () => v11File([{ ...valid(), liquescence: 'diminutive' }]),
      'Error: Invalid neume contour, note form or rhythmic pattern.',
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
      'Error: Invalid neume contour, note form or rhythmic pattern.',
    ],
    [
      'duplicate note IDs',
      () =>
        v11File([{ id: 'w', notes: wireNotes([0, 0, 1, 3], 'same') }]).replace(
          /same\d/g,
          'same',
        ),
      'Error: Invalid neume contour, note form or rhythmic pattern.',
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
      'Error: Expected fields: title, lyricLanguage, clef, neumes, syllables, divisions, clefChanges, accidentals.',
    ],
    [
      'accidental owned by a missing note',
      () => v11File([valid()], { accidentals: [sign('a', 'flat', 'missing')] }),
      'Error: Invalid neume contour, note form or rhythmic pattern.',
      'Error: Invalid accidental identity, B ownership or placement span.',
    ],
    [
      'version as text',
      () => v11File([valid()]).replace('"version":11', '"version":"11"'),
      'Error: Unsupported schema version. This editor reads versions 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 and 11.',
      'Error: Unsupported schema version. This editor reads versions 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 and 11.',
    ],
  ];
  it.each(rows)('%s', (_name, file, disabled, enabled) => {
    const text = file();
    expect(outcome(() => off.decodeDocument(text))).toBe(disabled);
    expect(outcome(() => on.decodeDocument(text))).toBe(enabled);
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

describe('v11 read with the switch off fits the v10 writer (O5)', () => {
  // Each Punctum costs more as v10 (its kind), so a canonical v11 file well
  // inside 1 MiB can be over it as v10. With the switch off such a file is
  // refused, as the v10 writer could not save it; with it on, it is read
  // and written as v11. Sizes are UTF-8 bytes of the canonical text.
  const limit = 1_048_576;
  const tooLarge =
    'Error: Document exceeds the 1 MiB limit when saved as version 10, the version this editor writes.';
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
    const fits = (c: number) =>
      outcome(() => off.encodeDocument(punctums(c, 'Punctums'))) === 'ok';
    let low = 1;
    let high = 8_192;
    expect(fits(low) && !fits(high)).toBe(true);
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if (fits(middle)) low = middle;
      else high = middle;
    }
    count = low;
    base = utf8(off.encodeDocument(punctums(count, 'Punctums')));
  });

  it('accepts a named-only v11 file whose v10 text is exactly 1,048,576 bytes, and saves that text', () => {
    const document = sized(0);
    const v10 = off.encodeDocument(document);
    const v11 = on.encodeDocument(document);
    expect(utf8(v10)).toBe(1_048_576);
    expect(utf8(v11)).toBeLessThan(limit - 100_000);
    const read = off.decodeDocument(v11);
    expect(read).toEqual(document);
    expect(off.encodeDocument(read)).toBe(v10);
  });

  it('refuses one whose v10 text would be 1,048,577 bytes, which the switch on reads and writes as v11', () => {
    const document = sized(1);
    const v11 = on.encodeDocument(document);
    expect(utf8(v11)).toBeLessThan(limit - 100_000);
    expect(outcome(() => off.encodeDocument(document))).toBe(
      'Error: Document exceeds the 1 MiB limit.',
    );
    expect(outcome(() => off.decodeDocument(v11))).toBe(tooLarge);
    const read = on.decodeDocument(v11);
    expect(read).toEqual(document);
    expect(on.encodeDocument(read)).toBe(v11);
  });

  it('counts UTF-8 bytes, not string length', () => {
    // A two-byte letter ends the title. The refused file's v10 text, which
    // the writer cannot produce, is the accepted one with one more letter:
    // 1,048,576 UTF-16 code units, but 1,048,577 bytes.
    const accepted = sized(0, 'α');
    const refused = sized(1, 'α');
    const acceptedV10 = off.encodeDocument(accepted);
    expect([acceptedV10.length, utf8(acceptedV10)]).toEqual([
      1_048_575, 1_048_576,
    ]);
    expect(off.decodeDocument(on.encodeDocument(accepted))).toEqual(accepted);
    const refusedV10 = acceptedV10.replace(accepted.title, refused.title);
    expect([refusedV10.length, utf8(refusedV10)]).toEqual([
      1_048_576, 1_048_577,
    ]);
    expect(outcome(() => off.decodeDocument(on.encodeDocument(refused)))).toBe(
      tooLarge,
    );
  });

  it('keeps such a cached file for recovery, byte for byte', () => {
    const v11 = on.encodeDocument(sized(1));
    let stored: string | null = v11;
    const tab = new off.BrowserDocument(() => ({
      getItem: (key: string) => (key === off.autosaveKey ? stored : null),
      setItem: (key: string, value: string) => {
        if (key === off.autosaveKey) stored = value;
      },
    }));
    const fallback = off.blankDocument();
    expect(tab.load(fallback)).toBe(fallback);
    expect(tab.needsRecovery).toBe(true);
    expect(tab.recoverySource).toBe(v11);
    tab.save(documentOf([group('c', [1])]));
    expect(stored).toBe(v11);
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

  it('enabled: autosave writes v11, and hydration and recovery restore the unnamed groups', () => {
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

  it('enabled: a cross-tab write blocks this tab and keeps the other tab bytes', () => {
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

  it('disabled: a cached v11 file of named figures loads and is saved back as v10', () => {
    const named = documentOf([
      group('p', [0, 1], {}, 'diminutive'),
      group('c', [1]),
    ]);
    const shared = storageOf(on.encodeDocument(named));
    const tab = new off.BrowserDocument(() => shared.storage);
    expect(tab.load(off.blankDocument())).toEqual(named);
    tab.save(named);
    expect(shared.read()).toBe(off.encodeDocument(named));
    expect(JSON.parse(shared.read() ?? '').version).toBe(10);
  });

  it('disabled: a cached v11 file with an unnamed group is kept for recovery, never overwritten', () => {
    const shared = storageOf(specimenV11);
    const tab = new off.BrowserDocument(() => shared.storage);
    const fallback = off.blankDocument();
    expect(tab.load(fallback)).toBe(fallback);
    expect(tab.needsRecovery).toBe(true);
    expect(tab.recoverySource).toBe(specimenV11);
    tab.save(documentOf([group('c', [1])]));
    expect(shared.read()).toBe(specimenV11);
  });
});

describe('legacy readers in both states', () => {
  it('every committed v1 to v10 file reads to the same document in both states', () => {
    for (const [name, source] of Object.entries(fixtureSources)) {
      const offRead = outcome(() => off.decodeDocument(source));
      expect(
        outcome(() => on.decodeDocument(source)),
        name,
      ).toBe(offRead);
      if (offRead === 'ok')
        expect(canonicalJson(on.decodeDocument(source)), name).toBe(
          canonicalJson(off.decodeDocument(source)),
        );
    }
  });

  // Every contour of one to six notes over three pitches, under every kind
  // whose stored tuple has that many notes, in every legacy version: the
  // outcome is the same in both states, so no legacy record whose kind is
  // not the figure of its notes, or whose notes form no figure, is
  // accepted by enabling open groups.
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
    (version) => {
      const tally = { accepted: 0, rejected: 0 };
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
          const disabled = outcome(() => off.decodeDocument(file));
          const enabled = outcome(() => on.decodeDocument(file));
          if (disabled !== enabled)
            differences.push(`${kind} ${positions.join(' ')}`);
          if (disabled === 'ok') tally.accepted++;
          else tally.rejected++;
          // Accepted only when the stored kind is the figure its notes
          // form: never a six-note record or one whose notes form none.
          const figure = on.neumeFigure(group('w', positions));
          if (enabled === 'ok' && figure?.kind !== kind)
            differences.push(`accepted: ${kind} ${positions.join(' ')}`);
        }
      expect(differences).toEqual([]);
      expect(tally.accepted + tally.rejected).toBe(legacyCaseCount);
    },
  );
});

const legacyCaseCount = 2_919;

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

  it('a passage copied by the base build pastes in both states', () => {
    const target = documentOf([group('c', [1])]);
    for (const m of [off, on]) {
      const clipboard = baseSnapshot as unknown as MusicalClipboard;
      const ids = Array.from(
        { length: m.pasteIdCount(clipboard) },
        (_, i) => `n${i}`,
      );
      const pasted = m.pasteMusicalPassage(
        target,
        m.selectNeume('c'),
        clipboard,
        ids,
      );
      expect(pasted.rejection).toBeNull();
      expect(pasted.document?.neumes.map((g) => g.notes.length)).toEqual([
        1, 2, 3,
      ]);
    }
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
