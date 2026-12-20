import 'dotenv/config';
import { createApp } from './app.js';
import { readAppConfig } from './config/env.js';
import { createDatabase } from './database/connection.js';
import { createPasswordAuth } from './modules/auth/password-login.js';
import { createRegistrationService } from './modules/auth/registration-service.js';
import { createFarazSmsProvider } from './modules/sms/faraz-sms-provider.js';
import { readChallengeKey } from './modules/auth/challenge-code.js';

const config = readAppConfig();
const passwordEnabled = process.env.AUTH_PASSWORD_ENABLED === 'true';
const registrationEnabled = process.env.AUTH_REGISTRATION_ENABLED === 'true';
let passwordAuth;
let registration;
if (passwordEnabled || registrationEnabled) {
  const encoded = process.env.RATE_LIMIT_HMAC_SECRET;
  if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('Invalid RATE_LIMIT_HMAC_SECRET.');
  const key = Buffer.from(encoded, 'base64');
  if (key.length < 32 || key.toString('base64') !== encoded) throw new Error('Invalid RATE_LIMIT_HMAC_SECRET.');
  const { pool } = createDatabase();
  if (passwordEnabled) passwordAuth = await createPasswordAuth(pool, key);
  if (registrationEnabled) {
    const otpKey = readChallengeKey(process.env.OTP_HMAC_SECRET);
    if (key.equals(otpKey)) throw new Error('Rate limit and OTP keys must be independent.');
    registration = createRegistrationService(pool, createFarazSmsProvider(), otpKey, key, {
      termsVersion: process.env.TERMS_VERSION ?? '', privacyVersion: process.env.PRIVACY_VERSION ?? ''
    });
  }
}
createApp(config.origins, { secureCookies: config.nodeEnv === 'production', passwordAuth, registration }).listen(config.port, '0.0.0.0', () => {
  console.log(`MetaLearn API liveness listening on port ${config.port}`);
});
