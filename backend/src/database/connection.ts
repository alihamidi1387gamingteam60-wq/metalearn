import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { readDatabaseConfig } from '../config/env.js';

/** Callers own the pool and must close it. No connection is opened on import. */
export function createDatabase() {
  const pool = mysql.createPool({ ...readDatabaseConfig(), timezone: 'Z', connectionLimit: 10 });
  return { db: drizzle(pool), pool };
}
