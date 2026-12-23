import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const out = path.join(root, 'public/offline-game');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const result = await build({
  entryPoints: ['src/features/offline/offline-entry.tsx'], bundle: true, splitting: true,
  format: 'esm', platform: 'browser', target: ['es2020'], minify: true,
  entryNames: '[name]-[hash]', chunkNames: 'chunk-[hash]', outdir: out, metafile: true,
  jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' },
  alias: { '@': path.join(root, 'src'), 'next/dynamic': path.join(root, 'src/features/offline/dynamic-shim.tsx') },
  logLevel: 'silent'
});
const output = Object.entries(result.metafile.outputs);
const entry = output.find(([, info]) => info.entryPoint?.endsWith('offline-entry.tsx'));
if (!entry) throw new Error('Offline entry not found');
const js = path.basename(entry[0]);
const cssPath = entry[1].cssBundle && path.basename(entry[1].cssBundle);
const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>ارتباط با سایت قطع شده</title>${cssPath ? `<link rel="stylesheet" href="/offline-game/${cssPath}">` : ''}</head><body><div id="offline-root"><main style="padding:24px;text-align:center;color:white;background:#11130f">ارتباط با سایت قطع شده؛ در حال آماده‌سازی بازی‌ها…</main></div><script type="module" src="/offline-game/${js}"></script></body></html>`;
await writeFile(path.join(out, 'index.html'), html);
// esbuild includes the games' CSS in the entry stylesheet; dynamic CSS copies are redundant.
const files = ['index.html', ...output.map(([name]) => path.basename(name)).filter(name => !name.endsWith('.css') || name === cssPath)].sort();
const hash = createHash('sha256');
// A worker-only edit must use a fresh cache too: a failed install must never
// delete the cache still used by the previously active worker.
hash.update(await readFile(path.join(root, 'public/offline-worker.js')));
for (const name of files) { hash.update(name); hash.update(await readFile(path.join(out, name))); }
const version = hash.digest('hex').slice(0, 16);
await writeFile(path.join(out, 'manifest.json'), JSON.stringify({ version, files: files.map(file => `/offline-game/${file}`) }));
console.log(`Offline game bundle: ${files.length} files, ${version}`);
