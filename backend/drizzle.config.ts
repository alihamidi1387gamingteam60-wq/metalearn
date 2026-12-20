import { defineConfig } from 'drizzle-kit';

// Generation is offline. Migrations require separately configured credentials.
export default defineConfig({
  dialect: 'mysql',
  schema: './src/database/schema/*.ts',
  out: './drizzle'
});
