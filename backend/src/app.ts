import {createArticleDeleteRoutes} from './modules/cms/content/articles/routes/article-delete-routes.js';
import type {ArticleDeleteService} from './modules/cms/content/articles/services/article-delete-service.js';
import {createArticleReviewRoutes} from './modules/cms/content/articles/routes/article-review-routes.js';
import type {ArticleReviewService} from './modules/cms/content/articles/services/article-review-service.js';
import {createArticleMediaRoutes} from './modules/cms/content/articles/routes/article-media-routes.js';
import type {ArticleMediaService} from './modules/cms/content/articles/services/article-media-service.js';
import {createArticleCreateRoutes} from './modules/cms/content/articles/routes/article-create-routes.js';
import type {ArticleCreateService} from './modules/cms/content/articles/services/article-create-service.js';
import {createArticleLookupRoutes} from './modules/cms/content/articles/routes/article-lookup-routes.js';
import type {ArticleLookupService} from './modules/cms/content/articles/services/article-lookup-service.js';
import {createPublicPodcastCommentRoutes,createAdminPodcastCommentRoutes} from './modules/comments/routes/podcast-comment-routes.js';
import {createNotificationRoutes} from './modules/notifications/routes/notification-routes.js';
import type {NotificationService} from './modules/notifications/services/notification-service.js';
import { createPodcastOwnerRoutes } from './modules/cms/content/podcasts/routes/podcast-owner-routes.js';
import type { PodcastOwnerService } from './modules/cms/content/podcasts/services/podcast-owner-service.js';
import { createPodcastPublicListRoutes } from './modules/cms/content/podcasts/routes/podcast-public-list-routes.js';
import { createPodcastPublicMediaRoutes } from './modules/cms/content/podcasts/routes/podcast-public-media-routes.js';
import type { Pool } from 'mysql2/promise';
import { createPodcastUploadRoutes } from './modules/cms/content/podcasts/routes/podcast-upload-routes.js';
import type { PodcastUploadService } from './modules/cms/content/podcasts/services/podcast-upload-service.js';
import { createPodcastListRoutes } from './modules/cms/content/podcasts/routes/podcast-list-routes.js';
import type { PodcastListService } from './modules/cms/content/podcasts/services/podcast-list-service.js';
import { createAdministrationUserRoutes } from './modules/administration/routes/users-routes.js';
import type { AdministrationUsers } from './modules/administration/services/users-service.js';
import express from 'express';
import { createWalletRoutes } from './modules/wallet/routes/wallet-routes.js';
import type { DemoWallet } from './modules/wallet/services/demo-wallet.js';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { createCsrfRouter } from './modules/security/csrf.js';
import type { SessionMetadataWriter } from './modules/auth/repositories/session-metadata.js';
import { createPasswordChangeRoutes } from './modules/auth/routes/password-change-routes.js';
import type { PasswordChange } from './modules/auth/services/password-change.js';
import { createPasswordRoutes } from './modules/auth/routes/password-routes.js';
import type { PasswordAuth } from './modules/auth/services/password-login.js';
import { createRegistrationRoutes } from './modules/auth/routes/registration-routes.js';
import type { RegistrationService } from './modules/auth/services/registration-service.js';
import type { RegistrationDiagnostic } from './modules/auth/support/registration-diagnostic.js';
import { createSessionManagementRoutes } from './modules/auth/routes/session-management-routes.js';
import type { SessionManagement } from './modules/auth/services/session-management.js';
import { createPendingContactRoutes } from './modules/auth/routes/pending-contact-routes.js';
import type { PendingContactService } from './modules/auth/services/pending-contact.js';
import { createEmailRoutes } from './modules/auth/routes/email-routes.js';
import type { EmailVerification } from './modules/auth/services/email-verification.js';
import { createRecoveryRoutes } from './modules/auth/routes/recovery-routes.js';
import type { RecoveryService } from './modules/auth/services/recovery-service.js';
import { createGoogleRoutes } from './modules/auth/routes/google-routes.js';
import type { GoogleDiagnostic, GoogleService } from './modules/auth/services/google-service.js';
import type { Authorization } from './modules/authorization/middleware/authorization.js';
import { createAccessRoutes } from './modules/authorization/routes/access-routes.js';
import type { AccessManagement } from './modules/authorization/services/access-management.js';
import type { AccessTokens } from './modules/auth/support/access-token.js';
import { createProfileRoutes } from './modules/auth/routes/profile-routes.js';
import type { ProfileWriter } from './modules/auth/repositories/profile-writer.js';
import { createAvatarPhotoRoutes } from './modules/auth/routes/avatar-photo-routes.js';
import type { AvatarPhotos } from './modules/auth/services/avatar-photo.js';
import { randomUUID } from 'node:crypto';
import type { ErrorRequestHandler } from 'express';
import {createErrorLogger,requestDiagnostics,type LogSink} from './observability/error-logger.js';

