/**
 * Quilisma passages read from page images for CN-6A. The shape notation is
 * that of the CN-5A corpus, plus `qpes`: a quilisma directly under the next
 * note. `docs/research/cn-6a/evidence.md` describes each reading.
 */
export interface QuilismaReading {
  readonly id: string;
  readonly source: string;
  readonly gabc: string;
  readonly reference: string;
  /** Note indexes of explicit diamonds the print needs, if any. */
  readonly diamonds?: readonly number[];
}

const vatican = (page: number) => `Graduale 1908, p. ${page}`;

export const readings: readonly QuilismaReading[] = [
  {
    id: 'QP-1',
    source: `${vatican(49)}, Introit In excelso throno, "(se)-dé-"`,
    gabc: 'ih!iwj',
    reference: 'cl:ih qpes:ij',
  },
  {
    id: 'QP-2',
    source: `${vatican(49)}, Introit In excelso throno, "(sedé)-re"`,
    gabc: 'gf!gwhg',
    reference: 'cl:gf q:g cl:hg',
  },
  {
    id: 'QP-3',
    source: `${vatican(49)}, Introit In excelso throno, "(impé)-ri-"`,
    gabc: 'hg!hwih',
    reference: 'cl:hg q:h cl:ih',
  },
  {
    id: 'QP-4',
    source: `${vatican(12)}, Gradual A summo coelo, melisma on "(e)-jus"`,
    gabc: 'f!gwh!iv',
    reference: 'pu:f qpes:gh vi:i',
  },
  {
    id: 'QP-5',
    source: `${vatican(12)}, Gradual A summo coelo, end of the same melisma`,
    gabc: 'ijijHFgwhf',
    reference: 'pu:i por:jij tail:hf q:g cl:hf',
    diamonds: [4, 5],
  },
  {
    id: 'QP-6',
    source: `${vatican(154)}, Gradual Tenuisti, "me."`,
    gabc: 'gd!ewf!gv',
    reference: 'cl:gd qpes:ef vi:g',
  },
  {
    id: 'QP-7',
    source: `${vatican(154)}, Gradual Tenuisti, "bo-(nus)"`,
    gabc: 'ig!hwihi',
    reference: 'cl:ig q:h por:ihi',
  },
  {
    id: 'QP-8',
    source: `${vatican(144)}, Responsory In monte Oliveti, "ad"`,
    gabc: 'i!jw!kvJIHiw!jvIH',
    reference: 'pu:i q:j cli:kjih q:i cli:jih',
  },
  {
    id: 'QP-9',
    source: `${vatican(21)}, Alleluia Veni Domine, "Ve-(ni)"`,
    gabc: 'cd!ewff',
    reference: 'pes:cd qpes:ef pu:f',
  },
  {
    id: 'QP-10',
    source: `${vatican(21)}, Alleluia Veni Domine, "et"`,
    gabc: 'fh!iwjj',
    reference: 'pes:fh qpes:ij pu:j',
  },
  {
    id: 'QP-11',
    source: `${vatican(241)}, Communion Petite, "(pul)-sá-", first element`,
    gabc: 'd!ewf!gvFE',
    reference: 'pu:d qpes:ef cli:gfe',
  },
  {
    id: 'QP-12',
    source: `${vatican(241)}, Communion Petite, "(pul)-sá-", second element`,
    gabc: 'fwgfg',
    reference: 'q:f por:gfg',
  },
  {
    id: 'QP-13',
    source:
      'Liber Usualis 1961, p. 758, Responsory Jerusalem surge, "(cilí)-ci-"',
    gabc: "e!fwhGF'g",
    reference: 'pu:e qpes:fh tail:gf pu:g',
    diamonds: [3, 4],
  },
  {
    id: 'QP-14',
    source: `${vatican(121)}, Communion Jerusalem quae aedificatur, "(tu)-o"`,
    gabc: 'f!gwhghg',
    reference: 'pu:f q:g pf:hghg',
  },
  {
    id: 'QP-15',
    source: `${vatican(12)}, Gradual A summo coelo, verse, "(enár)-rant"`,
    gabc: 'i!jwkjkvJIj',
    reference: 'pu:i q:j cl:kj cli:kji pu:j',
  },
];
