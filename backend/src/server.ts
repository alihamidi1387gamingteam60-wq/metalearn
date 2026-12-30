import {createArticleDeleteService} from './modules/cms/content/articles/services/article-delete-service.js';
import {createArticleReviewService} from './modules/cms/content/articles/services/article-review-service.js';
import {createArticleMediaService} from './modules/cms/content/articles/services/article-media-service.js';
import {createArticleCreateService} from './modules/cms/content/articles/services/article-create-service.js';
import {createArticleLookupService} from './modules/cms/content/articles/services/article-lookup-service.js';
import {errorLogger,installFatalErrorMonitor} from './observability/error-logger.js';
import {createNotificationService} from './modules/notifications/services/notification-service.js';
import { createPodcastOwnerService } from './modules/cms/content/podcasts/services/podcast-owner-service.js';
import { createPodcastUploadService } from './modules/cms/content/podcasts/services/podcast-upload-service.js';
import { createPodcastListService } from './modules/cms/content/podcasts/services/podcast-list-service.js';
import { createAdministrationUsers } from './modules/administration/services/users-service.js';
import 'dotenv/config';
import { createApp } from './app.js';
import { createDemoWallet } from './modules/wallet/services/demo-wallet.js';
import { isDemoWalletEnabled } from './modules/wallet/config/demo-wallet-config.js';
import { readAppConfig } from './config/env.js';
import { readTokenLifetimes } from './config/token-lifetimes.js';
import { createDatabase } from './database/connection.js';
import { createAuthorization, createPrincipalResolver, createAdminPermissionCheck } from './modules/authorization/middleware/authorization.js';
import { createAccessManagement } from './modules/authorization/services/access-management.js';
import { createAccessTokens } from './modules/auth/support/access-token.js';
import { createSessionMetadataWriter } from './modules/auth/repositories/session-metadata.js';
import { createPasswordChange } from './modules/auth/services/password-change.js';
import { createSessionManagement } from './modules/auth/services/session-management.js';
import { createPasswordAuth } from './modules/auth/services/password-login.js';
import { createAvatarPhotos } from './modules/auth/services/avatar-photo.js';
import { createProfileWriter } from './modules/auth/repositories/profile-writer.js';
import { createRegistrationService } from './modules/auth/services/registration-service.js';
import type { RegistrationDiagnostic } from './modules/auth/support/registration-diagnostic.js';
import { readChallengeKey } from './modules/auth/support/challenge-code.js';
import { createFarazSmsProvider } from './modules/sms/faraz-sms-provider.js';
import { createPendingContactService } from './modules/auth/services/pending-contact.js';
import { createEmailVerification, type EmailVerificationDiagnostic } from './modules/auth/services/email-verification.js';
import { createResendEmailProvider, type ResendDiagnostic } from './modules/email/resend-email-provider.js';
import { createRecoveryService, type RecoveryDiagnostic } from './modules/auth/services/recovery-service.js';
import { createGoogleProvider, createGoogleService, type GoogleProvider } from './modules/auth/services/google-service.js';

// Also protect direct server.js launches after module loading; bootstrap is the recommended entry point.
installFatalErrorMonitor();
const config = readAppConfig();
const lifetimes = readTokenLifetimes();
// Diagnostics contain fixed labels only; no submitted values, secrets or provider responses.
const registrationDiagnostic: RegistrationDiagnostic | undefined = config.nodeEnv !== 'production'
  ? (stage, detail) => console.warn(`Registration diagnostic: ${stage} / ${detail}`) : undefined;
const recoveryDiagnostic: RecoveryDiagnostic | undefined = config.nodeEnv !== 'production'
  ? (stage, detail) => console.warn(`Recovery diagnostic: ${stage} / ${detail}`) : undefined;
const googleDiagnostic = config.nodeEnv !== 'production'
  ? (stage: string, detail?: string, status?: number, endpoint?: string) => console.warn(`Google login diagnostic: ${stage}${detail ? ` / ${detail}` : ''}${status === undefined ? '' : ` / HTTP ${status}`}${endpoint ? ` / ${endpoint}` : ''}`) : undefined;

const encoded = process.env.RATE_LIMIT_HMAC_SECRET;
if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('Invalid RATE_LIMIT_HMAC_SECRET.');
const key = Buffer.from(encoded, 'base64');
if (key.length < 32 || key.toString('base64') !== encoded) throw new Error('Invalid RATE_LIMIT_HMAC_SECRET.');
const otpKey = readChallengeKey(process.env.OTP_HMAC_SECRET);
if (key.equals(otpKey)) throw new Error('Rate limit and OTP keys must be independent.');
const frontend = process.env.FRONTEND_URL ?? '';
if (!config.origins.includes(frontend)) throw new Error('FRONTEND_URL must match an allowed origin.');
const backend = new URL(process.env.BACKEND_URL ?? '');
if (backend.username || backend.password || backend.origin !== backend.href.replace(/\/$/, '') ||
    (backend.protocol !== 'https:' && !(config.nodeEnv !== 'production' && backend.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(backend.hostname)))) throw new Error('Invalid BACKEND_URL.');