export function createApp(origins: readonly string[], options: { articleDelete?: ArticleDeleteService; articleReview?: ArticleReviewService; articleMedia?: ArticleMediaService; articleCreate?: ArticleCreateService; articleLookup?: ArticleLookupService; commentRateKey?: Buffer; logSink?: LogSink; notifications?: NotificationService; podcastOwner?: PodcastOwnerService; podcastPublicMediaPool?: Pool; podcastUpload?: PodcastUploadService; podcastList?: PodcastListService; administrationUsers?: AdministrationUsers; adminWalletHistory?: Pick<DemoWallet, 'read'>; demoWallet?: DemoWallet; sessionMetadata?: SessionMetadataWriter; passwordChange?: PasswordChange; sessionManagement?: SessionManagement; avatarPhotos?: AvatarPhotos; profileWriter?: ProfileWriter; accessManagement?: AccessManagement; authorization?: Authorization; pendingContacts?: PendingContactService; accessTokens?: AccessTokens; registrationDiagnostic?: RegistrationDiagnostic; secureCookies?: boolean; passwordAuth?: PasswordAuth; registration?: RegistrationService; emailVerification?: EmailVerification; recovery?: RecoveryService; google?: { service: GoogleService; frontendOrigin: string; diagnostic?: (stage: GoogleDiagnostic) => void } } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => { res.setHeader('X-Request-Id', randomUUID()); next(); });
  const logger=createErrorLogger(options.logSink);
  app.use(requestDiagnostics(logger));
  app.use(helmet({ strictTransportSecurity: false })); // Enable HSTS only after HTTPS deployment is verified.
  app.use(cors({ origin: (origin, callback) => callback(null, !origin || origins.includes(origin)), credentials: true }));
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());
  app.use('/api/v1/auth', createCsrfRouter(origins, options.secureCookies ?? false));
  if (options.accessManagement && !options.authorization) throw new Error('Authorization service is required.');
  if (options.accessManagement && options.authorization) {
    app.use('/api/v1/access', createCsrfRouter(origins, options.secureCookies ?? false));
    app.use('/api/v1/access', createAccessRoutes(options.authorization, options.accessManagement));
  }
  if ((options.articleDelete || options.articleReview || options.articleMedia || options.articleCreate || options.articleLookup || options.podcastOwner || options.podcastList || options.podcastUpload || options.administrationUsers) && !options.authorization) throw new Error('Authorization service is required.');
  if ((options.articleDelete || options.articleReview || options.articleMedia || options.articleCreate || options.articleLookup || options.podcastOwner || options.podcastList || options.podcastUpload || options.administrationUsers || (options.podcastPublicMediaPool && options.commentRateKey)) && options.authorization) app.use('/api/v1/admin', createCsrfRouter(origins, options.secureCookies ?? false));
  if (options.notifications && !options.authorization) throw new Error('Authorization service is required.');
  if (options.notifications && options.authorization) {
    app.use('/api/v1/notifications', createCsrfRouter(origins, options.secureCookies ?? false));
    app.use('/api/v1/notifications', createNotificationRoutes(options.authorization, options.notifications));
  }
  if (options.articleMedia) app.use('/api/v1/articles',createArticleMediaRoutes(options.articleMedia));
  if (options.articleMedia && options.authorization) app.use('/api/v1/admin/articles',createArticleMediaRoutes(options.articleMedia,options.authorization));
  if (options.articleDelete && options.authorization) app.use('/api/v1/admin/articles',createArticleDeleteRoutes(options.authorization,options.articleDelete));
  if (options.articleReview && options.authorization) app.use('/api/v1/admin/articles',createArticleReviewRoutes(options.authorization,options.articleReview));
  if (options.articleCreate && options.authorization) app.use('/api/v1/admin/articles', createArticleCreateRoutes(options.authorization, options.articleCreate));
  if (options.articleLookup && options.authorization) app.use('/api/v1/admin/articles', createArticleLookupRoutes(options.authorization, options.articleLookup));
  if (options.podcastOwner && options.authorization) app.use('/api/v1/admin/podcasts', createPodcastOwnerRoutes(options.authorization, options.podcastOwner));
  if (options.podcastUpload && options.authorization) app.use('/api/v1/admin/podcasts', createPodcastUploadRoutes(options.authorization, options.podcastUpload));
  if (options.podcastList && options.authorization) app.use('/api/v1/admin/podcasts', createPodcastListRoutes(options.authorization, options.podcastList));
  if (options.administrationUsers && options.authorization) app.use('/api/v1/admin', createAdministrationUserRoutes(options.authorization, options.administrationUsers, options.adminWalletHistory ?? options.demoWallet, options.avatarPhotos));
  if (options.demoWallet && !options.authorization) throw new Error('Authorization service is required.');
  if (options.demoWallet && options.authorization) app.use('/api/v1/auth', createWalletRoutes(options.demoWallet, options.authorization));
  if (options.avatarPhotos && !options.authorization) throw new Error('Authorization service is required.');
  if (options.avatarPhotos && options.authorization) app.use('/api/v1/auth', createAvatarPhotoRoutes(options.avatarPhotos, options.authorization));
  if (options.profileWriter && !options.authorization) throw new Error('Authorization service is required.');
  if (options.profileWriter && options.authorization) app.use('/api/v1/auth', createProfileRoutes(options.profileWriter, options.authorization));
  if (options.passwordAuth && !options.authorization) throw new Error('Authorization service is required.');
  if ((options.google || options.passwordAuth || options.registration) && !options.accessTokens) throw new Error('Access token service is required.');
  if (options.google && options.accessTokens) app.use('/api/v1/auth', createGoogleRoutes(options.google.service, options.secureCookies ?? false, options.google.frontendOrigin, options.accessTokens, options.sessionMetadata, options.google.diagnostic));
  if (options.recovery) app.use('/api/v1/auth', createRecoveryRoutes(options.recovery, options.secureCookies ?? false));
  if (options.registration && options.accessTokens) app.use('/api/v1/auth', createRegistrationRoutes(options.registration, options.secureCookies ?? false, options.accessTokens, options.registrationDiagnostic, options.sessionMetadata));
  if (options.passwordChange && (!options.authorization || !options.accessTokens)) throw new Error('Password change requires authorization and access tokens.');
  if (options.passwordChange && options.authorization && options.accessTokens) app.use('/api/v1/auth', createPasswordChangeRoutes(options.passwordChange, options.authorization, options.secureCookies ?? false, options.accessTokens, options.sessionMetadata));
  if (options.sessionManagement && !options.authorization) throw new Error('Authorization service is required.');
  if (options.sessionManagement && options.authorization) app.use('/api/v1/auth', createSessionManagementRoutes(options.sessionManagement, options.authorization));
  if (options.pendingContacts && options.authorization) app.use('/api/v1/auth', createPendingContactRoutes(options.pendingContacts, options.authorization));
  if (options.emailVerification && options.authorization) app.use('/api/v1/auth', createEmailRoutes(options.emailVerification, options.authorization));
  if (options.passwordAuth && options.accessTokens && options.authorization) {
    const auth = createPasswordRoutes(options.passwordAuth, options.secureCookies ?? false, options.accessTokens, options.authorization, options.sessionMetadata);
    app.use('/api/v1/auth', auth.router);
    app.get('/api/v1/me', options.authorization.require('profile:read'), auth.me);
  }
  if (options.podcastPublicMediaPool && options.authorization && options.commentRateKey) {
    app.use('/api/v1/comments',createCsrfRouter(origins,options.secureCookies ?? false));
    app.use('/api/v1/comments',createPublicPodcastCommentRoutes(options.podcastPublicMediaPool,options.authorization,options.commentRateKey,options.avatarPhotos));
    app.use('/api/v1/admin/comments',createAdminPodcastCommentRoutes(options.podcastPublicMediaPool,options.authorization,options.commentRateKey));
  }
  if (options.podcastPublicMediaPool) {
    app.use('/api/v1/podcasts', createPodcastPublicListRoutes(options.podcastPublicMediaPool));
    app.use('/api/v1/podcasts', createPodcastPublicMediaRoutes(options.podcastPublicMediaPool,undefined,options.avatarPhotos));
  }
  // Liveness only; it does not claim database or authentication readiness.
  app.get('/api/v1/health', (_req, res) => res.json({ data: { status: 'ok' } }));
  app.use((_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found.' } }));
  const handleError: ErrorRequestHandler = (error: unknown, req, res, _next) => {
    const badJson = error instanceof SyntaxError && 'status' in error && error.status === 400;
    const tooLarge = error instanceof Error && 'status' in error && error.status === 413;
    const status=badJson ? 400 : tooLarge ? 413 : 500;
    if(status>=500){res.locals.errorLogged=true;if(!res.headersSent)res.statusCode=status;logger.http(req,res,'http.exception',error)}
    if(res.headersSent){res.destroy();return}
    res.status(status).json({ error: { code: badJson ? 'BAD_REQUEST' : tooLarge ? 'PAYLOAD_TOO_LARGE' : 'INTERNAL_ERROR', message: badJson || tooLarge ? 'Invalid request.' : 'Internal error.' } });
  };
  app.use(handleError);
  return app;
}
