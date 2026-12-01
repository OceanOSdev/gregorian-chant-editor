// Run with: npm run test:verify-runner
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { DRIVERS, PRESETS } from '../manifest.mjs';
import { cleanEnv } from '../resources.mjs';
import {
  DEFAULTS,
  UsageError,
  formatList,
  parseCliArgs,
  selectJobs,
} from '../selection.mjs';

const VERIFICATION = join(import.meta.dirname, '../..');
const pairs = ({ runnable }) =>
  runnable.map(({ driver, browser }) => `${driver.id}:${browser}`);

describe('parseCliArgs', () => {
  it('defaults to a Chromium smoke run at concurrency 2', () => {
    const options = parseCliArgs([]);
    assert.equal(options.preset, 'smoke');
    assert.deepEqual(options.browsers, ['chromium']);
    assert.equal(options.concurrency, 2);
    assert.equal(
      options.startupTimeoutMs,
      DEFAULTS.startupTimeoutSeconds * 1000,
    );
    assert.equal(options.jobTimeoutMs, DEFAULTS.jobTimeoutSeconds * 1000);
  });

  it('expands both, accepts lists and repeated driver IDs', () => {
    const options = parseCliArgs([
      '--browser',
      'both',
      '--driver',
      'dynamic-vertical-layout,neume-ledger-lines',
      '--driver',
      'audio-playback',
      '-j',
      '1',
    ]);
    assert.deepEqual(options.browsers, ['chromium', 'firefox']);
    assert.deepEqual(options.driverIds, [
      'dynamic-vertical-layout',
      'neume-ledger-lines',
      'audio-playback',
    ]);
    assert.equal(options.preset, null);
    assert.equal(options.concurrency, 1);
  });

  it('rejects unknown browsers, bad numbers and conflicting selection', () => {
    for (const args of [
      ['--browser', 'safari'],
      ['--concurrency', '0'],
      ['--concurrency', '1.5'],
      ['--job-timeout', 'soon'],
      ['--driver', 'audio-playback', '--preset', 'full'],
      ['--unknown'],
      ['positional'],
    ]) {
      assert.throws(() => parseCliArgs(args), UsageError, args.join(' '));
    }
  });

  it('reads browser binary overrides from flags before the environment', () => {
    const env = {
      CHANT_RUNNER_CHROMIUM_BINARY: '/env/chromium',
      CHANT_RUNNER_FIREFOX_BINARY: '/env/firefox',
    };
    const options = parseCliArgs(['--firefox-binary', '/flag/firefox'], env);
    assert.deepEqual(options.binaries, {
      chromium: '/env/chromium',
      firefox: '/flag/firefox',
    });
  });
});

// A synthetic Chromium-only driver for the unsupported-pair rules.
const chromiumOnly = {
  id: 'chromium-only',
  script: 'chromium-only.mjs',
  server: 'dev',
  browsers: ['chromium'],
};

