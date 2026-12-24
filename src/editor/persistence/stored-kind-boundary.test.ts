import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type ChantNote,
} from '../domain/chant-document';
import { documentOf } from '../commands/structural-neume-test-support';
import {
  fixtureNeume,
  kindOf,
  uncheckedGroup,
} from '../domain/neume-test-support';
import {
  decodeDocument,
  encodeDocument,
  validateDocument,
} from './native-document';

// CN-3b persistence boundary (CN-3 plan, 5.1-5.3 and section 8): a stored
// kind that is not the figure of its notes is rejected at decode and at
// encode, with its exact message, and never reclassified as the figure that
// the notes do form. From CN-3d an in-memory group stores no kind, so the
// encoder instead rejects any own `kind` key.

const contour = 'Invalid neume contour, note form or rhythmic pattern.';
const notesAt = (positions: number[]) =>
  positions.map((position, index) => ({
    id: `n${index}`,
    staffPosition: position,
  }));

function envelope(version: number, neume: Record<string, unknown>): string {
  const { accidentals: _accidentals, ...legacy } = documentOf([]);
  return JSON.stringify({
    format: 'gregorian-chant-editor',
    version,
    document: { ...(version >= 5 ? documentOf([]) : legacy), neumes: [neume] },
  });
}

describe('decode rejects a stored kind that disagrees with its notes', () => {
  it.each([
    {
      name: 'v1: a Clivis stored over ascending notes',
      version: 1,
      neume: { id: 'g', kind: 'clivis', notes: notesAt([2, 3]) },
      message: contour,
    },
    {
      name: 'v7: a Scandicus stored over four notes (three-note gate)',
      version: 7,
      neume: { id: 'g', kind: 'scandicus', notes: notesAt([0, 1, 2, 3]) },
      message: 'Three-note neume requires three notes.',
    },
    {
      name: 'v10: a Clivis with the augmentative-descending appearance',
      version: 10,
      neume: {
        id: 'g',
        kind: 'clivis',
        notes: notesAt([3, 1]),
        liquescence: 'augmentative-descending',
      },
      message: 'Unknown liquescent appearance for this neume.',
    },
    {
      name: 'v10: Torculus notes stored as a Porrectus',
      version: 10,
      neume: { id: 'g', kind: 'porrectus', notes: notesAt([1, 3, 2]) },
      message: contour,
    },
    {
      name: 'v10: Scandicus notes stored as a Climacus',
      version: 10,
      neume: { id: 'g', kind: 'climacus', notes: notesAt([1, 2, 3, 4]) },
      message: contour,
    },
    {
      name: 'v10: a unison (Bistropha notes) stored as a Podatus',
      version: 10,
      neume: { id: 'g', kind: 'podatus', notes: notesAt([3, 3]) },
      message: contour,
    },
  ])('$name', ({ version, neume, message }) => {
    expect(() => decodeDocument(envelope(version, neume))).toThrow(
      new Error(message),
    );
  });

  it('accepts the same notes under the kind they form, unchanged', () => {
    const text = envelope(10, {
      id: 'g',
      kind: 'torculus',
      notes: notesAt([1, 3, 2]),
    });
    const decoded = decodeDocument(text);
    expect(kindOf(decoded.neumes[0])).toBe('torculus');
    expect(validateDocument(JSON.parse(text).document, 10)).toEqual(decoded);
  });
});

