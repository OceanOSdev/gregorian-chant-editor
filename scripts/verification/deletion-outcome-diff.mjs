// Compare every deletion outcome line of the CN-3a.1 digest
// (src/editor/domain/deletion-normalization.test.ts) between two committed
// revisions, and classify every difference against ADR 0031 decision 5
// (CN-5B-4 gate G-B). See scripts/verification/README.md.
//
//   node scripts/verification/deletion-outcome-diff.mjs <baseline-ref> [<candidate-ref>]
//
// Each revision is checked out into its own disposable detached worktree
// (sharing this checkout's node_modules), where the digest test runs under
// that revision's Vitest with OUTCOME_LINES=all. Nothing is written to the
// working tree. Exit 0: every line is identical, or every difference is an
// authorized one (an equal-outer Torculus or Porrectus middle deletion that
// now leaves the Bistropha of its unchanged survivors). Exit 1: any other
// difference, or a remaining refusal the decision does not explain.
// Exit 2: usage or setup error.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const usage =
  'Usage: node scripts/verification/deletion-outcome-diff.mjs <baseline-ref> [<candidate-ref>]';
const fail = (message) => {
  console.error(message);
  process.exit(2);
};
const positionals = process.argv.slice(2);
if (positionals.length < 1 || positionals.length > 2) fail(usage);

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const root = git('rev-parse', '--show-toplevel');
const nodeModules = join(root, 'node_modules');
if (!existsSync(join(nodeModules, '.bin', 'vitest')))
  fail('node_modules is missing: run `npm ci` first.');
