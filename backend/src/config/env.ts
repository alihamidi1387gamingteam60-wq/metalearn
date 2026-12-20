import Joi from 'joi';

const appSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().integer().min(1).max(65535).default(4000),
  CORS_ORIGINS: Joi.string().required()
}).unknown(true);

export function readAppConfig(env: NodeJS.ProcessEnv = process.env) {
  const { error, value } = appSchema.validate(env, { abortEarly: false, convert: true });
  if (error) throw new Error('Invalid application configuration: check NODE_ENV, PORT and CORS_ORIGINS.');
  const origins = String(value.CORS_ORIGINS).split(',').map(origin => origin.trim()).filter(Boolean);
  if (origins.length === 0 || origins.some(origin => {
    try {
      const url = new URL(origin);
      return url.origin !== origin || (url.protocol !== 'https:' && !(value.NODE_ENV !== 'production' && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)));
    } catch { return true; }
  })) throw new Error('CORS_ORIGINS must contain explicit valid origins; production requires HTTPS.');
  return { nodeEnv: value.NODE_ENV as 'development' | 'test' | 'production', port: value.PORT as number, origins };
}

const dbSchema = Joi.object({
  DB_HOST: Joi.string().required(), DB_PORT: Joi.number().port().required(), DB_NAME: Joi.string().required(),
  DB_USER: Joi.string().required(), DB_PASSWORD: Joi.string().allow('').required()
}).unknown(true);

export function readDatabaseConfig(env: NodeJS.ProcessEnv = process.env) {
  const { error, value } = dbSchema.validate(env, { abortEarly: false, convert: true });
  if (error) throw new Error('Invalid database configuration: check DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD.');
  if (env.NODE_ENV === 'production' && (value.DB_USER === 'root' || !value.DB_PASSWORD)) {
    throw new Error('Production database must use a non-root account with a password.');
  }
  return { host: value.DB_HOST as string, port: value.DB_PORT as number, database: value.DB_NAME as string, user: value.DB_USER as string, password: value.DB_PASSWORD as string };
}

/** Migration account may have an explicitly empty password only outside production. */
export function readMigrationDatabaseConfig(env: NodeJS.ProcessEnv = process.env) {
  const host = env.DB_HOST, database = env.DB_NAME, user = env.DB_MIGRATION_USER, password = env.DB_MIGRATION_PASSWORD;
  const port = Number(env.DB_PORT);
  if (!host || !database || !user || password === undefined || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Migration database configuration is incomplete.');
  }
  if (env.NODE_ENV === 'production' && (user.toLowerCase() === 'root' || !password)) {
    throw new Error('Production migrations require a dedicated account with a password.');
  }
  return { host, port, database, user, password };
}
