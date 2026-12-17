import { describe, expect, it } from 'vitest';
import { staffPosition, type ChantNote } from './chant-document';
import { validateGroup } from './neume';
import {
  fixtureNeume,
  uncheckedGroup,
  wireDocument,
} from './neume-test-support';
import { blankDocument, decodeDocument } from '../persistence/native-document';

// The CN-3c fixture constructors (CN-3 plan, section 8), with their CN-3d
// contract: each returns a stored group with no kind. Each is checked against
// literal expectations, not against the classification it uses.

const note = (id: string, position: number, extra = {}): ChantNote => ({
  id,
  staffPosition: staffPosition(position),
  ...extra,
});

describe('fixtureNeume (class G)', () => {
  it('returns the named figure over the same note objects', () => {
    const a = note('a', 2);
    const b = note('b', 3);
    const figure = fixtureNeume('podatus', 'g', [a, b], 'diminutive');
    // CN-3d: the stored group, with no kind.
    expect(figure).toEqual({
      id: 'g',
      notes: [a, b],
      liquescence: 'diminutive',
    });
    expect(Object.keys(figure)).toEqual(['id', 'notes', 'liquescence']);
    expect(figure.notes[0]).toBe(a);
    expect(figure.notes[1]).toBe(b);
  });

  it.each([
    ['notes of another figure', 'podatus', [note('a', 3), note('b', 1)]],
    [
      'an unsupported contour',
      'torculus',
      [note('a', 1), note('b', 2), note('c', 2)],
    ],
    [
      'a form the figure does not allow',
      'torculus',
      [note('a', 1), note('b', 3, { form: 'virga' }), note('c', 2)],
    ],
    ['no notes', 'punctum', []],
    ['six notes', 'scandicus', [0, 1, 2, 3, 4, 5].map((p) => note(`n${p}`, p))],
  ] as const)('throws for %s', (_name, kind, notes) => {
    expect(() => fixtureNeume(kind, 'g', notes)).toThrow(/^fixtureNeume: /);
  });

  it('throws for an appearance the figure cannot carry', () => {
    expect(() =>
      fixtureNeume(
        'clivis',
        'g',
        [note('a', 3), note('b', 1)],
        'augmentative-descending',
      ),
    ).toThrow(/^fixtureNeume: /);
  });
});

describe('uncheckedGroup (class X)', () => {
  it('passes a malformed neume through as given, for its subject to judge', () => {
    const notes = [note('a', 1), note('b', 3, { form: 'virga' }), note('c', 2)];
    const value = uncheckedGroup('g', notes);
    expect(value.notes).toBe(notes);
    expect(Object.keys(value)).toEqual(['id', 'notes']);
    expect(validateGroup(value).figure).toBeNull();
    const liquescent = uncheckedGroup(
      'l',
      [note('a', 1), note('b', 3), note('c', 2)],
      'diminutive',
    );
    expect(liquescent).toMatchObject({ liquescence: 'diminutive' });
    expect(validateGroup(liquescent).figure).toBeNull();
  });

  // Through CN-3c it stored the notes' classified contour and threw for a
  // list with none ("throws for notes with no classified contour (decided per
  // test until CN-3d)"). From CN-3d it stores no kind, so it expresses them.
  it('expresses an empty, six-note or sparse list as given', () => {
    const six = [0, 1, 2, 3, 4, 5].map((p) => note(`n${p}`, p));
    const sparse = new Array<ChantNote>(3);
    sparse[1] = note('b', 2);
    for (const notes of [[], six, sparse]) {
      const value = uncheckedGroup('g', notes);
      expect(value.notes).toBe(notes);
      expect(Object.keys(value)).toEqual(['id', 'notes']);
      expect(validateGroup(value).figure).toBeNull();
    }
  });
});

describe('wireDocument (class W)', () => {
  it('writes each neume with its kind over copied notes, and decodes back', () => {
    const a = note('a', 2);
    const document = {
      ...blankDocument(),
      neumes: [
        fixtureNeume('podatus', 'p', [a, note('b', 3)], 'diminutive'),
        fixtureNeume('punctum', 'q', [note('c', 1)]),
      ],
    };
    const wire = wireDocument(document);
    expect(wire.neumes).toEqual([
      {
        id: 'p',
        kind: 'podatus',
        notes: [
          { id: 'a', staffPosition: 2 },
          { id: 'b', staffPosition: 3 },
        ],
        liquescence: 'diminutive',
      },
      { id: 'q', kind: 'punctum', notes: [{ id: 'c', staffPosition: 1 }] },
    ]);
    wire.neumes[0].notes[0].staffPosition = 9;
    expect(a.staffPosition).toBe(2);
    // Every other field is the document's own value, shared by reference.
    for (const key of [
      'accidentals',
      'syllables',
      'divisions',
      'clefChanges',
      'clef',
    ] as const)
      expect(wire[key]).toBe(document[key]);
    const text = JSON.stringify({
      format: 'gregorian-chant-editor',
      version: 10,
      document: wireDocument(document),
    });
    expect(decodeDocument(text)).toEqual(document);
  });

  it('throws for a document holding an invalid neume', () => {
    const document = {
      ...blankDocument(),
      neumes: [
        uncheckedGroup('t', [
          note('a', 1),
          note('b', 3, { form: 'virga' }),
          note('c', 2),
        ]),
      ],
    };
    expect(() => wireDocument(document)).toThrow(/^wireDocument: /);
  });
});
