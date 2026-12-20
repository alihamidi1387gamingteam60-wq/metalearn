import 'dotenv/config';
import { randomInt } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import Joi from 'joi';
import { createResendEmailProvider, EmailConfigurationError } from '../modules/email/resend-email-provider.js';

// One manually confirmed test email. No database writes and no usable auth challenge.
if (!stdin.isTTY || !stdout.isTTY) throw new Error('This test requires an interactive terminal.');
let provider;
try { provider = createResendEmailProvider(); }
catch (error) {
  if (!(error instanceof EmailConfigurationError)) throw error;
  console.error('Email configuration is missing or invalid. Check the local .env settings.');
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
    await provider.sendVerificationCode(address, code);
    console.log('Provider accepted the request. Check inbox and spam; acceptance does not guarantee delivery.');
    console.log('This is a test code only; it cannot be used to sign in. Do not share it.');
  }
} catch {
  // Never print provider details, email address, credentials or generated code.
  console.error('Email request could not be confirmed. Check Resend settings and your inbox before retrying.');
  process.exitCode = 1;
} finally { prompt.close(); }
