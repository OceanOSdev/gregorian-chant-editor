#!/usr/bin/env node
// Cue-coverage summary for the audio repeat matrix (issue #156).
//
// Reads the Playwright JSON report of a repeat run of
// tests/e2e/audio-follow-along.spec.ts and checks, from each execution's
// `cue-coverage` annotation, that every scheduled cue transition was
// actually observed (not excused) in at least 9 of every 10 executions of
// its test in each browser. A transition's identity is its spec file, test
// title, browser (project), playback session and state key, so observations
// from different tests, browsers, sessions or notes never count for each
// other. An execution without the annotation (for example one that failed
// before its timing check) counts as not observing anything. Every excused
// transition is listed; none is counted as observed.
//
// Usage:
//   PLAYWRIGHT_JSON_OUTPUT_FILE=report.json npx playwright test \
//     audio-playback audio-follow-along --project=chromium \
//     --project=firefox --repeat-each=10 --reporter=line,json
//   node docs/verification/audio-playback/cue-coverage.mjs report.json
//
// Exits 1 if any transition falls short or the report has no coverage.

import { readFileSync } from 'node:fs';

const path = process.argv[2];
if (!path) {
  console.error('usage: cue-coverage.mjs <playwright-report.json>');
  process.exit(2);
}
const report = JSON.parse(readFileSync(path, 'utf8'));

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
      };
      tests.set(id, entry);
      for (const result of test.results) {
        entry.executions += 1;
        const annotations = result.annotations?.length
          ? result.annotations
          : (test.annotations ?? []);
        for (const annotation of annotations) {
          if (annotation.type !== 'cue-coverage') continue;
          const { session, expected, observed, excused } = JSON.parse(
            annotation.description,
          );
          for (const key of expected) {
            const identity = `${session} :: ${key}`;
            const t = entry.transitions.get(identity) ?? { observed: 0 };
            entry.transitions.set(identity, t);
            if (observed.includes(key)) t.observed += 1;
          }
          for (const e of excused)
            entry.excused.push({
              retry: result.retry,
              repeat: result.repeatEachIndex,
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
for (const [id, { executions, transitions, excused }] of tests) {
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
      `  excused (repeat ${e.repeat}): ${e.session} :: ${e.key}, app samples ${e.before.a} and ${e.after.a}, ${Math.round(e.gapMs)} ms apart`,
    );
}
if (!covered) {
  console.error('no cue-coverage annotations found');
  process.exit(1);
}
console.log(
  failures
    ? `${failures} transition(s) below the coverage requirement`
    : 'cue coverage: all transitions met the requirement',
);
process.exit(failures ? 1 : 0);
