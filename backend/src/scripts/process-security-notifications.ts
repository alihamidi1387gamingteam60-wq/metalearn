import 'dotenv/config';
import { createDatabase } from '../database/connection.js';
import { createFarazSecurityNoticeProvider } from '../modules/sms/faraz-security-notice.js';
import { processSecurityNotification } from '../modules/notifications/security-worker.js';

if (process.env.SECURITY_NOTIFICATIONS_WORKER_ENABLED !== 'true') throw new Error('Security notification worker is disabled.');
const provider = createFarazSecurityNoticeProvider();
const { pool } = createDatabase();
try {
  const counts = { accepted: 0, retry: 0, failed: 0, needs_review: 0, lost_lease: 0 };
  for (let i = 0; i < 20; i += 1) {
    const result = await processSecurityNotification(pool, provider);
    if (result === 'empty') break;
    counts[result] += 1;
  }
  // Aggregate counts only; do not log phone numbers, messages or provider responses.
  console.log('Security notification batch processed:', counts);
} finally { await pool.end(); }
