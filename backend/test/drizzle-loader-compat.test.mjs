import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

// Drizzle Kit's deprecated loader is constrained to a fixed esbuild version by
// package overrides. Exercise its TypeScript transform when dependencies change.
test('Drizzle Kit loader transforms TypeScript with the overridden esbuild', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'metalearn-drizzle-loader-'));
  try {
    const fixture = path.join(directory, 'fixture.mts');
    await writeFile(fixture, 'const value: number = 42; export default value;\n');
    const url = pathToFileURL(fixture).href;
    const script = `const module = await import(${JSON.stringify(url)}); if (module.default !== 42) process.exit(1);`;
    const result = spawnSync(process.execPath, ['--no-warnings', '--loader', '@esbuild-kit/esm-loader', '--input-type=module', '-e', script], { encoding: 'utf8', timeout: 15000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
