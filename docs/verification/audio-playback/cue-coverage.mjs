#!/usr/bin/env node
// Cue-coverage acceptance check for the audio repeat matrix (issue #156).
//
// Reads the Playwright JSON report of the repeat matrix and checks the
// `cue-coverage` annotation that each AF1-AF3 execution of
// tests/e2e/audio-follow-along.spec.ts attaches. It only reads the report:
// it launches no browser and runs no test.
//
// The contract below names the six expected test-and-browser pairs, each
// pair's playback session and its required transitions, in order. AF1 ends
// naturally and requires every scheduled transition. AF2 and AF3 are
// stopped on purpose once a named state is observed (enter m-n, enter b-n);
// they require the transitions through that state. A transition observed
// after it (the stop can land just after the next note begins) is not
// required, and is ignored.
//
// Input is incomplete or invalid (exit 3) unless:
// - every expected pair is present, and no other test carries a record;
// - each pair has exactly --expected-executions executions (no retries);
// - each execution carries at most one record, with the pair's session and
//   exactly the pair's required transitions, no key repeated in any list,
//   and no transition both observed and excused;
// - an execution without a record did not pass (a test that failed before
//   its timing check has no record; it counts as observing nothing).
//
// With complete, valid input, every required transition must be observed
// (excused never counts) in at least 9 of every 10 executions of its pair;
// otherwise exit 1. Each transition counts at most once per execution.
//
// Usage (see the verification README for the matrix command):
//   node docs/verification/audio-playback/cue-coverage.mjs report.json \
//     --expected-executions 10
// Exit codes: 0 accepted, 1 coverage below the requirement, 2 usage error,
// 3 incomplete or invalid input.

import { readFileSync } from 'node:fs';

const file = 'audio-follow-along.spec.ts';
const browsers = ['chromium', 'firefox'];
const tests = [
  {
    title:
      'a selected mid-Podatus note starts the exact tail; selection is not announced; the cue keeps to the audio clock through the finalis pause and clears at the end',
    session: 'from p1',
    required: [
      'enter p1',
      'clear after p1',
      'enter m-n',
      'enter b-n',
      'clear after b-n',
      'enter c-n',
      'clear after c-n',
    ],
  },
  {
    title:
      'Play from beginning ignores and keeps the selection; selecting during playback does not restart it; Stop clears the cue',
    session: 'from beginning',
    required: [
      'enter a-n',
      'enter p0',
      'enter p1',
      'clear after p1',
      'enter m-n',
    ],
  },
  {
    title:
      'at 0.5× every gap doubles, the speed is locked while playing, the cue keeps to the slowed audio clock and an edit stops it and clears the cue',
    session: '0.5× from beginning',
    required: [
      'enter a-n',
      'enter p0',
      'enter p1',
      'clear after p1',
      'enter m-n',
      'enter b-n',
    ],
  },
];
const pairId = (title, browser) => `${file} › ${title} [${browser}]`;
const contract = new Map(
  tests.flatMap((test) =>
    browsers.map((browser) => [pairId(test.title, browser), test]),
  ),
);

const args = process.argv.slice(2);
const path = args[0];
const flag = args.indexOf('--expected-executions');
const expectedExecutions = flag > 0 ? Number(args[flag + 1]) : Number.NaN;
if (
  !path ||
  path.startsWith('--') ||
  args.length !== 3 ||
  !Number.isInteger(expectedExecutions) ||
  expectedExecutions < 1
) {
  console.error(
    'usage: cue-coverage.mjs <playwright-report.json> --expected-executions <n>',
  );
  process.exit(2);
}

const invalid = [];
const report = (() => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    console.error(`cannot read the report: ${error.message}`);
    process.exit(3);
  }
})();

/** Executions per pair, in report order. */
const pairs = new Map();
const visit = (suite) => {
  for (const child of suite.suites ?? []) visit(child);
  for (const spec of suite.specs ?? [])
    for (const test of spec.tests ?? []) {
      const id = pairId(spec.title, test.projectName);
      for (const result of test.results ?? []) {
        const annotations = result.annotations?.length
          ? result.annotations
          : (test.annotations ?? []);
        const records = annotations.filter((a) => a.type === 'cue-coverage');
        if (!contract.has(id)) {
          // Tests outside the contract (the specs' other tests) carry no
          // record; one that does is an unexpected identity.
          if (records.length)
            invalid.push(`${id}: coverage record from an unexpected test`);
          continue;
        }
        const list = pairs.get(id) ?? [];
        pairs.set(id, list);
        list.push({ result, records });
      }
    }
};
for (const suite of report.suites ?? []) visit(suite);