describe('selectJobs', () => {
  it('selects explicit drivers in every requested supported browser', () => {
    const selection = selectJobs(
      parseCliArgs([
        '--driver',
        'neume-ledger-lines,audio-playback',
        '--browser',
        'both',
      ]),
    );
    assert.deepEqual(pairs(selection), [
      'neume-ledger-lines:chromium',
      'neume-ledger-lines:firefox',
      'audio-playback:chromium',
      'audio-playback:firefox',
    ]);
    assert.deepEqual(selection.unsupported, []);
  });

  it('fails for unknown IDs and explicitly requested unsupported pairs', () => {
    assert.throws(
      () => selectJobs(parseCliArgs(['--driver', 'nope'])),
      /Unknown driver ID\(s\): nope/,
    );
    // No single-browser driver remains after M2.11A, so synthetic ones are
    // used for the unsupported-pair rules.
    assert.throws(
      () =>
        selectJobs(
          parseCliArgs(['--driver', 'chromium-only', '--browser', 'firefox']),
          [...DRIVERS, chromiumOnly],
          PRESETS,
        ),
      /does not support firefox/,
    );
    // A Firefox-only driver is not silently run in Chromium by default.
    const firefoxOnly = {
      id: 'firefox-only',
      script: 'firefox-only.mjs',
      server: 'dev',
      browsers: ['firefox'],
    };
    assert.throws(
      () =>
        selectJobs(
          parseCliArgs(['--driver', 'firefox-only']),
          [...DRIVERS, firefoxOnly],
          PRESETS,
        ),
      /supports firefox only/,
    );
    assert.throws(
      () => selectJobs(parseCliArgs(['--preset', 'nightly'])),
      /Unknown preset/,
    );
  });

  it('reports unsupported pairs in a multi-browser request without failing', () => {
    const selection = selectJobs(
      parseCliArgs([
        '--driver',
        'chromium-only,neume-ledger-lines',
        '--browser',
        'both',
      ]),
      [...DRIVERS, chromiumOnly],
      PRESETS,
    );
    assert.deepEqual(pairs(selection), [
      'chromium-only:chromium',
      'neume-ledger-lines:chromium',
      'neume-ledger-lines:firefox',
    ]);
    assert.deepEqual(
      selection.unsupported.map(
        ({ driver, browser }) => `${driver.id}:${browser}`,
      ),
      ['chromium-only:firefox'],
    );
  });

  it('fails on an empty selection', () => {
    assert.throws(
      () =>
        selectJobs(
          { driverIds: [], preset: 'empty', browsers: ['chromium'] },
          DRIVERS,
          { empty: [] },
        ),
      /no runnable/,
    );
  });

  it('full with both browsers selects every supported pair from the manifest', () => {
    const selection = selectJobs(
      parseCliArgs(['--preset', 'full', '--browser', 'both']),
    );
    const expected = DRIVERS.flatMap((driver) =>
      ['chromium', 'firefox']
        .filter((browser) => driver.browsers.includes(browser))
        .map((browser) => `${driver.id}:${browser}`),
    );
    assert.deepEqual(pairs(selection), expected);
    // After M2.11A every remaining driver supports both browsers; M2.11B
    // leaves 10.
    assert.equal(DRIVERS.length, 10);
    assert.equal(selection.runnable.length, 20);
    assert.equal(selection.unsupported.length, 0);
  });

  // After M2.10A the legacy smoke preset is the production preview driver
  // alone, in each requested browser. Interaction smoke coverage in both
  // browsers is the hosted Playwright job.
  it('smoke runs only the production preview driver, in each requested browser', () => {
    const chromium = selectJobs(parseCliArgs(['--browser', 'chromium']));
    assert.deepEqual(pairs(chromium), ['audio-playback:chromium']);
    assert.deepEqual(
      chromium.runnable.map(({ driver }) => driver.server),
      ['preview'],
    );
    assert.deepEqual(chromium.unsupported, []);

    const firefox = selectJobs(parseCliArgs(['--browser', 'firefox']));
    assert.deepEqual(pairs(firefox), ['audio-playback:firefox']);
    assert.deepEqual(firefox.unsupported, []);

    const both = selectJobs(parseCliArgs(['--browser', 'both']));
    assert.deepEqual(pairs(both), [
      'audio-playback:chromium',
      'audio-playback:firefox',
    ]);
    assert.deepEqual(both.unsupported, []);
  });
});

describe('manifest', () => {
  it('has unique IDs, existing scripts and only routine regressions', () => {
    const ids = DRIVERS.map((driver) => driver.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const driver of DRIVERS) {
      assert.ok(existsSync(join(VERIFICATION, driver.script)), driver.script);
      assert.doesNotMatch(
        driver.script,
        /render-|raster|weight|storage-review|baseline|corpus|lyric-anchors|syllables\/|placement\//,
      );
      assert.ok(['dev', 'preview'].includes(driver.server));
    }
    for (const ids of Object.values(PRESETS)) {
      for (const id of ids)
        assert.ok(DRIVERS.some((driver) => driver.id === id));
    }
  });

  it('declares only transports and endpoints each driver actually reads', () => {
    for (const driver of DRIVERS) {
      const source = readFileSync(join(VERIFICATION, driver.script), 'utf8');
      const reads = (name) => source.includes(`process.env.${name}`);
      assert.equal(
        reads('CHANT_FIREFOX_URL'),
        driver.browsers.includes('firefox'),
        driver.id,
      );
      assert.equal(
        reads('CHANT_CHROMIUM_URL'),
        driver.browsers.includes('chromium'),
        driver.id,
      );
      assert.ok(
        reads(
          driver.server === 'dev' ? 'CHANT_EDITOR_URL' : 'CHANT_PREVIEW_URL',
        ),
        driver.id,
      );
      assert.doesNotMatch(
        source,
        /fetch\('http:\/\/127\.0\.0\.1:\d+\/json'\)/,
        driver.id,
      );
    }
  });

  it('lists without launching', () => {
    const text = formatList();
    for (const driver of DRIVERS) assert.match(text, new RegExp(driver.id));
  });
});

describe('cleanEnv', () => {
  it('removes every inherited CHANT_* override and diagnostic mode', () => {
    const env = cleanEnv({
      PATH: '/bin',
      HOME: '/home/x',
      CHANT_BASELINE: '1',
      CHANT_CORPUS: 'diagnostic',
      CHANT_LEGACY_URL: 'http://old',
      CHANT_FIREFOX_URL: 'ws://elsewhere/session',
      CHANT_CHROMIUM_URL: 'http://elsewhere/json',
      CHANT_EDITOR_URL: 'http://elsewhere',
      CHANT_PREVIEW_URL: 'http://elsewhere/',
      CHANT_CHROME_URL: 'http://historical',
    });
    assert.deepEqual(env, { PATH: '/bin', HOME: '/home/x' });
  });
});
