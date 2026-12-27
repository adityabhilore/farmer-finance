import { PrismaPg } from '@prisma/adapter-pg';
import prismaClient from '@prisma/client';
import { config } from '../config.js';

export const db = new prismaClient.PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl, connectionTimeoutMillis: 5000 }),
});