const unique = (list) => new Set(list).size === list.length;
const isStrings = (x) =>
  Array.isArray(x) && x.every((k) => typeof k === 'string');
const sameList = (a, b) =>
  a.length === b.length && a.every((k, i) => k === b[i]);

let failures = 0;
const lines = [];
for (const [id, test] of contract) {
  const executions = pairs.get(id) ?? [];
  if (!executions.length) {
    invalid.push(`${id}: expected pair missing`);
    continue;
  }
  if (executions.length !== expectedExecutions)
    invalid.push(
      `${id}: ${executions.length} executions, exactly ${expectedExecutions} expected`,
    );
  const observedIn = new Map(test.required.map((key) => [key, 0]));
  const notes = [];
  executions.forEach(({ result, records }, i) => {
    const where = `${id} execution ${i + 1}`;
    if (result.retry) invalid.push(`${where}: a retry (the matrix has none)`);
    if (records.length > 1) {
      invalid.push(`${where}: ${records.length} coverage records`);
      return;
    }
    if (!records.length) {
      if (result.status === 'passed')
        invalid.push(`${where}: passed without a coverage record`);
      else
        notes.push(
          `  no coverage record (${result.status}; counted as nothing observed): execution ${i + 1}`,
        );
      return;
    }
    let record;
    try {
      record = JSON.parse(records[0].description);
    } catch {
      invalid.push(`${where}: unreadable coverage record`);
      return;
    }
    const { session, required, observed, excused } = record ?? {};
    const excusedKeys = Array.isArray(excused)
      ? excused.map((e) => e?.key)
      : null;
    const problems = [
      session !== test.session && `session ${JSON.stringify(session)}`,
      !isStrings(required) && 'required is not a list of keys',
      isStrings(required) && !unique(required) && 'repeated required key',
      isStrings(required) &&
        unique(required) &&
        !sameList(required, test.required) &&
        'required transitions differ from the contract',
      !isStrings(observed) && 'observed is not a list of keys',
      isStrings(observed) && !unique(observed) && 'repeated observed key',
      !isStrings(excusedKeys) && 'excused is not a list of transitions',
      isStrings(excusedKeys) && !unique(excusedKeys) && 'repeated excused key',
      isStrings(observed) &&
        isStrings(excusedKeys) &&
        excusedKeys.some((k) => observed.includes(k)) &&
        'a transition both observed and excused',
    ].filter(Boolean);
    if (problems.length) {
      invalid.push(`${where}: ${problems.join('; ')}`);
      return;
    }
    for (const key of new Set(observed))
      if (observedIn.has(key)) observedIn.set(key, observedIn.get(key) + 1);
    for (const e of excused)
      notes.push(
        `  excused (execution ${i + 1}): ${e.key}, app samples ${e.before?.a} and ${e.after?.a}, ${Math.round(e.gapMs)} ms apart`,
      );
  });
  const needed = expectedExecutions - Math.floor(expectedExecutions / 10);
  lines.push(
    `${id} (${test.session}): ${executions.length} executions, each transition observed in at least ${needed}`,
  );
  for (const [key, count] of observedIn) {
    const ok = count >= needed;
    if (!ok) failures += 1;
    lines.push(
      `  ${ok ? 'ok  ' : 'FAIL'} ${key}: observed ${count}/${expectedExecutions}`,
    );
  }
  lines.push(...notes);
}

for (const line of lines) console.log(line);
for (const problem of invalid) console.log(`INVALID ${problem}`);
if (invalid.length) {
  console.log(
    `cue coverage NOT EVALUATED: ${invalid.length} incomplete or invalid input problem(s)`,
  );
  process.exit(3);
}
if (failures) {
  console.log(
    `cue coverage FAILED: ${failures} transition(s) below the requirement`,
  );
  process.exit(1);
}
console.log('cue coverage: all transitions met the requirement');
process.exit(0);
