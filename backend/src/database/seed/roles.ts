import 'dotenv/config';
import { createDatabase } from '../connection.js';
import { roles } from '../schema/auth.js';

const roleIds = ['user', 'teacher', 'admin', 'owner'];
const { db, pool } = createDatabase();
try {
  for (const role of roleIds) {
    await db.insert(roles).values({ id: role }).onDuplicateKeyUpdate({ set: { id: role } });
  }
  console.log('Role reference data is present.');
} finally {
  await pool.end();
}
