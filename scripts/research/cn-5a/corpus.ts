import type { CutSize, Part, PartType, Position } from './model';

/**
 * The CN-5A reference corpus (docs/research/cn-5a/corpus.md describes each
 * source, how it was read and what is uncertain).
 *
 * `reference` is a hand transcription of the printed engraving, read from the
 * page images named in `source`, not derived from any software. Its notation:
 *
 * - a token `type:letters` is one graphical constituent; letters are GABC
 *   staff letters (`d` is the bottom line), always lowercase;
 * - tokens separated by a space belong to one neumatic element (no visible
 *   neumatic cut between them);
 * - `/` is a visible neumatic cut, `//` a visibly larger one.
 *
 * `gabc` is the same passage in GABC, for the Gregorio comparison only.
 */
export interface CorpusExample {
  readonly id: string;
  readonly title: string;
  readonly source: string;
  /** What the example is evidence for. */
  readonly features: readonly string[];
  readonly reference: string;
  readonly gabc: string;
  /** How sure the reading is, and why. */
  readonly confidence: 'high' | 'medium' | 'low';
  readonly uncertainty: string;
  /** Signs the print shows that the reference notation does not carry. */
  readonly modifiers?: string;
  /** Another example with the same pitches and a different engraving. */
  readonly alternativeOf?: string;
  /** Why the example would benefit from independent musical review. */
  readonly review?: string;
}

const am2005 =
  'Antiphonale Monasticum (Solesmes, 2005) I, pp. 542–543, as reproduced in the Gregorio structure document';
const vatican1908 =
  'Graduale Sacrosanctae Romanae Ecclesiae (Typis Vaticanis, 1908), p. 203';
const vatican = (page: number) =>
  `Graduale Sacrosanctae Romanae Ecclesiae (Typis Vaticanis, 1908), p. ${page}`;
const dominican = (page: number) =>
  `Graduale juxta ritum Sacri Ordinis Praedicatorum (Suarez, 1950), p. ${page}, GregoBase page scan (480 px wide)`;

