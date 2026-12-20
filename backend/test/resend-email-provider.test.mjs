import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createResendEmailProvider, EmailConfigurationError, EmailDeliveryError } from '../dist/modules/email/resend-email-provider.js';

const env = { RESEND_API_KEY: 'test-key', EMAIL_FROM: 'MetaLearn <sender@example.com>' };

test('sends verification and recovery messages through injected transport', async () => {
  const messages = [];
  const provider = createResendEmailProvider(env, async message => { messages.push(message); return { data: { id: 'ok' }, error: null }; });
  await provider.sendVerificationCode('person@example.com', '001234');
  await provider.sendRecoveryCode('person@example.com', '654321');
  assert.equal(messages[0].to[0], 'person@example.com');
  assert.match(messages[0].text, /001234/);
  assert.match(messages[1].text, /654321/);
});

test('rejects missing settings and invalid inputs without sending', async () => {
  assert.throws(() => createResendEmailProvider({}), EmailConfigurationError);
  const provider = createResendEmailProvider(env, async () => { throw new Error('should not send'); });
  await assert.rejects(provider.sendVerificationCode('invalid', '123456'), EmailDeliveryError);
  await assert.rejects(provider.sendVerificationCode('person@example.com', '12345'), EmailDeliveryError);
});

test('does not expose provider errors', async () => {
  const provider = createResendEmailProvider(env, async () => ({ data: null, error: { message: 'secret details' } }));
  await assert.rejects(provider.sendRecoveryCode('person@example.com', '123456'), error => error instanceof EmailDeliveryError && !error.message.includes('secret details'));
});

test('development diagnostics allow only fixed error names and status, never provider details', async () => {
  const events = [];
  const diag = (name, status) => events.push([name, status]);
  const rejected = createResendEmailProvider(env, async () => ({ data: null, error: { name: 'validation_error', statusCode: 403, message: 'secret@example.test private key' } }), diag);
  await assert.rejects(rejected.sendVerificationCode('person@example.com', '123456'), EmailDeliveryError);
  const unknown = createResendEmailProvider(env, async () => ({ data: null, error: { name: 'secret-name', statusCode: 'private' } }), diag);
  await assert.rejects(unknown.sendVerificationCode('person@example.com', '123456'), EmailDeliveryError);
  const failed = createResendEmailProvider(env, async () => { throw new Error('private network details'); }, diag);
  await assert.rejects(failed.sendVerificationCode('person@example.com', '123456'), EmailDeliveryError);
  assert.deepEqual(events, [['validation_error', 403], ['other_error', undefined], ['request_exception', undefined]]);
  assert.equal(JSON.stringify(events).includes('private'), false);
  assert.equal(JSON.stringify(events).includes('secret'), false);
});
