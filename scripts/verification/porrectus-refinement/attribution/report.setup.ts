import { appendFileSync } from 'node:fs';
import { afterAll, expect } from 'vitest';
import { attribution } from './state';

afterAll(() => {
  const { lines, changed, pairs } = attribution();
  const file = expect.getState().testPath ?? '?';
  appendFileSync(
    process.env.ATTRIBUTION_REPORT ?? '/dev/null',
    `${file.replace(/.*\/src\//, 'src/')}\t${lines}\t${changed}\t${pairs.size}\n`,
  );
});
