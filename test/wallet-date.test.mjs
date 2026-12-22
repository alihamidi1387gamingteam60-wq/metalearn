import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync('src/features/wallet/utils/format-wallet-date.ts', 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const record = { exports: {} };
new Function('module', 'exports', code)(record, record.exports);
const { formatWalletDate } = record.exports;

test('wallet displays the correct Persian date and 24-hour Tehran time across midnight', () => {
  assert.equal(formatWalletDate('2026-12-20T20:29:00Z', 'fa'), '۲۹ آذر ۱۴۰۵، ۲۳:۵۹ (تهران)');
  assert.equal(formatWalletDate('2026-12-20T20:30:00Z', 'fa'), '۳۰ آذر ۱۴۰۵، ۰:۰۰ (تهران)');
  assert.match(formatWalletDate('2026-12-20T20:30:00Z', 'en'), /Tehran/);
  assert.equal(formatWalletDate('invalid', 'fa'), 'زمان نامشخص');
});
