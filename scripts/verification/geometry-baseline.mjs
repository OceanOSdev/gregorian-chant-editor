// Compare neume engraving geometry between two committed revisions.
// See scripts/verification/README.md for usage, scope and limits.
//
//   node scripts/verification/geometry-baseline.mjs <baseline-ref> [<candidate-ref>]
//        [--examples <n>] [--json <file>] [--skip-enumeration-check]
//
// Each revision is checked out into its own disposable detached worktree
// (sharing this checkout's node_modules), where geometry-baseline/dump.ts
// runs under that revision's Vitest. Nothing is written to the working tree.
// Cases are compared by hashes of their serialized geometry, not raw bytes.
// Exit 0: every case valid in both revisions has the same geometry hash and
// outcome, and no baseline case became invalid. Exit 1: differences.
// Exit 2: usage or setup error.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import {
  copyFile,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const usage =
  'Usage: node scripts/verification/geometry-baseline.mjs <baseline-ref> [<candidate-ref>] ' +
  '[--examples <n>] [--json <file>] [--skip-enumeration-check]';
const fail = (message) => {
  console.error(message);
  process.exit(2);
};

const { values: options, positionals } = (() => {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        examples: { type: 'string', default: '3' },
        json: { type: 'string' },
        'skip-enumeration-check': { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
    });
  } catch (error) {
    return fail(`${error.message}\n${usage}`);
  }
})();
if (options.help) {
  console.log(usage);
  process.exit(0);
}
if (positionals.length < 1 || positionals.length > 2)
  fail(`A baseline Git ref is required.\n${usage}`);
const examples = Number(options.examples);
if (!Number.isInteger(examples) || examples < 0)
  fail('--examples must be a non-negative integer');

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
const baseline = {
  label: 'baseline',
  ref: baselineRef,
  sha: resolve(baselineRef),
};
const candidate = {
  label: 'candidate',
  ref: candidateRef,
  sha: resolve(candidateRef),
};

// Only committed revisions are compared. Refuse to let an implicit HEAD hide
// uncommitted work; with an explicit candidate, say what is not compared.
const dirty = git('status', '--porcelain', '--untracked-files=normal');
if (dirty) {
  if (!candidateArg)
    fail(
      'The working tree has uncommitted changes, which this tool never compares.\n' +
        'Commit them (a temporary commit is fine) or name an explicit candidate ref.\n' +
        dirty,
    );
  console.log(
    `Note: uncommitted changes in the working tree are not compared (candidate is ${candidateRef}).`,
  );
}

const here = new URL('./geometry-baseline/', import.meta.url);
const dumpName = 'src/__geometry-baseline__.test.ts';
const enumerationName = 'src/__geometry-baseline-enumeration__.ts';
const tsconfigName = 'tsconfig.__geometry-baseline__.json';

function run(command, args, cwd, env = {}) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, ...env },
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', reject);
    child.on('close', (code) => resolvePromise({ code, output }));
  });
}

async function prepare(side, scratch) {
  side.tree = join(scratch, side.label);
  git('worktree', 'add', '--detach', '--quiet', side.tree, side.sha);
  await symlink(nodeModules, join(side.tree, 'node_modules'));
  await copyFile(new URL('dump.ts', here), join(side.tree, dumpName));
  await copyFile(
    new URL('enumeration.ts', here),
    join(side.tree, enumerationName),
  );
}

async function checkEnumeration(side) {
  await writeFile(
    join(side.tree, tsconfigName),
    JSON.stringify({
      extends: './tsconfig.app.json',
      compilerOptions: { incremental: false, noUnusedLocals: false },
      include: [enumerationName],
    }),
  );
  const { code, output } = await run(
    join(nodeModules, '.bin', 'tsc'),
    ['-p', tsconfigName, '--noEmit'],
    side.tree,
  );
  if (code !== 0)
    throw new Error(
      `The enumeration no longer matches the candidate's semantic types ` +
        `(a kind, liquescence, form or modifier was added or removed). Update ` +
        `scripts/verification/geometry-baseline/enumeration.ts, or pass ` +
        `--skip-enumeration-check when the candidate is older than it.\n${output}`,
    );
}

async function dump(side, scratch) {
  const out = join(scratch, `${side.label}.tsv`);
  const started = Date.now();
  const { code, output } = await run(
    join(nodeModules, '.bin', 'vitest'),
    ['run', dumpName, '--reporter=dot'],
    side.tree,
    { GEOMETRY_BASELINE_OUT: out },
  );
  if (code !== 0)
    throw new Error(`The ${side.label} dump failed (${side.sha}):\n${output}`);
  side.seconds = (Date.now() - started) / 1000;
  const cases = new Map();
  for (const line of (await readFile(out, 'utf8')).split('\n')) {
    if (!line) continue;
    const [key, outcome, hash, bounds, parts] = line.split('\t');
    cases.set(key, { outcome, hash, bounds, parts });
  }
  return cases;
}

const groupOf = (key) => {
  const [kind, liquescence] = key.split('|');
  return liquescence === '-' ? kind : `${kind} (${liquescence})`;
};

function changedParts(before, after) {
  const a = new Map(
    before.parts
      .split(',')
      .filter(Boolean)
      .map((p) => p.split(':')),
  );
  const b = new Map(
    after.parts
      .split(',')
      .filter(Boolean)
      .map((p) => p.split(':')),
  );
  return [...new Set([...a.keys(), ...b.keys()])].filter(
    (k) => a.get(k) !== b.get(k),
  );
}

