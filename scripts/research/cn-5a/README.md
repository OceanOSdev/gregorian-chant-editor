# CN-5A research tools

Experimental code for the
[CN-5A research report](../../../docs/research/cn-5a/README.md). It is not
part of the application, `npm test`, `npm run test:e2e`, the build or CI,
and nothing under `src/` imports it. It imports production modules
read-only: `classifyContour`, `resolveEngraving` and the element builders
under `src/editor/layout/neumes/`.

## Run

After `npm ci`, from the repository root:

```sh
npx vitest run --config scripts/research/cn-5a/vitest.config.ts
```

This resolves every corpus example with every strategy, compares the
results with the printed reference, checks every strategy over all pitch
sequences of one to seven notes, and rewrites
`docs/research/cn-5a/results/` (`evaluation.md`, `enumeration.md`,
`gregorio-glyphs.json`, `svg/`). The output is formatted with Prettier as it
is written. A rerun on an unchanged tree leaves the results unchanged.

The files end in `.research.ts` so that the root Vitest configuration never
collects them.

Type-check the tools (the application build does not include them):

```sh
npx tsc -p scripts/research/cn-5a/tsconfig.json
```

## Optional external tools

- **Gregorio.** If a `gregorio` executable is on the path, the run asks it
  for the glyphs of each example’s GABC and rewrites
  `gregorio-glyphs.json`. Without it, the committed file is read. The
  committed listing was made with Gregorio 6.0.0.
- **Print comparisons.** `fetch-sources.sh <directory>` downloads the two
  page scans from the Internet Archive and checks their SHA-256 digests.
  `make-comparisons.sh <directory>` then rebuilds
  `docs/research/cn-5a/comparisons/` with ImageMagick. Rasterisation
  depends on the local ImageMagick build, so the PNGs are not expected to
  be byte-identical between machines.

## Files

| File                             | Content                                                                 |
| -------------------------------- | ----------------------------------------------------------------------- |
| `corpus.ts`                      | The reference corpus and the parser for its notation                    |
| `model.ts`                       | Experimental group, part and strategy types                             |
| `figures.ts`                     | The production vocabulary, read through production code                 |
| `strategies/longest-prefix.ts`   | Strategy 1                                                              |
| `strategies/partition-search.ts` | Strategy 2 and its documented cost presets                              |
| `strategies/grammar.ts`          | Strategy 3 and its rule list                                            |
| `render.ts`                      | Experimental junctions over the production builders, and the SVG writer |
| `gregorio.ts`                    | The Gregorio glyph listing                                              |
| `run.research.ts`                | The runner                                                              |

## Limits

- The drawings are neume bodies only: no pointer targets, signs, ledger
  lines, accidentals or lyrics.
- The experimental junctions restate production junction arithmetic; they
  do not call the production junctions and prove nothing about them.
- A standalone quilisma is drawn as a Punctum.
