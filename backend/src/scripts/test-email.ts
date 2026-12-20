import 'dotenv/config';
import { randomInt } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import Joi from 'joi';
import { createResendEmailProvider, EmailConfigurationError } from '../modules/email/resend-email-provider.js';

// One manually confirmed test email. No database writes and no usable auth challenge.
if (!stdin.isTTY || !stdout.isTTY) throw new Error('This test requires an interactive terminal.');
let provider;
try {
  provider = createResendEmailProvider(process.env, undefined, (name, status, detail) => {
    console.error(`Resend diagnostic: ${name}${status === undefined ? '' : ` / HTTP ${status}`}${detail ? ` / ${detail}` : ''}`);
  });
}
catch (error) {
  if (!(error instanceof EmailConfigurationError)) throw error;
  if (!process.env.RESEND_API_KEY?.trim()) console.error('RESEND_API_KEY is missing or empty in backend/.env.');
  else if (!process.env.EMAIL_FROM?.trim()) console.error('EMAIL_FROM is missing or empty in backend/.env.');
  else console.error('EMAIL_FROM or EMAIL_REPLY_TO is invalid. Check backend/.env.');
  process.exit(1);
}
const prompt = createInterface({ input: stdin, output: stdout });
try {
  console.log('This sends one real test email. Use an email address you control.');
  console.log('On the Resend test domain, only the account owner email can receive messages.');
  const address = (await prompt.question('Your email address: ')).trim();
  if (Joi.string().email({ tlds: { allow: false } }).max(254).required().validate(address).error) {
    console.error('Invalid email address. No email was sent.');
    process.exitCode = 1;
  } else if (await prompt.question('Type YES to send one test email: ') !== 'YES') {
    console.log('Cancelled. No email was sent.');
  } else {
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    // Resend's SDK converts fetch exceptions to a generic error; retain only a safe
    // network error code here to distinguish DNS, TLS and connectivity failures.
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (...args) => {
      try { return await originalFetch(...args); }
      catch (error) {
        const cause = error instanceof Error && error.cause && typeof error.cause === 'object' ? error.cause as { code?: unknown } : undefined;
        const allowed = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENETUNREACH', 'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT', 'CERT_HAS_EXPIRED', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'SELF_SIGNED_CERT_IN_CHAIN', 'ERR_TLS_CERT_ALTNAME_INVALID']);
        const reason = typeof cause?.code === 'string' && allowed.has(cause.code) ? cause.code : 'unknown_network_error';
        console.error(`Network diagnostic: ${reason}`);
        throw error;
      }
    };
    try { await provider.sendVerificationCode(address, code); }
    finally { globalThis.fetch = originalFetch; }
    console.log('Provider accepted the request. Check inbox and spam; acceptance does not guarantee delivery.');
    console.log('This is a test code only; it cannot be used to sign in. Do not share it.');
  }
} catch {
  // Provider diagnostics above are redacted; no token, contact or code is intentionally printed.
  console.error('Email request failed. See diagnostic above.');
  process.exitCode = 1;
} finally { prompt.close(); }