function compare(before, after) {
  const groups = new Map();
  const group = (key) => {
    const name = groupOf(key);
    if (!groups.has(name))
      groups.set(name, {
        compared: 0,
        identical: 0,
        changed: 0,
        baselineOnly: 0,
        candidateOnly: 0,
        baselineThrows: 0,
        candidateThrows: 0,
        changedParts: {},
        examples: [],
      });
    return groups.get(name);
  };
  for (const [key, a] of before) {
    const g = group(key);
    if (a.outcome === 'throw') g.baselineThrows++;
    const b = after.get(key);
    if (!b) {
      g.baselineOnly++;
      if (g.examples.length < examples)
        g.examples.push({ key, change: 'no longer valid in the candidate' });
      continue;
    }
    g.compared++;
    if (a.outcome === b.outcome && a.hash === b.hash) {
      g.identical++;
      continue;
    }
    g.changed++;
    const parts =
      a.outcome === 'ok' && b.outcome === 'ok'
        ? changedParts(a, b)
        : ['outcome'];
    for (const part of parts)
      g.changedParts[part] = (g.changedParts[part] ?? 0) + 1;
    if (g.examples.length < examples)
      g.examples.push({
        key,
        change:
          a.outcome !== b.outcome
            ? `${a.outcome} → ${b.outcome}`
            : `changed ${parts.join(', ')}; bounds ${a.bounds} → ${b.bounds}`,
      });
  }
  for (const [key, b] of after) {
    const g = group(key);
    if (b.outcome === 'throw') g.candidateThrows++;
    if (!before.has(key)) g.candidateOnly++;
  }
  return groups;
}

function report(groups) {
  const rows = [...groups].sort(([a], [b]) => a.localeCompare(b));
  const header = [
    'kind',
    'compared',
    'identical',
    'changed',
    'baseline-only',
    'candidate-only',
    'throws b/c',
  ];
  const table = rows.map(([name, g]) => [
    name,
    g.compared,
    g.identical,
    g.changed,
    g.baselineOnly,
    g.candidateOnly,
    `${g.baselineThrows}/${g.candidateThrows}`,
  ]);
  const widths = header.map((h, i) =>
    Math.max(h.length, ...table.map((r) => String(r[i]).length)),
  );
  const line = (cells) =>
    cells
      .map((c, i) =>
        i ? String(c).padStart(widths[i]) : String(c).padEnd(widths[i]),
      )
      .join('  ');
  console.log(line(header));
  for (const row of table) console.log(line(row));
  const total = (field) => rows.reduce((sum, [, g]) => sum + g[field], 0);
  console.log(
    line([
      'total',
      total('compared'),
      total('identical'),
      total('changed'),
      total('baselineOnly'),
      total('candidateOnly'),
      `${total('baselineThrows')}/${total('candidateThrows')}`,
    ]),
  );
  const notComparable = rows.filter(
    ([, g]) => g.compared === 0 && g.baselineOnly === 0 && g.candidateOnly > 0,
  );
  if (notComparable.length)
    console.log(
      `\nNot comparable (no valid cases in the baseline): ${notComparable.map(([name]) => name).join(', ')}`,
    );
  const differing = rows.filter(([, g]) => g.changed || g.baselineOnly);
  if (differing.length) {
    console.log('\nDifferences:');
    for (const [name, g] of differing) {
      const parts = Object.entries(g.changedParts)
        .map(([p, n]) => `${p} ${n}`)
        .join(', ');
      console.log(
        `  ${name}: ${g.changed} changed${parts ? ` (${parts})` : ''}, ${g.baselineOnly} no longer valid`,
      );
      for (const example of g.examples)
        console.log(`    ${example.key}: ${example.change}`);
    }
  }
  return { rows, identical: differing.length === 0 };
}

const scratch = await mkdtemp(join(tmpdir(), 'chant-geometry-baseline-'));
const sides = [baseline, candidate];
let result;
try {
  for (const side of sides) await prepare(side, scratch);
  if (!options['skip-enumeration-check']) await checkEnumeration(candidate);
  const [before, after] = await Promise.all(
    sides.map((side) => dump(side, scratch)),
  );
  console.log(
    `Geometry baseline ${baseline.ref} (${baseline.sha.slice(0, 7)}, ${before.size} cases, ${baseline.seconds}s) ` +
      `vs candidate ${candidate.ref} (${candidate.sha.slice(0, 7)}, ${after.size} cases, ${candidate.seconds}s)\n`,
  );
  result = report(compare(before, after));
  console.log(`\nResult: ${result.identical ? 'IDENTICAL' : 'DIFFERENT'}`);
  if (options.json)
    await writeFile(
      options.json,
      JSON.stringify(
        {
          baseline: {
            ref: baseline.ref,
            sha: baseline.sha,
            cases: before.size,
          },
          candidate: {
            ref: candidate.ref,
            sha: candidate.sha,
            cases: after.size,
          },
          identical: result.identical,
          kinds: Object.fromEntries(result.rows),
        },
        null,
        2,
      ),
    );
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
} finally {
  for (const side of sides)
    if (side.tree) {
      try {
        git('worktree', 'remove', '--force', side.tree);
      } catch {
        console.error(
          `Could not remove the worktree at ${side.tree}; run \`git worktree prune\`.`,
        );
      }
    }
  await rm(scratch, { recursive: true, force: true });
}
if (result && process.exitCode !== 2)
  process.exitCode = result.identical ? 0 : 1;
