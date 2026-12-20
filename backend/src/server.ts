import 'dotenv/config';
import { createApp } from './app.js';
import { readAppConfig } from './config/env.js';
import { createDatabase } from './database/connection.js';
import { createPasswordAuth } from './modules/auth/password-login.js';
import { createRegistrationService } from './modules/auth/registration-service.js';
import type { RegistrationDiagnostic } from './modules/auth/registration-diagnostic.js';
import { readChallengeKey } from './modules/auth/challenge-code.js';
import { createEmailVerification } from './modules/auth/email-verification.js';
import { createResendEmailProvider } from './modules/email/resend-email-provider.js';
import { createRecoveryService, type RecoveryDiagnostic } from './modules/auth/recovery-service.js';
import { createGoogleProvider, createGoogleService } from './modules/auth/google-service.js';

const config = readAppConfig();
const passwordEnabled = process.env.AUTH_PASSWORD_ENABLED === 'true';
const registrationEnabled = process.env.AUTH_REGISTRATION_ENABLED === 'true';
const emailEnabled = process.env.AUTH_EMAIL_ENABLED === 'true';
const recoveryEnabled = process.env.AUTH_RECOVERY_ENABLED === 'true';
const googleEnabled = process.env.AUTH_GOOGLE_ENABLED === 'true';
if (registrationEnabled || recoveryEnabled) console.warn('WARNING: fixed phone verification code is active; SMS delivery is disabled. Do not deploy.');
const registrationDiagnostic: RegistrationDiagnostic | undefined = config.nodeEnv !== 'production' && process.env.AUTH_REGISTRATION_DEBUG === 'true'
  ? (stage, detail) => console.warn(`Registration diagnostic: ${stage} / ${detail}`) : undefined;
if (registrationDiagnostic) console.warn(`Registration diagnostic: configuration / ${registrationEnabled ? 'enabled' : 'disabled'}`);
const recoveryDiagnostic: RecoveryDiagnostic | undefined = config.nodeEnv !== 'production' && (process.env.AUTH_RECOVERY_DEBUG === 'true' || process.env.AUTH_REGISTRATION_DEBUG === 'true')
  ? (stage, detail) => console.warn(`Recovery diagnostic: ${stage} / ${detail}`) : undefined;
if (recoveryDiagnostic) console.warn(`Recovery diagnostic: configuration / ${recoveryEnabled ? 'enabled' : 'disabled'}`);
if (googleEnabled && !passwordEnabled) throw new Error('Google login requires session routes to be enabled.');
if (emailEnabled && !passwordEnabled) throw new Error('Email verification requires password authentication.');
let passwordAuth;
let registration;
let emailVerification;
let recovery;
let google;
if (passwordEnabled || registrationEnabled || emailEnabled || recoveryEnabled || googleEnabled) {
  const encoded = process.env.RATE_LIMIT_HMAC_SECRET;
  if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('Invalid RATE_LIMIT_HMAC_SECRET.');
  const key = Buffer.from(encoded, 'base64');
  if (key.length < 32 || key.toString('base64') !== encoded) throw new Error('Invalid RATE_LIMIT_HMAC_SECRET.');
  const { pool } = createDatabase();
  if (passwordEnabled) passwordAuth = await createPasswordAuth(pool, key);
  if (googleEnabled) {
    const frontend = process.env.FRONTEND_URL ?? '';
    if (!config.origins.includes(frontend)) throw new Error('FRONTEND_URL must match an allowed origin.');
    const backend = new URL(process.env.BACKEND_URL ?? '');
    if (backend.username || backend.password || backend.origin !== backend.href.replace(/\/$/, '') ||
        (backend.protocol !== 'https:' && !(config.nodeEnv !== 'production' && backend.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(backend.hostname)))) throw new Error('Invalid BACKEND_URL.');
    const callback = new URL('/api/v1/auth/google/callback', backend).href;
    if (process.env.GOOGLE_CALLBACK_URL !== callback) throw new Error('GOOGLE_CALLBACK_URL must match BACKEND_URL and the fixed callback path.');
    const provider = await createGoogleProvider(process.env.GOOGLE_CLIENT_ID ?? '', process.env.GOOGLE_CLIENT_SECRET ?? '', callback);
    // Opt-in local diagnostics contain only a fixed stage name, never provider data or URLs.
    const diagnostic = config.nodeEnv !== 'production' && process.env.AUTH_GOOGLE_DEBUG === 'true'
      ? (stage: string, detail?: string, status?: number, endpoint?: string) => console.warn(`Google login diagnostic: ${stage}${detail ? ` / ${detail}` : ''}${status === undefined ? '' : ` / HTTP ${status}`}${endpoint ? ` / ${endpoint}` : ''}`) : undefined;
    google = { service: createGoogleService(pool, key, provider, callback, diagnostic), frontendOrigin: frontend };
    // Expired, unused onboarding data is purged even when no new user signs up.
    const purgePending = () => { void pool.execute('DELETE FROM google_pending_registrations WHERE expires_at < ?', [new Date()]).catch(() => console.warn('Google pending registration cleanup failed.')); };
    purgePending();
    setInterval(purgePending, 10 * 60_000).unref();
  }
  if (registrationEnabled || emailEnabled || recoveryEnabled) {
    const otpKey = readChallengeKey(process.env.OTP_HMAC_SECRET);
    if (key.equals(otpKey)) throw new Error('Rate limit and OTP keys must be independent.');
    // TODO: restore FarazSMS delivery and unpredictable OTPs before deployment.
    const sms = { async sendVerificationCode() { /* SMS delivery temporarily disabled. */ } };
    if (registrationEnabled && sms) registration = createRegistrationService(pool, sms, otpKey, key, registrationDiagnostic);
    if (emailEnabled) emailVerification = createEmailVerification(pool, createResendEmailProvider(), otpKey, key);
    if (recoveryEnabled && sms) recovery = createRecoveryService(pool, sms, createResendEmailProvider(), otpKey, key, recoveryDiagnostic);
  }
}
createApp(config.origins, { registrationDiagnostic, secureCookies: config.nodeEnv === 'production', passwordAuth, registration, emailVerification, recovery, google }).listen(config.port, '0.0.0.0', () => {
  console.log(`MetaLearn API liveness listening on port ${config.port}`);
});
