import { PrismaPg } from '@prisma/adapter-pg';
import prismaClient from '@prisma/client';
import pg from 'pg';
import { config } from '../config.js';

// When many farmers come together a request waits for its turn instead of failing.
// The waits stay under 20 seconds, which is when the phone stops waiting and tries again later.
export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 20, connectionTimeoutMillis: 15_000 });
// A broken connection must fail one request, not stop the whole server. The pool opens a new one by itself.
pool.on('connect', (client) => client.on('error', (error) => console.error('Database connection lost:', error.message)));

export const db = new prismaClient.PrismaClient({
  adapter: new PrismaPg(pool, { disposeExternalPool: true }),
  transactionOptions: { maxWait: 15_000, timeout: 15_000 },
});