export const corpus: readonly CorpusExample[] = [
  {
    id: 'BD-1',
    title: 'Benedicamus Domino, the 32-note melisma on “Dó”',
    source: `${am2005}, figures struct-1 and struct-7`,
    features: [
      'long group',
      'ascending staircase with a diamond tail',
      'multiple direction changes',
      'neumatic cuts inside one syllable',
    ],
    reference:
      'pes:jk tail:jig / por:hfg / pu:g por:hgj / pes:jk tail:jig / por:hfg / cl:ge / cli:fedc / pes:cd pes:ef tail:ec',
    gabc: 'jkJIG/hfg/ghgj/jkJIG/hfg/ge/fvEDC/cdefEC',
    confidence: 'medium',
    uncertainty:
      'Read from the document’s illustration, a typeset reproduction, not from the printed Antiphonale. The clef (C on the top line) is taken from the full-score figure. Cut widths are not measured.',
  },
  {
    id: 'BD-1-alt',
    title: 'Benedicamus Domino, first eight notes, the rejected alternative',
    source: `${am2005}, figure struct-change1`,
    features: ['identical pitches, different legitimate engraving'],
    reference: 'pes:jk tail:ji pu:g por:hfg',
    gabc: 'jkJIghfg',
    confidence: 'medium',
    uncertainty:
      'The figure shows no clear cut between the second diamond and the square g; it is recorded as one element. The document presents it as a possible transcription that the edition did not choose.',
    alternativeOf: 'BD-1',
  },
  {
    id: 'SL-1',
    title: '“Extremely long neumatic element”',
    source:
      'Gregorio structure document, figure struct-long (no edition named)',
    features: [
      'one element with no cut',
      'authored quilisma',
      'porrectus followed by a diamond tail',
      'square note after diamonds',
    ],
    reference: 'cl:gf q:g por:hgh tail:gfe pu:f',
    gabc: 'gfgwhghGFEf',
    confidence: 'low',
    uncertainty:
      'Small image without a clef; pitches are relative to the staff only. The quilisma’s height is inferred from its place between the Clivis and the Porrectus.',
  },
  {
    id: 'PN-1',
    title: 'Alleluia Pascha nostrum, “-lú-”',
    source: `${vatican1908}, system 1`,
    features: [
      'three-note ascent drawn as Punctum + Podatus at intervals (1,2)',
      'liquescence at the end of a group',
    ],
    reference: 'pu:e pes:fh // pes:fi // lpes:gi',
    gabc: 'e!fh fi//gi~',
    confidence: 'high',
    uncertainty:
      'Cut sizes follow the GregoBase encoding; only the presence of each cut was checked against the print.',
    modifiers: 'The last Podatus is liquescent (small upper note).',
  },
  {
    id: 'PN-3',
    title: 'Alleluia Pascha nostrum, jubilus, first member',
    source: `${vatican1908}, system 1`,
    features: [
      'authored quilisma',
      'Podatus with a two-diamond tail',
      'multiple direction changes',
    ],
    reference: 'pu:g q:i por:jij // tor:iji / pes:hi tail:hf / cl:fe',
    gabc: 'g!iwjij//iji/hiHF/fe',
    confidence: 'high',
    uncertainty:
      'The quilisma is joined to the Porrectus stroke in the print; it is recorded as its own constituent.',
  },
  {
    id: 'PN-4',
    title: 'Alleluia Pascha nostrum, jubilus, second member',
    source: `${vatican1908}, system 1`,
    features: [
      'authored virga',
      'repeated pitch inside a descent (diamond f, then Clivis f–e)',
      'Climacus with a third between its diamonds',
    ],
    reference: 'vi:i // cl:ji / cl:ji / cli:jig // tor:hih / cli:ihf cl:fe',
    gabc: 'iv//ji/ji/jvIG//hih/ivHFfe',
    confidence: 'high',
    uncertainty: 'Cut sizes follow the GregoBase encoding.',
  },
  {
    id: 'PN-5',
    title: 'Alleluia Pascha nostrum, jubilus, third member',
    source: `${vatican1908}, systems 1–2`,
    features: ['repeated pitch between two Clives', 'authored virga'],
    reference: 'vi:i // pes:ef // tor:efd / tor:fhf / cl:gf cl:fe',
    gabc: 'iv//ef//efd/fhf/gffe',
    confidence: 'high',
    uncertainty: 'Cut sizes follow the GregoBase encoding.',
  },
  {
    id: 'PN-6',
    title: 'Alleluia Pascha nostrum, “nos-”',
    source: `${vatican1908}, system 2`,
    features: ['Torculus resupinus drawn as Punctum + Porrectus'],
    reference: 'pu:i por:jij',
    gabc: 'ijij',
    confidence: 'high',
    uncertainty: 'None noted.',
  },
  {
    id: 'PN-7',
    title: 'Alleluia Pascha nostrum, “-trum”',
    source: `${vatican1908}, system 2`,
    features: [
      'multiple direction changes',
      'repeated pitch between Torculus and Clivis',
    ],
    reference: 'tor:iji / cl:jg // pes:hi / cl:ji / cl:jg / tor:hih cl:hg',
    gabc: 'iji/jg//hi/ji/jg/hihhg',
    confidence: 'high',
    uncertainty: 'Cut sizes follow the GregoBase encoding.',
  },
  {
    id: 'PN-8',
    title: 'Alleluia Pascha nostrum, “-lá-”, first member',
    source: `${vatican1908}, system 2`,
    features: [
      'three-note ascent followed by a diamond tail',
      'repeated pitches inside a descending passage',
    ],
    reference: 'pes:il cli:mlk / cli:lkj / pu:k pu:k cl:ki',
    gabc: 'ilmvLK/lvKJ/kkki',
    confidence: 'high',
    uncertainty: 'None noted.',
  },
  {
    id: 'PN-9',
    title: 'Alleluia Pascha nostrum, “-lá-”, second member',
    source: `${vatican1908}, system 3; Liber Usualis (Desclée, 1961), p. 779`,
    features: [
      'two ascending notes drawn as two virgae',
      'repeated pitches inside a descent (diamond h, Punctum h, Clivis h–f)',
      'three-note ascent drawn as Punctum + Podatus at intervals (1,1)',
      'rhythmic signs inside a long group',
    ],
    reference:
      'vi:l // cli:mlk / cli:lkj / pu:k pu:k cl:ki // cli:jih pu:h cl:hf / pu:g pes:hi',
    gabc: 'lv//mvLK/lvKJ/kkki//jvIHhhf/g!hi',
    confidence: 'high',
    uncertainty:
      'Both prints show the first virga on the ledger line (l), level with the later virga of “lvKJ”. GregoBase chant 1612 encodes it as k. The reference follows the prints.',
    modifiers:
      'Liber Usualis only: a mora dot after the first virga; vertical episemata under the Punctum h and within the closing Punctum + Podatus. Exact attachment of the vertical episemata was not resolved from the scan.',
  },
  {
    id: 'PN-10',
    title: 'Alleluia Pascha nostrum, “-lá-”, third member',
    source: `${vatican1908}, system 3`,
    features: ['Podatus with a tail whose first diamond is a third below'],
    reference: 'pes:jk tail:ih / cli:ihf / cl:fe',
    gabc: 'jkIH/ivHF/fe',
    confidence: 'high',
    uncertainty: 'None noted.',
    modifiers:
      'Liber Usualis: vertical episemata under a diamond and a mora dot after the final Clivis.',
  },
  {
    id: 'PN-11',
    title: 'Alleluia Pascha nostrum, “-lá-”, fourth member',
    source: `${vatican1908}, system 3`,
    features: [
      'authored quilisma',
      'repeated pitch between two Porrectus strokes',
    ],
    reference: 'pu:g q:h por:igi por:igi',
    gabc: 'g!hwigiigi',
    confidence: 'high',
    uncertainty:
      'The quilisma is joined to the first Porrectus stroke in the print.',
  },
  {
    id: 'PN-12',
    title: 'Alleluia Pascha nostrum, “-tus”',
    source: `${vatican1908}, system 3`,
    features: ['long descending passage', 'Podatus with a three-diamond tail'],
    reference: 'pes:gi tail:gfe / cli:gfe / cl:fe',
    gabc: 'giGFE/gvFE/fe',
    confidence: 'high',
    uncertainty: 'None noted.',
    modifiers:
      'Liber Usualis (1961), p. 779: a vertical episema under the first diamond of the tail and a mora dot after its last diamond, both on interior notes of the syllable; a mora dot after the last note.',
  },
  {
    id: 'VA-1',
    title: 'Alleluia Te gloriosus, jubilus, six ascending notes',
    source: `${vatican(523)}, system 1 (GregoBase chant 3537)`,
    features: ['purely ascending element of six notes'],
    reference: 'pes:cd pes:ef pes:gh',
    gabc: 'cd!ef!gh',
    confidence: 'high',
    uncertainty:
      'The element follows a quarter bar and is followed by a virga on the same pitch, so both ends are certain. Five of the six purely ascending elements of six or more notes in the GregoBase export are this formula: one melodic formula, not several independent witnesses.',
  },
  {
    id: 'VA-2',
    title: 'Offertory Illumina, “ne-”, four ascending notes and one down',
    source: `${vatican(282)}, system 3 (GregoBase chant 1594)`,
    features: ['longer ascent followed by one descending note'],
    reference: 'pes:ef tor:ghg',
    gabc: 'ef!ghg',
    confidence: 'high',
    uncertainty: 'A whole syllable; none noted.',
  },
  {
    id: 'VA-3',
    title:
      'Gradual Tenuisti, “(gló)-ri-”, Clivis then stemmed head and diamonds',
    source: `${vatican(154)}, system 3 (GregoBase chant 1398)`,
    features: [
      'down, up, then a descent: drawn as Clivis + Climacus, not Porrectus + diamonds',
      'authored virga inside an element',
    ],
    reference: 'cl:fd cli:gfe',
    gabc: 'fdgvFE',
    confidence: 'high',
    uncertainty:
      'A whole syllable. The third note is above the first; whether that is why the print does not use a Porrectus is not established.',
    review:
      'When does a down–up–descent take a Porrectus with diamonds and when a Clivis and a Climacus? The transcriptions suggest the Vatican books use both.',
  },
  {
    id: 'VA-4',
    title: 'Gradual Tenuisti, “(glóri)-a”, three ascending notes and a tail',
    source: `${vatican(154)}, system 3 (GregoBase chant 1398)`,
    features: ['odd-length ascent with a descending tail'],
    reference: 'pes:eg cli:hfd',
    gabc: 'eg!hvFD',
    confidence: 'high',
    uncertainty: 'The element is followed by a quarter bar; none noted.',
  },
  {
    id: 'VA-5',
    title: 'Alleluia Dominus in Sina, “du-”, opening of the melisma',
    source: `${vatican(243)}, system 6 (GregoBase chant 1399)`,
    features: [
      'Porrectus followed by descending diamonds',
      'accidental between two elements of one syllable',
      'a square note directly after diamonds',
    ],
    reference: 'por:hfh tail:ge // pes:fh tail:fd // cli:gfe pu:f',
    gabc: 'hfhGE//fhFD//gvFEf',
    confidence: 'medium',
    uncertainty:
      'Shapes are certain. Cut sizes follow GregoBase and were not measured; the third cut holds the flat sign, so its width cannot be read as a cut size.',
    modifiers:
      'A flat is printed in the space before the last Climacus, whose first note it alters. The accidental takes its own width between the two elements.',
    review:
      'Whether an accidental inside a syllable always coincides with a neumatic cut, or can also stand inside an element.',
  },
  {
    id: 'VA-6',
    title: 'Gradual Sciant gentes, “stí-”, down, up, down, up',
    source: `${vatican(63)}, system 1 (GregoBase chant 1784)`,
    features: ['a down–up–down contour embedded in a longer element'],
    reference: 'cl:hg por:hfg',
    gabc: 'hg!hfg',
    confidence: 'medium',
    uncertainty:
      'The Clivis and the Porrectus touch; no space separates them. Read at the top edge of the page image.',
    review:
      'The one print example of a down–up–down contour inside a longer element, and it is not drawn with a Porrectus flexus. More examples are needed before any default is chosen.',
  },
  {
    id: 'OP-1',
    title: 'Tract De profundis, verse 1, Porrectus with diamonds (Dominican)',
    source: `${dominican(58)} (GregoBase chant 4725)`,
    features: [
      'Porrectus followed by descending diamonds',
      'second printed tradition',
    ],
    reference: 'pes:df / por:hgh tail:fe',
    gabc: 'df/hghFE',
    confidence: 'medium',
    uncertainty:
      'Read from a low-resolution scan, enlarged. The shapes are legible; the cut size is not.',
  },
  {
    id: 'OP-2',
    title: 'Officium Misereris omnium, “(pœnitén)-ti-” (Dominican)',
    source: `${dominican(70)} (GregoBase chant 4279)`,
    features: [
      'odd-length ascent with a descending tail',
      'second printed tradition',
    ],
    reference: 'pu:h pes:ij tail:ih',
    gabc: 'h!ijIH',
    confidence: 'low',
    uncertainty:
      'Read from a low-resolution scan, enlarged. A Punctum, a Podatus and two diamonds are visible; a stem on the top note cannot be excluded at this resolution.',
    review:
      'The Dominican print appears to draw three ascending notes and a tail without a virga, where the Vatican print (VA-4) uses a Podatus and a Climacus. A reading from the printed book would settle it.',
  },
];

