import { describe, expect, it } from 'vitest';
import { staffPosition, type ChantNote } from './chant-document';
import { isValidNeume } from './neume';
import {
  fixtureNeume,
  uncheckedGroup,
  wireDocument,
} from './neume-test-support';
import { blankDocument, decodeDocument } from '../persistence/native-document';

// The CN-3c fixture constructors (CN-3 plan, section 8). Each is checked
// against literal expectations, not against the classification it uses.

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
    expect(figure).toEqual({
      id: 'g',
      kind: 'podatus',
      notes: [a, b],
      liquescence: 'diminutive',
    });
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
    expect(Object.keys(value)).toEqual(['id', 'kind', 'notes']);
    expect(isValidNeume(value)).toBe(false);
    const liquescent = uncheckedGroup(
      'l',
      [note('a', 1), note('b', 3), note('c', 2)],
      'diminutive',
    );
    expect(liquescent).toMatchObject({ liquescence: 'diminutive' });
    expect(isValidNeume(liquescent)).toBe(false);
  });

  it('throws for notes with no classified contour (decided per test until CN-3d)', () => {
    expect(() => uncheckedGroup('g', [])).toThrow(/^uncheckedGroup: /);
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
