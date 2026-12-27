import { app } from './app.js';
import { config } from './config.js';
import { db } from './lib/db.js';

const server = app.listen(config.port, () => console.log(`Hishob API is running on http://localhost:${config.port}/api`));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => db.$disconnect().then(() => process.exit(0))));
}
