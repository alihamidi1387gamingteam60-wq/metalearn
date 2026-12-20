import 'dotenv/config';
import { createApp } from './app.js';
import { readAppConfig } from './config/env.js';
import { createDatabase } from './database/connection.js';
import { createPasswordAuth } from './modules/auth/password-login.js';

const config = readAppConfig();
let passwordAuth;
if (process.env.AUTH_PASSWORD_ENABLED === 'true') {
  const encoded = process.env.RATE_LIMIT_HMAC_SECRET;
  if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('Invalid RATE_LIMIT_HMAC_SECRET.');
  const key = Buffer.from(encoded, 'base64');
  if (key.length < 32 || key.toString('base64') !== encoded) throw new Error('Invalid RATE_LIMIT_HMAC_SECRET.');
  passwordAuth = await createPasswordAuth(createDatabase().pool, key);
}
createApp(config.origins, { secureCookies: config.nodeEnv === 'production', passwordAuth }).listen(config.port, '0.0.0.0', () => {
  console.log(`MetaLearn API liveness listening on port ${config.port}`);
});
