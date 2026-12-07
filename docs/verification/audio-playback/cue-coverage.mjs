#!/usr/bin/env node
// Cue-coverage summary for the audio repeat matrix (issue #156).
//
// Reads the Playwright JSON report of a repeat run of
// tests/e2e/audio-follow-along.spec.ts and checks, from each execution's
// `cue-coverage` annotation, that every transition the test requires (all
// scheduled transitions after a natural end; those up to the state an
// interrupted session waits for before stopping) was actually observed (not
// excused) in at least 9 of every 10 executions of its test in each
// browser. A transition's identity is its spec file, test
// title, browser (project), playback session and state key, so observations
// from different tests, browsers, sessions or notes never count for each
// other. An execution without the annotation (for example one that failed
// before its timing check) counts as not observing anything and is listed.
// A malformed or incomplete annotation fails the check. Every excused
// transition is listed; none is counted as observed.
//
// It only reads an existing report: it launches no browser and runs no
// tests. With the matrix's JSON report (see the verification README):
//
//   node docs/verification/audio-playback/cue-coverage.mjs report.json \
//     --min-tests 6
//
// `--min-tests n` fails unless at least n test-and-browser pairs carry
// coverage records (AF1-AF3 in Chromium and Firefox: 6), so a test whose
// records are missing altogether cannot pass by absence.
//
// Exits 0 when every requirement is met, 1 when one is not (or the input is
// incomplete), 2 on a usage error.

import { readFileSync } from 'node:fs';

const [path, flag, value] = process.argv.slice(2);
const minTests = flag === '--min-tests' ? Number(value) : 0;
if (!path || (flag !== undefined && !(minTests >= 1))) {
  console.error(
    'usage: cue-coverage.mjs <playwright-report.json> [--min-tests n]',
  );
  process.exit(2);
}
const report = JSON.parse(readFileSync(path, 'utf8'));
const incomplete = [];
const isStrings = (x) =>
  Array.isArray(x) && x.every((k) => typeof k === 'string');
/** The parsed record, or null (and an incomplete-input finding). */
const parse = (where, description) => {
  try {
    const record = JSON.parse(description);
    if (
      typeof record.session === 'string' &&
      isStrings(record.required) &&
      record.required.length > 0 &&
      isStrings(record.observed) &&
      Array.isArray(record.excused) &&
      record.excused.every((e) => typeof e?.key === 'string')
    )
      return record;
  } catch {
    // reported below
  }
  incomplete.push(`${where}: malformed cue-coverage record`);
  return null;
};

/** Executions per test and browser; coverage per transition identity. */
const tests = new Map();
const visit = (suite) => {
  for (const child of suite.suites ?? []) visit(child);
  for (const spec of suite.specs ?? [])
    for (const test of spec.tests) {
      const id = `${spec.file} › ${spec.title} [${test.projectName}]`;
      const entry = tests.get(id) ?? {
        executions: 0,
        transitions: new Map(),
        excused: [],
        unrecorded: [],
      };
      tests.set(id, entry);
      for (const result of test.results) {
        // Repeats are separate test entries; number them across the identity.
        const execution = ++entry.executions;
        const annotations = result.annotations?.length
          ? result.annotations
          : (test.annotations ?? []);
        const records = annotations.filter((a) => a.type === 'cue-coverage');
        if (!records.length)
          entry.unrecorded.push(
            `execution ${execution}, retry ${result.retry}: ${result.status}`,
          );
        for (const annotation of records) {
          const record = parse(
            `${id} execution ${execution}`,
            annotation.description,
          );
          if (!record) continue;
          const { session, required, observed, excused } = record;
          for (const key of required) {
            const identity = `${session} :: ${key}`;
            const t = entry.transitions.get(identity) ?? { observed: 0 };
            entry.transitions.set(identity, t);
            if (observed.includes(key)) t.observed += 1;
          }
          for (const e of excused)
            entry.excused.push({
              retry: result.retry,
              execution,
              session,
              ...e,
            });
        }
      }
    }
};
for (const suite of report.suites ?? []) visit(suite);

let failures = 0;
let covered = 0;
for (const [id, { executions, transitions, excused, unrecorded }] of tests) {
  // Tests without any coverage record (the spec's other tests) are not
  // cue-timing tests; --min-tests guards against records missing entirely.
  if (!transitions.size) continue;
  covered += 1;
  const required = executions - Math.floor(executions / 10);
  console.log(
    `${id}: ${executions} executions, each transition observed in at least ${required}`,
  );
  for (const [identity, { observed }] of transitions) {
    const ok = observed >= required;
    if (!ok) failures += 1;
    console.log(
      `  ${ok ? 'ok  ' : 'FAIL'} ${identity}: observed ${observed}/${executions}`,
    );
  }
  for (const e of excused)
    console.log(
      `  excused (execution ${e.execution}): ${e.session} :: ${e.key}, app samples ${e.before?.a} and ${e.after?.a}, ${Math.round(e.gapMs)} ms apart`,
    );
  for (const u of unrecorded)
    console.log(`  no coverage record (counted as nothing observed): ${u}`);
}
for (const finding of incomplete) console.log(`INCOMPLETE ${finding}`);
if (covered < minTests)
  incomplete.push(
    `coverage records for ${covered} test-and-browser pairs, at least ${minTests} required`,
  );
const ok = covered > 0 && failures === 0 && incomplete.length === 0;
console.log(
  ok
    ? 'cue coverage: all transitions met the requirement'
    : `cue coverage FAILED: ${failures} transition(s) below the requirement, ${incomplete.length} input problem(s)${covered ? '' : ', no coverage records'}${covered < minTests ? ` (${covered} of ${minTests} pairs)` : ''}`,
);
process.exit(ok ? 0 : 1);
