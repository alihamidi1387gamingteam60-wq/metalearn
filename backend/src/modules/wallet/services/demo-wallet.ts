import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';

export interface DemoEntry { id: string; amount: number; balanceAfter: number; createdAt: Date }
export type TopUpResult = { status: 'ok'; entry: DemoEntry; replayed: boolean } | { status: 'unauthorized' } | { status: 'conflict' } | { status: 'limit' };
export interface DemoWallet {
  read(userId: string, before: string | null, limit: number): Promise<{ balance: number; entries: DemoEntry[]; nextCursor: string | null }>;
  topUp(userId: string, sessionId: string, requestId: string, amount: number): Promise<TopUpResult>;
}
interface EntryRow extends RowDataPacket { id: string; amount: number; balanceAfter: string; createdAt: Date }
interface CountRow extends RowDataPacket { balance: string }
const MAX_BALANCE = 9_000_000_000_000n;
const entry = (r: EntryRow): DemoEntry => ({ id: r.id, amount: r.amount, balanceAfter: Number(r.balanceAfter), createdAt: r.createdAt });

/** Read through the supplied connection, allowing authorization and reads to share a transaction. */
export async function readWalletHistory(db:Pool|PoolConnection,userId:string,before:string|null,limit:number) {
  const [balances] = await db.execute<CountRow[]>('SELECT CAST(COALESCE(SUM(amount_toman), 0) AS CHAR) AS balance FROM demo_wallet_entries WHERE user_id=?', [userId]);
  const [rows] = await db.query<EntryRow[]>('SELECT CAST(id AS CHAR) AS id, amount_toman AS amount, CAST(balance_after_toman AS CHAR) AS balanceAfter, created_at AS createdAt FROM demo_wallet_entries WHERE user_id=? AND (? IS NULL OR id < ?) ORDER BY id DESC LIMIT ?', [userId, before, before, limit + 1]);
  const page=rows.slice(0,limit);
  return {balance:Number(balances[0].balance),entries:page.map(entry),nextCursor:rows.length>limit?page[page.length-1].id:null};
}

/** Sandbox credits are isolated in demo_wallet_entries and are never real funds. */
export function createDemoWallet(pool: Pool): DemoWallet {
  return {
    async read(userId, before, limit) { return readWalletHistory(pool,userId,before,limit); },
    async topUp(userId, sessionId, requestId, amount) {
      // The server validates independently of the controller; values are whole toman only.
      if (!Number.isSafeInteger(amount) || amount < 10_000 || amount > 10_000_000 || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) return { status: 'conflict' };
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        try {
          // Lock the user row first, including for first-time users, and recheck the acting session at write time.
          const [active] = await conn.execute<RowDataPacket[]>("SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id WHERE u.id=? AND u.account_status='active' AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) FOR UPDATE", [userId, sessionId]);
          if (!active.length) { await conn.rollback(); return { status: 'unauthorized' }; }
          const [existing] = await conn.execute<EntryRow[]>('SELECT CAST(id AS CHAR) AS id, amount_toman AS amount, CAST(balance_after_toman AS CHAR) AS balanceAfter, created_at AS createdAt FROM demo_wallet_entries WHERE user_id=? AND request_id=?', [userId, requestId]);
          if (existing.length) {
            if (existing[0].amount !== amount) { await conn.rollback(); return { status: 'conflict' }; }
            await conn.commit(); return { status: 'ok', entry: entry(existing[0]), replayed: true };
          }
          const [sums] = await conn.execute<CountRow[]>('SELECT CAST(COALESCE(SUM(amount_toman), 0) AS CHAR) AS balance FROM demo_wallet_entries WHERE user_id=?', [userId]);
          const total = BigInt(sums[0].balance) + BigInt(amount);
          if (total > MAX_BALANCE) { await conn.rollback(); return { status: 'limit' }; }
          await conn.execute('INSERT INTO demo_wallet_entries (user_id, request_id, amount_toman, balance_after_toman, created_at) VALUES (?, ?, ?, ?, UTC_TIMESTAMP(3))', [userId, requestId, amount, total.toString()]);
          const [rows] = await conn.execute<EntryRow[]>('SELECT CAST(id AS CHAR) AS id, amount_toman AS amount, CAST(balance_after_toman AS CHAR) AS balanceAfter, created_at AS createdAt FROM demo_wallet_entries WHERE user_id=? AND request_id=?', [userId, requestId]);
          if (rows.length !== 1) throw new Error('Demo wallet write failed');
          await conn.commit(); return { status: 'ok', entry: entry(rows[0]), replayed: false };
        } catch (error) { await conn.rollback(); throw error; }
      } finally { conn.release(); }
    }
  };
}
