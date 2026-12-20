import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Comparative evidence: the glyphs Gregorio determines for a GABC passage.
 * Gregorio reads authored shapes (diamonds, virgae, quilismata) from the
 * GABC; it does not choose them from pitches. It is an implementation to
 * compare with, not an authority.
 */
export interface GregorioGlyphs {
  readonly version: string;
  /** Note count of each glyph, in order. */
  readonly glyphs: readonly { name: string; count: number }[];
  /** Note indexes at which Gregorio starts a new element. */
  readonly elementStarts: readonly number[];
}

/** Notes per glyph, longest name first. */
const glyphNotes: readonly (readonly [RegExp, number])[] = [
  [/^TorculusResupinusFlexus/, 5],
  [/^TorculusResupinus/, 4],
  [/^PorrectusFlexus/, 4],
  [/^Torculus/, 3],
  [/^Porrectus/, 3],
  [/^Scandicus/, 3],
  [/^Salicus/, 3],
  [/^Pes/, 2],
  [/^Flexus/, 2],
  [/^(Punctum|Virga|Quilisma|Stropha|Oriscus|Descendens|Ascendens|Stans)/, 1],
];

export function gregorioVersion(): string | null {
  try {
    const match = /Gregorio (\S+)/.exec(
      execFileSync('gregorio', ['--version'], { encoding: 'utf8' }),
    );
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function gregorioGlyphs(gabc: string, version: string): GregorioGlyphs {
  const directory = mkdtempSync(join(tmpdir(), 'cn5a-gregorio-'));
  try {
    const input = join(directory, 'group.gabc');
    const output = join(directory, 'group.gtex');
    writeFileSync(input, `name: group;\n%%\n(c4) A(${gabc})\n`);
    // kpathsea refuses absolute output paths, so run inside the directory.
    execFileSync('gregorio', ['-o', 'group.gtex', 'group.gabc'], {
      cwd: directory,
      stdio: 'pipe',
    });
    const glyphs: { name: string; count: number }[] = [];
    const elementStarts: number[] = [];
    let notes = 0;
    const tokens = readFileSync(output, 'utf8').matchAll(
      /\\GreGlyph\{\\GreCP([A-Za-z]+)\}|\\GreEndOfElement/g,
    );
    for (const token of tokens) {
      const name = token[1];
      if (!name) {
        elementStarts.push(notes);
        continue;
      }
      const entry = glyphNotes.find(([pattern]) => pattern.test(name));
      if (!entry) throw new Error(`Unknown Gregorio glyph ${name}`);
      glyphs.push({ name, count: entry[1] });
      notes += entry[1];
    }
    return { version, glyphs, elementStarts };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
