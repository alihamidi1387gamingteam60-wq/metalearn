import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

const { DB_HOST, DB_PORT, DB_NAME, DB_MIGRATION_USER, DB_MIGRATION_PASSWORD, NODE_ENV } = process.env;
const port = Number(DB_PORT);
if (!DB_HOST || !DB_NAME || !DB_MIGRATION_USER || DB_MIGRATION_PASSWORD === undefined || !Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('Migration database configuration is incomplete.');
}
if (NODE_ENV === 'production' && (DB_MIGRATION_USER === 'root' || !DB_MIGRATION_PASSWORD)) {
  throw new Error('Production migrations require a dedicated account with a password.');
}
export default defineConfig({
  dialect: 'mysql', schema: './src/database/schema/*.ts', out: './drizzle',
  dbCredentials: { host: DB_HOST, port, database: DB_NAME, user: DB_MIGRATION_USER, password: DB_MIGRATION_PASSWORD }
});
