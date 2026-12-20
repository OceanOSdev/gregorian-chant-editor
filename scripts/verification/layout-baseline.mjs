// Compare the layout of every bundled example and committed `.chant.json`
// fixture between two committed revisions. See scripts/verification/README.md.
//
//   node scripts/verification/layout-baseline.mjs <baseline-ref> [<candidate-ref>]
//
// Each revision is checked out into its own disposable detached worktree
// (sharing this checkout's node_modules), where layout-baseline/dump.ts runs
// under that revision's Vitest. Nothing is written to the working tree.
// Exit 0: every case has the same outcome and serialized-layout hash in both
// revisions. Exit 1: differences. Exit 2: usage or setup error.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const usage =
  'Usage: node scripts/verification/layout-baseline.mjs <baseline-ref> [<candidate-ref>]';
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
const dumpName = 'src/__layout-baseline__.test.ts';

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

async function dump(side, scratch) {
  side.tree = join(scratch, side.label);
  git('worktree', 'add', '--detach', '--quiet', side.tree, side.sha);
  await symlink(nodeModules, join(side.tree, 'node_modules'));
  await copyFile(
    new URL('./layout-baseline/dump.ts', import.meta.url),
    join(side.tree, dumpName),
  );
  const out = join(scratch, `${side.label}.tsv`);
  const { code, output } = await run(
    join(nodeModules, '.bin', 'vitest'),
    ['run', dumpName, '--reporter=dot'],
    side.tree,
    { LAYOUT_BASELINE_OUT: out },
  );
  if (code !== 0)
    throw new Error(`The ${side.label} dump failed (${side.sha}):\n${output}`);
  const cases = new Map();
  for (const line of (await readFile(out, 'utf8')).split('\n')) {
    if (!line) continue;
    const [key, outcome, hash] = line.split('\t');
    cases.set(key, { outcome, hash });
  }
  return cases;
}

const scratch = await mkdtemp(join(tmpdir(), 'chant-layout-baseline-'));
let identical;
try {
  const [before, after] = await Promise.all(
    sides.map((side) => dump(side, scratch)),
  );
  const keys = [...new Set([...before.keys(), ...after.keys()])].sort();
  const differences = keys.filter((key) => {
    const [a, b] = [before.get(key), after.get(key)];
    return !a || !b || a.outcome !== b.outcome || a.hash !== b.hash;
  });
  const throws = (cases) =>
    [...cases.values()].filter((c) => c.outcome === 'throw').length;
  console.log(
    `Layout baseline ${sides[0].ref} (${sides[0].sha.slice(0, 7)}, ${before.size} cases, ${throws(before)} throw) ` +
      `vs candidate ${sides[1].ref} (${sides[1].sha.slice(0, 7)}, ${after.size} cases, ${throws(after)} throw)`,
  );
  for (const key of keys) {
    const [a, b] = [before.get(key), after.get(key)];
    const same = a && b && a.outcome === b.outcome && a.hash === b.hash;
    console.log(
      `${same ? 'same   ' : 'DIFFERS'}  ${key}  ${a ? `${a.outcome} ${a.hash}` : '-'}  ${b ? `${b.outcome} ${b.hash}` : '-'}`,
    );
  }
  identical = differences.length === 0;
  console.log(
    `\n${keys.length} cases, ${differences.length} different.\nResult: ${identical ? 'IDENTICAL' : 'DIFFERENT'}`,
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
if (identical !== undefined && process.exitCode !== 2)
  process.exitCode = identical ? 0 : 1;