describe('encode rejects any own kind on an in-memory group', () => {
  // CN-3d: a group stores no kind, so an in-memory kind that disagrees with
  // its notes is no longer a distinct condition. The CN-3b rows (Podatus
  // notes stored as a Clivis, Torculus notes stored as a Porrectus, three
  // notes stored as a Podatus) are replaced by the encoder's strict shape:
  // any own `kind` key, agreeing, disagreeing or `undefined`, is an unknown
  // field and fails before classification, with the reader's unknown-field
  // message (plan 5.2). Through CN-3c these rows failed with the contour
  // message, and the three-note row with 'Two-note neume requires two
  // notes.'. The decode rows above keep every wire mismatch. Since CN-5B-8
  // the encoder writes v11, so the message is the v11 reader's.
  const p = staffPosition;
  const fields = 'Expected fields: id, notes.';
  const pair = [
    { id: 'a', staffPosition: p(2) },
    { id: 'b', staffPosition: p(3) },
  ];
  const three = [...pair, { id: 'c', staffPosition: p(1) }];
  /**
   * A document whose only group carries an own `kind`: only a cast or a
   * mutation can produce it, since the type excludes a defined one.
   */
  const withOwnKind = (
    notes: readonly ChantNote[],
    kind: string | undefined,
  ): ChantDocument =>
    documentOf([Object.assign(uncheckedGroup('g', notes), { kind })]);
  it.each([
    {
      name: 'Podatus notes with an own agreeing kind',
      notes: pair,
      kind: 'podatus',
    },
    { name: 'Podatus notes stored as a Clivis', notes: pair, kind: 'clivis' },
    {
      name: 'Torculus notes stored as a Porrectus',
      notes: [
        { id: 'a', staffPosition: p(1) },
        { id: 'b', staffPosition: p(3) },
        { id: 'c', staffPosition: p(2) },
      ],
      kind: 'porrectus',
    },
    { name: 'three notes stored as a Podatus', notes: three, kind: 'podatus' },
    { name: 'an own kind: undefined', notes: pair, kind: undefined },
  ])('$name: no bytes, and no reclassification', ({ notes, kind }) => {
    const document = withOwnKind(notes, kind);
    expect(Object.hasOwn(document.neumes[0], 'kind')).toBe(true);
    expect(() => encodeDocument(document)).toThrow(new Error(fields));
  });

  it('encodes the figure the notes form, with no kind (v11)', () => {
    // Through CN-5B-7 the v10 writer derived the kind from the notes.
    const document = documentOf([
      fixtureNeume('podatus', 'g', [
        { id: 'a', staffPosition: p(2) },
        { id: 'b', staffPosition: p(3) },
      ]),
    ]);
    const written = JSON.parse(encodeDocument(document));
    expect(written.version).toBe(11);
    expect(written.document.neumes[0]).toEqual({
      id: 'g',
      notes: [
        { id: 'a', staffPosition: 2 },
        { id: 'b', staffPosition: 3 },
      ],
    });
    expect(kindOf(decodeDocument(encodeDocument(document)).neumes[0])).toBe(
      'podatus',
    );
  });
});

