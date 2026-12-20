import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { and, eq, isNotNull } from 'drizzle-orm';
import { createDatabase } from '../database/connection.js';
import { platformOwner, userContacts, userRoleAssignments, users } from '../database/schema/auth.js';

// Bootstrap only promotes an already active, contact-verified account. It does
// not create credentials, verify a contact, or grant ownership via a public API.
if (!stdin.isTTY || !stdout.isTTY) throw new Error('Owner bootstrap requires an interactive local terminal.');
const prompt = createInterface({ input: stdin, output: stdout });
let userId = '';
try {
  userId = (await prompt.question('Existing active, verified user ID: ')).trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    throw new Error('A valid user ID is required.');
  }
  if ((await prompt.question('Type CREATE OWNER to confirm: ')).trim() !== 'CREATE OWNER') {
    throw new Error('Owner bootstrap cancelled.');
  }
} finally {
  prompt.close();
}

const { db, pool } = createDatabase();
try {
  await db.transaction(async tx => {
    const [user] = await tx.select({ id: users.id, status: users.accountStatus }).from(users).where(eq(users.id, userId)).limit(1).for('update');
    if (!user || user.status !== 'active') throw new Error('An active account is required.');
    const [contact] = await tx.select({ id: userContacts.id }).from(userContacts)
      .where(and(eq(userContacts.userId, userId), isNotNull(userContacts.verifiedAt))).limit(1).for('update');
    if (!contact) throw new Error('At least one verified contact is required.');
    const [existingOwner] = await tx.select({ userId: platformOwner.userId }).from(platformOwner).where(eq(platformOwner.singleton, 1)).limit(1).for('update');
    if (existingOwner) throw new Error('A primary owner already exists.');
    // The singleton PK and CHECK constraint prevent competing initializations.
    await tx.insert(platformOwner).values({ singleton: 1, userId });
    await tx.insert(userRoleAssignments).values({ userId, roleId: 'owner' }).onDuplicateKeyUpdate({ set: { roleId: 'owner' } });
  });
  console.log('Primary owner initialized.');
} finally {
  await pool.end();
}