const callback = new URL('/api/v1/auth/google/callback', backend).href;
if (process.env.GOOGLE_CALLBACK_URL !== callback) throw new Error('GOOGLE_CALLBACK_URL must match BACKEND_URL and the fixed callback path.');
const clientId = process.env.GOOGLE_CLIENT_ID ?? '';
const clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? '';
if (!clientId || !clientSecret) throw new Error('Google OAuth configuration missing.');

// Discovery is deferred to Google requests, and a failed network request can be retried.
let discovery: Promise<GoogleProvider> | undefined;
const provider = (): Promise<GoogleProvider> => {
  if (!discovery) discovery = createGoogleProvider(clientId, clientSecret, callback).catch(error => { discovery = undefined; throw error; });
  return discovery;
};
const googleProvider: GoogleProvider = {
  async authorization(...args) { return (await provider()).authorization(...args); },
  async exchange(...args) { return (await provider()).exchange(...args); }
};
const accessTokens = createAccessTokens(process.env.JWT_ACCESS_SECRET, lifetimes.accessSeconds);
const jwtKey = Buffer.from(process.env.JWT_ACCESS_SECRET!, 'base64');
if (jwtKey.equals(otpKey) || jwtKey.equals(key)) throw new Error('JWT, OTP and rate limit keys must be independent.');
const { pool } = createDatabase();
const passwordAuth = await createPasswordAuth(pool, key, accessTokens, lifetimes);
const avatarPhotos = createAvatarPhotos(pool, key);
const authorization = createAuthorization(createPrincipalResolver(pool, accessTokens), config.nodeEnv === 'production', createAdminPermissionCheck(pool));
const sms = createFarazSmsProvider();
const resendDiagnostic: ResendDiagnostic | undefined = config.nodeEnv !== 'production'
  ? (name, status, detail) => console.warn(`Resend diagnostic: ${name}${status === undefined ? '' : ` / HTTP ${status}`}${detail ? ` / ${detail}` : ''}`) : undefined;
const email = createResendEmailProvider(process.env, undefined, resendDiagnostic);
const registration = createRegistrationService(pool, sms, otpKey, key, registrationDiagnostic, lifetimes);
const emailDiagnostic: EmailVerificationDiagnostic | undefined = config.nodeEnv !== 'production'
  ? event => console.warn(`Email verification diagnostic: ${event}`) : undefined;
const emailVerification = createEmailVerification(pool, email, otpKey, key, emailDiagnostic);
const pendingContacts = createPendingContactService(pool, email, sms, otpKey, key);
const recovery = createRecoveryService(pool, sms, email, otpKey, key, recoveryDiagnostic);
const google = { service: createGoogleService(pool, key, googleProvider, callback, googleDiagnostic, lifetimes), frontendOrigin: frontend, diagnostic: googleDiagnostic };
const purgePending = () => {
  const now = new Date();
  void pool.execute('DELETE FROM google_pending_registrations WHERE expires_at < ?', [now]).catch(error => errorLogger.background('google_pending_cleanup',error));
  void pool.execute('DELETE FROM pending_contacts WHERE expires_at < ?', [now]).catch(error => errorLogger.background('pending_contacts_cleanup',error));
};
purgePending();
setInterval(purgePending, 10 * 60_000).unref();
const articleDelete=createArticleDeleteService(pool);
let articleCleanupRunning=false;
const runArticleCleanup=()=>{if(articleCleanupRunning)return;articleCleanupRunning=true;void articleDelete.processPending().catch(error=>errorLogger.background('article_media_cleanup',error)).finally(()=>{articleCleanupRunning=false})};
runArticleCleanup();const articleCleanupTimer=setInterval(runArticleCleanup,60_000);articleCleanupTimer.unref();
createApp(config.origins, { articleDelete, articleReview:createArticleReviewService(pool), articleMedia:createArticleMediaService(pool), articleCreate:createArticleCreateService(pool,key), articleLookup:createArticleLookupService(pool), commentRateKey:key, notifications: createNotificationService(pool), podcastOwner: createPodcastOwnerService(pool), podcastPublicMediaPool: pool, podcastList: createPodcastListService(pool), podcastUpload: createPodcastUploadService(pool, key), administrationUsers: createAdministrationUsers(pool, avatarPhotos), adminWalletHistory: createDemoWallet(pool), demoWallet: isDemoWalletEnabled(config.nodeEnv, process.env.DEMO_WALLET_ENABLED) ? createDemoWallet(pool) : undefined, sessionMetadata: createSessionMetadataWriter(pool), passwordChange: createPasswordChange(pool, key, lifetimes), sessionManagement: createSessionManagement(pool), avatarPhotos, profileWriter: createProfileWriter(pool), accessManagement: createAccessManagement(pool), authorization, pendingContacts, accessTokens, registrationDiagnostic, secureCookies: config.nodeEnv === 'production', passwordAuth, registration, emailVerification, recovery, google }).listen(config.port, '0.0.0.0', () => {
  console.log(`MetaLearn API liveness listening on port ${config.port}`);
});