describe('encode checks every own key of an in-memory group (CN-3d review)', () => {
  // The in-memory boundary is strict over `Reflect.ownKeys`, so a key that
  // `Object.keys` misses (non-enumerable or symbol-keyed) is still an
  // unexpected neume field. The historical wire reader is unchanged. Since
  // CN-5B-8 the encoder writes v11, so the message is the v11 reader's.
  const p = staffPosition;
  const fields = 'Expected fields: id, notes.';
  const contour = 'Invalid neume contour, note form or rhythmic pattern.';
  const pair = (): ChantNote[] => [
    { id: 'a', staffPosition: p(2) },
    { id: 'b', staffPosition: p(3) },
  ];
  /** A valid Podatus group with one extra own property, as described. */
  const withHidden = (
    key: PropertyKey,
    value: unknown,
    enumerable: boolean,
  ): ChantDocument => {
    const group = uncheckedGroup('g', pair());
    Object.defineProperty(group, key, { value, enumerable });
    return documentOf([group]);
  };
  it.each([
    { name: 'a non-enumerable own kind', key: 'kind', value: 'podatus' },
    {
      name: 'a non-enumerable own kind: undefined',
      key: 'kind',
      value: undefined,
    },
    { name: 'a non-enumerable ordinary property', key: 'extra', value: 1 },
  ])('$name: no bytes', ({ key, value }) => {
    const document = withHidden(key, value, false);
    expect(Object.keys(document.neumes[0])).toEqual(['id', 'notes']);
    expect(() => encodeDocument(document)).toThrow(new Error(fields));
  });

  it('a symbol-keyed property: no bytes', () => {
    const document = withHidden(Symbol('extra'), 1, true);
    expect(() => encodeDocument(document)).toThrow(new Error(fields));
  });

  it('keeps the document-level precedence of the field rejection', () => {
    const hidden = withHidden('kind', 'podatus', false);
    // The clef is read before the neumes (test-only widening: the clef
    // type cannot hold line 5).
    const clefFirst = {
      ...hidden,
      clef: { type: 'c', staffLine: 5 },
    } as unknown as ChantDocument;
    expect(() => encodeDocument(clefFirst)).toThrow(
      new Error('Clefs require C/F and staff line 1–4.'),
    );
    // Duplicate IDs are checked after every neume.
    const duplicateAfter = documentOf([
      hidden.neumes[0],
      fixtureNeume('punctum', 'g', [{ id: 'c', staffPosition: p(1) }]),
    ]);
    expect(() => encodeDocument(duplicateAfter)).toThrow(new Error(fields));
  });

  it('passes on an allowed field that is present but not enumerable', () => {
    const plain = documentOf([uncheckedGroup('g', pair(), 'diminutive')]);
    const hidden = withHidden('liquescence', 'diminutive', false);
    const bytes = encodeDocument(hidden);
    expect(JSON.parse(bytes).document.neumes[0].liquescence).toBe('diminutive');
    expect(bytes).toBe(encodeDocument(plain));
  });

  describe('a group with no figure keeps the reader order: notes, then ID', () => {
    // Through CN-5B-7 a contour no figure has was the last check, with the
    // contour message. Since CN-5B-8 such a group is a valid unnamed group:
    // with no mark it encodes, and the notes and ID checks keep their order.
    const unsupported = (): ChantNote[] => [
      { id: 'a', staffPosition: p(1) },
      { id: 'b', staffPosition: p(2) },
      { id: 'c', staffPosition: p(2) },
    ];
    /** One kind-less group with the given ID (test-only widening for a non-string). */
    const withId = (id: unknown, notes: unknown[]): ChantDocument =>
      documentOf([
        { ...uncheckedGroup('g', unsupported()), id, notes },
      ] as unknown as ChantDocument['neumes']);
    it.each([
      ['unsupported contour and blank ID', ' ', 'IDs must be nonblank.'],
      ['unsupported contour and a non-text ID', 7, 'Expected text.'],
    ] as const)('%s: exact message', (_name, groupId, message) => {
      const input = withId(groupId, unsupported());
      expect(() => encodeDocument(input)).toThrow(new Error(message));
    });
    it('an unnamed contour alone encodes as a kind-less record', () => {
      const written = JSON.parse(encodeDocument(withId('g', unsupported())));
      expect(written.document.neumes[0]).toEqual({
        id: 'g',
        notes: [
          { id: 'a', staffPosition: 1 },
          { id: 'b', staffPosition: 2 },
          { id: 'c', staffPosition: 2 },
        ],
      });
    });
    it('malformed note and blank ID: the note first', () => {
      const input = withId(' ', [{ id: 'a' }, ...unsupported().slice(1)]);
      expect(() => encodeDocument(input)).toThrow(
        new Error('Expected fields: id, staffPosition.'),
      );
    });
    it('appearance on an unnamed contour: the value, then the authored notation', () => {
      // Through CN-3c the reader's appearance pre-check ran first, keyed by
      // the stored kind; through CN-5B-7 the v10 writer reported the
      // contour for all three. Since CN-5B-8 the v11 reader judges the
      // appearance value first, then the group: a liquescence an unnamed
      // group does not allow is authored notation, with the contour message.
      const cases = [
        ['diminutive', contour],
        ['bogus', 'Unknown liquescent appearance.'],
        [undefined, 'Unknown liquescent appearance.'],
      ] as const;
      for (const [liquescence, message] of cases) {
        const input = documentOf([
          uncheckedGroup('g', unsupported(), liquescence as never),
        ]);
        if (liquescence === undefined)
          Object.defineProperty(input.neumes[0], 'liquescence', {
            value: undefined,
            enumerable: true,
          });
        expect(() => encodeDocument(input), String(liquescence)).toThrow(
          new Error(message),
        );
      }
    });
  });
});
