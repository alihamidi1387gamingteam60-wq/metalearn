import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/auth/auth-messages.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { verificationErrorMessage } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('verification rejects are distinct from network and service errors', () => {
  for (const language of ['fa', 'en']) {
    const registration = verificationErrorMessage(language, 'registration', 400, 'request');
    const code = verificationErrorMessage(language, 'verification', 400, 'request');
    const network = verificationErrorMessage(language, 'registration', 0, 'request');
    const service = verificationErrorMessage(language, 'registration', 500, 'request');
    assert.notEqual(registration, code);
    assert.notEqual(registration, network);
    assert.equal(network, service);
    assert.equal(verificationErrorMessage(language, 'registration', 400, 'csrf'), network);
  }
});

test('verification request limits tell the user to try later', () => { assert.match(verificationErrorMessage('fa', 'verification', 429, 'request'), /بعداً دوباره تلاش/); });
