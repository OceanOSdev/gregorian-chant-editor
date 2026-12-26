/**
 * Representative constrained groups (CN-6A design, sections 3.3 and 4). The
 * expected shapes are written by hand from the rules, not generated.
 * `(w)` marks a quilisma and `|` a shape break.
 */
export interface RepresentativeCase {
  readonly input: string;
  readonly shapes: string;
  /** Production's shapes for the same pitches with nothing authored. */
  readonly today?: string;
  readonly point: string;
}

export const representative: readonly RepresentativeCase[] = [
  { input: 'e(w)ff', shapes: 'qpes:ef pu:f', point: 'Q1, same pitch follows' },
  {
    input: 'e(w)fgh',
    shapes: 'qpes:ef pes:gh',
    point: 'Q1, two higher notes follow: no virga',
  },
  {
    input: 'e(w)fg',
    shapes: 'qpes:ef vi:g',
    point: 'Q1a, the last note of the group',
  },
  {
    input: 'd(w)ef|e',
    shapes: 'qpes:de pu:f pu:e',
    point: 'Not Q1a: a break ends the run, not the group',
  },
  {
    input: 'd(w)efe(w)f',
    shapes: 'qpes:de pu:f qpes:ef',
    point:
      'Not Q1a: a quilisma ends the run. Implicit boundary before a lower note',
  },
  {
    input: 'd(w)e|f',
    shapes: 'qpes:de pu:f',
    point: 'Not Q1a: the last note is in a run of its own',
  },
  { input: 'e(w)fe', shapes: 'q:e cl:fe', point: 'Q2, on a Torculus contour' },
  { input: 'e(w)fed', shapes: 'q:e cli:fed', point: 'Q3' },
  {
    input: 'e(w)fef',
    shapes: 'q:e por:fef',
    point: 'Q4, a rise ends the fall',
  },
  {
    input: 'e(w)fefg',
    shapes: 'q:e por:fef pu:g',
    point: 'Q4, then a further rise',
  },
  {
    input: 'e(w)fefe',
    shapes: 'q:e cl:fe cl:fe',
    point: 'Not a Porrectus: row 4e. G13 would not change it',
  },
  {
    input: 'e(w)fefed',
    shapes: 'q:e cl:fe cli:fed',
    point: 'Not a Porrectus: row 4c, G11a withheld (QP-15)',
  },
  {
    input: 'e(w)fefef',
    shapes: 'q:e cl:fe cl:fe pu:f',
    point: 'Row 4e; G13, withheld, would give Clivis and Porrectus',
  },
  {
    input: 'e(w)fe|f',
    shapes: 'q:e cl:fe pu:f',
    point: 'A break ends the reading: Clivis, not Porrectus',
  },
  {
    input: 'ef|ghg',
    shapes: 'pes:ef tor:ghg',
    today: 'pu:e pes:fg cl:hg',
    point: 'VA-2, the shapes of G12',
  },
  {
    input: 'hg|hfg',
    shapes: 'cl:hg por:hfg',
    today: 'cl:hg cl:hf pu:g',
    point: 'VA-6, the shapes of G13; the break only looks redundant',
  },
  {
    input: 'cd|fg',
    shapes: 'pes:cd pes:fg',
    today: 'pes:cd pes:fg',
    point: 'Redundant break: no visible change',
  },
  {
    input: 'gf|e',
    shapes: 'cl:gf pu:e',
    today: 'cli:gfe',
    point: 'Explicit boundary before a lower note',
  },
  {
    input: 'gf(w)g',
    shapes: 'pu:g qpes:fg',
    today: 'por:gfg',
    point: 'Implicit boundary before a lower note, on a Porrectus contour',
  },
  {
    input: 'g|f(w)g',
    shapes: 'pu:g qpes:fg',
    point: 'Redundant break on a quilisma that already descends',
  },
];
