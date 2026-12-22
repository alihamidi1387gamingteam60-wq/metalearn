import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync('src/features/administration/format-stored-date-time.ts', 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const record = { exports: {} };
new Function('module', 'exports', code)(record, record.exports);
const { formatStoredDateTime } = record.exports;

test('account creation displays the recorded date and wall-clock minutes without a timezone shift', () => {
  assert.equal(formatStoredDateTime('2026-12-20T20:29:00.123000', 'fa'), '۲۹ آذر ۱۴۰۵، ۲۰:۲۹');
  assert.equal(formatStoredDateTime('2026-12-21T00:03:59.000000', 'fa'), '۳۰ آذر ۱۴۰۵، ۰:۰۳');
  assert.equal(formatStoredDateTime('2026-02-30T12:00:00.000000', 'fa'), 'زمان نامشخص');
  assert.equal(formatStoredDateTime('2026-12-20T20:29:00Z', 'en'), 'Time unavailable');
});