export interface ParsedReference {
  readonly positions: readonly Position[];
  readonly parts: readonly Part[];
  /** Note index each visible neumatic cut precedes. */
  readonly cuts: ReadonlyMap<number, CutSize>;
  /** Authored single-note forms the reference shows. */
  readonly forms: ReadonlyMap<number, 'vi' | 'q'>;
}

const partTypes: readonly PartType[] = [
  'pu',
  'vi',
  'q',
  'pes',
  'lpes',
  'cl',
  'tor',
  'por',
  'pf',
  'sc',
  'cli',
  'tail',
];

export function parseReference(reference: string): ParsedReference {
  const positions: Position[] = [];
  const parts: Part[] = [];
  const cuts = new Map<number, CutSize>();
  const forms = new Map<number, 'vi' | 'q'>();
  for (const token of reference.trim().split(/\s+/)) {
    if (token === '/' || token === '//') {
      cuts.set(positions.length, token === '/' ? 'small' : 'large');
      continue;
    }
    const [type, letters] = token.split(':');
    const partType = partTypes.find((candidate) => candidate === type);
    if (!partType || !letters || !/^[a-m]+$/.test(letters))
      throw new Error(`Unreadable reference token “${token}”`);
    if (partType === 'vi' || partType === 'q')
      forms.set(positions.length, partType);
    parts.push({
      type: partType,
      start: positions.length,
      count: letters.length,
    });
    for (const letter of letters) positions.push(letter.charCodeAt(0) - 100);
  }
  return { positions, parts, cuts, forms };
}
