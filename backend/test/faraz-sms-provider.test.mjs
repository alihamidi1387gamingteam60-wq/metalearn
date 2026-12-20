import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFarazSmsProvider, SmsConfigurationError, SmsDeliveryError } from '../dist/modules/sms/faraz-sms-provider.js';

const env = { SMS_PROVIDER: 'farazsms', SMS_API_KEY: 'test-key', SMS_SENDER_ID: '123', SMS_PATTERN_CODE: 'pattern', SMS_PATTERN_VARIABLE: 'otp' };
const phone = '+989121234567';

test('submits the documented request and preserves leading zeros in code', async () => {
  let called = false;
  const provider = createFarazSmsProvider(env, async (url, options) => {
    called = true;
    assert.equal(url, 'https://api.iranpayamak.com/ws/v1/sms/pattern');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers['Api-Key'], 'test-key');
    assert.deepEqual(JSON.parse(options.body), { code: 'pattern', recipient: '09121234567', attributes: { otp: '001234' }, line_number: '123', number_format: 'english' });
    return new Response(JSON.stringify({ status: 'success' }), { status: 201 });
  });
  await provider.sendVerificationCode(phone, '001234');
  assert.equal(called, true);
});

test('fails closed for missing configuration or unsafe variable name', () => {
  assert.throws(() => createFarazSmsProvider({}), SmsConfigurationError);
  assert.throws(() => createFarazSmsProvider({ ...env, SMS_PATTERN_VARIABLE: '__proto__' }), SmsConfigurationError);
});

test('does not make requests for invalid phone or code', async () => {
  const provider = createFarazSmsProvider(env, async () => { throw new Error('unexpected request'); });
  await assert.rejects(provider.sendVerificationCode('09121234567', '123456'), SmsDeliveryError);
  await assert.rejects(provider.sendVerificationCode(phone, '12345'), SmsDeliveryError);
});

test('rejects provider failures without leaking response content', async () => {
  for (const response of [new Response('private details', { status: 401 }), new Response('{"status":"error","message":"private details"}', { status: 200 }), new Response('invalid', { status: 200 })]) {
    const provider = createFarazSmsProvider(env, async () => response);
    await assert.rejects(provider.sendVerificationCode(phone, '123456'), error => error instanceof SmsDeliveryError && !error.message.includes('private details'));
  }
  const provider = createFarazSmsProvider(env, async () => { throw new Error('network secret'); });
  await assert.rejects(provider.sendVerificationCode(phone, '123456'), error => error instanceof SmsDeliveryError && !error.message.includes('network secret'));
});

test('reports safe failure categories without including provider or network details', async () => {
  const http = createFarazSmsProvider(env, async () => new Response('sensitive', { status: 401 }));
  await assert.rejects(http.sendVerificationCode(phone, '123456'), error => error.kind === 'http' && error.httpStatus === 401 && !JSON.stringify(error).includes('sensitive'));
  const invalid = createFarazSmsProvider(env, async () => new Response('sensitive', { status: 200 }));
  await assert.rejects(invalid.sendVerificationCode(phone, '123456'), error => error.kind === 'response' && error.httpStatus === undefined);
  const network = createFarazSmsProvider(env, async () => { throw new Error('secret'); });
  await assert.rejects(network.sendVerificationCode(phone, '123456'), error => error.kind === 'network' && !JSON.stringify(error).includes('secret'));
  const timeout = createFarazSmsProvider(env, async () => { throw new DOMException('secret', 'TimeoutError'); });
  await assert.rejects(timeout.sendVerificationCode(phone, '123456'), error => error.kind === 'timeout' && !JSON.stringify(error).includes('secret'));
});
