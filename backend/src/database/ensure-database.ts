import mysql from 'mysql2/promise';
import type { Connection, RowDataPacket } from 'mysql2/promise';

/** Create a missing schema without dropping or replacing an existing one. */
export async function ensureDatabase(connection: Connection, database: string): Promise<void> {
  if (!/^[A-Za-z0-9_$-]{1,64}$/.test(database)) throw new Error('Invalid database name.');
  const [rows] = await connection.execute<RowDataPacket[]>(
    'SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?', [database]
  );
  if (rows.length === 0) {
    // MySQL identifiers cannot be bound as values; escapeId quotes the identifier safely.
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${mysql.escapeId(database)} CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
  }
  await connection.query(`USE ${mysql.escapeId(database)}`);
}
