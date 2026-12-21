import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { createDatabase } from '../database/connection.js';
import { bootstrapOwner } from '../modules/auth/owner-bootstrap.js';
import { readChallengeKey } from '../modules/auth/challenge-code.js';
import { temporaryPhoneProvider } from '../modules/auth/temporary-phone.js';
import { createResendEmailProvider } from '../modules/email/resend-email-provider.js';

if (!stdin.isTTY || !stdout.isTTY) throw new Error('Owner bootstrap requires an interactive local terminal.');
const prompt = createInterface({ input: stdin, output: stdout });
let identifier = '';
try {
  identifier = await prompt.question('Existing account Gmail or mobile: ');
  if ((await prompt.question('Type CREATE OWNER to confirm: ')).trim() !== 'CREATE OWNER') throw new Error('Owner bootstrap cancelled.');
  const key = readChallengeKey(process.env.OTP_HMAC_SECRET);
  const encodedRateKey = process.env.RATE_LIMIT_HMAC_SECRET;
  if (!encodedRateKey || !/^[A-Za-z0-9+/]+={0,2}$/.test(encodedRateKey)) throw new Error('Invalid RATE_LIMIT_HMAC_SECRET.');
  const rateKey = Buffer.from(encodedRateKey, 'base64');
  if (rateKey.length < 32 || rateKey.toString('base64') !== encodedRateKey || rateKey.equals(key)) throw new Error('Invalid RATE_LIMIT_HMAC_SECRET.');
  const { pool } = createDatabase();
  try {
    await bootstrapOwner({ pool, key, rateKey, identifier, email: { async sendVerificationCode(to, code) { await createResendEmailProvider(process.env, undefined, (name, status, detail) => console.error(`Resend: ${name}${status === undefined ? '' : ` / HTTP ${status}`}${detail ? ` / ${detail}` : ''}`)).sendVerificationCode(to, code); }, async sendRecoveryCode() { throw new Error('Unsupported'); }, async sendPasswordChangedNotice() { throw new Error('Unsupported'); } },
      sms: temporaryPhoneProvider,
      askCode: () => prompt.question('Verification code: ') });
    console.log('Primary owner initialized. Previous sessions were revoked.');
  } finally { await pool.end(); }
} finally { prompt.close(); }
