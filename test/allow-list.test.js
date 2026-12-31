import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

// Read as text, as importing main.js needs Electron.
test('every script in visuals and vendor is in the allow list', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const folder of ['visuals', 'vendor']) {
    const files = readdirSync(new URL(`../src/${folder}`, import.meta.url), { recursive: true });
    for (const file of files.filter((name) => name.endsWith('.js'))) {
      const path = `/${folder}/${file.replaceAll('\\', '/')}`;
      assert.ok(main.includes(`'${path}':`), `${path} is not in src/main.js`);
    }
  }
});