const resolve = (ref) => {
  try {
    return git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`);
  } catch {
    return fail(`Not a commit: ${ref}`);
  }
};
const [baselineRef, candidateArg] = positionals;
const candidateRef = candidateArg ?? 'HEAD';
if (!candidateArg && git('status', '--porcelain', '--untracked-files=normal'))
  fail(
    'The working tree has uncommitted changes, which this tool never compares.\n' +
      'Commit them or name an explicit candidate ref.',
  );
const sides = [
  { label: 'baseline', ref: baselineRef, sha: resolve(baselineRef) },
  { label: 'candidate', ref: candidateRef, sha: resolve(candidateRef) },
];
const testFile = 'src/editor/domain/deletion-normalization.test.ts';

function run(command, args, cwd, env) {
  return new Promise((done, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, ...env },
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', reject);
    child.on('close', (code) => done({ code, output }));
  });
}

/** The outcome lines of one revision, by case index. */
async function dump(side, scratch) {
  side.tree = join(scratch, side.label);
  git('worktree', 'add', '--detach', '--quiet', side.tree, side.sha);
  await symlink(nodeModules, join(side.tree, 'node_modules'));
  const { code, output } = await run(
    join(nodeModules, '.bin', 'vitest'),
    ['run', testFile, '-t', 'pins one digest', '--reporter=verbose'],
    side.tree,
    { OUTCOME_LINES: 'all' },
  );
  if (code !== 0)
    throw new Error(
      `The ${side.label} digest failed (${side.sha}):\n${output}`,
    );
  const lines = new Map();
  for (const line of output.split('\n')) {
    const match = /^(\d+)\|(.*)$/.exec(line);
    if (match) lines.set(Number(match[1]), match[2]);
  }
  if (!lines.size)
    throw new Error(`The ${side.label} digest printed no outcome lines.`);
  return lines;
}

/** `{id="g",kind="torculus"}(id="n0",…)(…)` as a group and its note texts. */
function parseGroup(text) {
  const header = /^\{([^}]*)\}/.exec(text);
  if (!header) return null;
  const fields = (body) =>
    Object.fromEntries(
      body.split(',').map((pair) => {
        const at = pair.indexOf('=');
        return [pair.slice(0, at), pair.slice(at + 1)];
      }),
    );
  const notes = [...text.slice(header[0].length).matchAll(/\(([^)]*)\)/g)].map(
    (m) => ({ text: m[1], fields: fields(m[1]) }),
  );
  return { fields: fields(header[1]), notes };
}

/** `source|noteId|outcome` as its parts. */
function parseLine(line) {
  const [source, noteId, ...rest] = line.split('|');
  return { source, noteId, outcome: rest.join('|') };
}

const marksOf = (note) =>
  ['mora', 'episema', 'verticalEpisema', 'form']
    .filter((key) => key in note.fields)
    .join('+') || 'none';

/** Whether the line is an equal-outer Torculus or Porrectus middle deletion. */
function equalOuterMiddle({ source, noteId }) {
  const group = parseGroup(source);
  if (!group) return null;
  const kind = group.fields.kind?.replaceAll('"', '');
  const [first, middle, last] = group.notes;
  return (kind === 'torculus' || kind === 'porrectus') &&
    group.notes.length === 3 &&
    noteId === middle.fields.id.replaceAll('"', '') &&
    first.fields.staffPosition === last.fields.staffPosition
    ? { kind, group, first, middle, last }
    : null;
}

const scratch = await mkdtemp(join(tmpdir(), 'chant-deletion-outcomes-'));
let authorized;
try {
  const [before, after] = await Promise.all(
    sides.map((side) => dump(side, scratch)),
  );
  console.log(
    `Deletion outcomes ${sides[0].ref} (${sides[0].sha}, ${before.size} lines) ` +
      `vs ${sides[1].ref} (${sides[1].sha}, ${after.size} lines)`,
  );
  const unexplained = [];
  const changed = [];
  const indices = [...new Set([...before.keys(), ...after.keys()])].sort(
    (a, b) => a - b,
  );
  for (const index of indices) {
    const [a, b] = [before.get(index), after.get(index)];
    if (a === b) continue;
    if (a === undefined || b === undefined) {
      unexplained.push(`${index}: present on one side only`);
      continue;
    }
    const [was, now] = [parseLine(a), parseLine(b)];
    const subject = equalOuterMiddle(was);
    const result = now.outcome.startsWith('normalized:')
      ? parseGroup(now.outcome.slice('normalized:'.length))
      : null;
    // Authorized: same case, refused before, now exactly the Bistropha of
    // the two survivors, field for field, under the same group ID.
    const ok =
      subject &&
      was.source === now.source &&
      was.noteId === now.noteId &&
      was.outcome === 'unchanged' &&
      result &&
      result.fields.kind === '"bistropha"' &&
      result.fields.id === subject.group.fields.id &&
      Object.keys(result.fields).sort().join() === 'id,kind' &&
      result.notes.length === 2 &&
      result.notes[0].text === subject.first.text &&
      result.notes[1].text === subject.last.text;
    if (!ok) {
      unexplained.push(`${index}: ${a} => ${b}`);
      continue;
    }
    changed.push({ index, ...subject });
  }
  // The equal-outer middle deletions that are still refused: each must
  // keep a mora on the final note, which a Bistropha cannot carry.
  let stillRefused = 0;
  for (const [index, line] of after) {
    const parsed = parseLine(line);
    const subject = equalOuterMiddle(parsed);
    if (!subject || parsed.outcome !== 'unchanged') continue;
    stillRefused++;
    if (!('mora' in subject.last.fields))
      unexplained.push(`${index}: still refused without a final mora: ${line}`);
  }

  const tally = (key) => {
    const counts = new Map();
    for (const c of changed) counts.set(key(c), (counts.get(key(c)) ?? 0) + 1);
    return [...counts].sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0));
  };
  console.log(
    `\n${indices.length} lines compared: ${indices.length - changed.length - unexplained.length} identical, ` +
      `${changed.length} authorized changes, ${unexplained.length} unexplained.`,
  );
  console.log('\nAuthorized changes by kind:');
  for (const [key, n] of tally((c) => c.kind)) console.log(`  ${key}  ${n}`);
  console.log('\nBy kind and pitches (outer, middle, outer):');
  for (const [key, n] of tally(
    (c) =>
      `${c.kind} ${c.first.fields.staffPosition},${c.middle.fields.staffPosition},${c.last.fields.staffPosition}`,
  ))
    console.log(`  ${key}  ${n}`);
  console.log('\nBy the marks of the first, deleted and final notes:');
  for (const [key, n] of tally(
    (c) => `${marksOf(c.first)} / ${marksOf(c.middle)} / ${marksOf(c.last)}`,
  ))
    console.log(`  ${key}  ${n}`);
  console.log(
    `\nEqual-outer middle deletions still refused: ${stillRefused}, each with a final mora.`,
  );
  if (unexplained.length) {
    console.log('\nUnexplained:');
    for (const line of unexplained.slice(0, 20)) console.log(`  ${line}`);
  }
  authorized = unexplained.length === 0;
  console.log(
    `\nResult: ${authorized ? 'AUTHORIZED' : 'UNEXPLAINED DIFFERENCES'}`,
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
} finally {
  for (const side of sides)
    if (side.tree)
      try {
        git('worktree', 'remove', '--force', side.tree);
      } catch {
        console.error(
          `Could not remove ${side.tree}; run \`git worktree prune\`.`,
        );
      }
  await rm(scratch, { recursive: true, force: true });
}
if (authorized !== undefined && process.exitCode !== 2)
  process.exitCode = authorized ? 0 : 1;
