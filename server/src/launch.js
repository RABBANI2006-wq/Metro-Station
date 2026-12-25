// One-click start: creates .env, starts a database if none is configured, runs the app and opens the browser.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const envFile = path.join(root, '.env');

if (!fs.existsSync(envFile)) {
  fs.writeFileSync(envFile, [
    '# Created on first start. Keep this file private.',
    '# Leave MONGO_URI empty to use the built-in local database, or paste a MongoDB Atlas string.',
    'MONGO_URI=',
    `JWT_SECRET=${randomBytes(32).toString('hex')}`,
    'PORT=5000',
    'ADMIN_EMAIL=admin@example.com',
    `ADMIN_PASSWORD=Metro-${randomBytes(6).toString('hex')}`,
    '',
  ].join('\n'));
  console.log('Created .env with a new secret and admin password.');
}
process.loadEnvFile(envFile);

let database;
let mongoUri = process.env.MONGO_URI;
if (!mongoUri) {
  process.env.MONGOMS_DOWNLOAD_DIR ??= path.join(root, 'mongodb-bin');
  process.env.MONGOMS_VERSION ??= '8.0.4'; // long-term-support release
  const { MongoMemoryServer } = await import('mongodb-memory-server-core');
  const dbPath = path.join(root, 'data');
  fs.mkdirSync(dbPath, { recursive: true });
  console.log('Starting the local database. The first run downloads MongoDB (several hundred MB), so please wait...');
  database = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } });
  mongoUri = database.getUri('metro');
}

const { startServer } = await import('./server.js');
const app = await startServer({
  mongoUri, jwtSecret: process.env.JWT_SECRET, port: Number(process.env.PORT || 5000),
  adminEmail: process.env.ADMIN_EMAIL, adminPassword: process.env.ADMIN_PASSWORD,
});
const url = `http://localhost:${app.port}`;
console.log(`\nMetro Station is running at ${url}\nAdmin sign-in: ${process.env.ADMIN_EMAIL} / see ADMIN_PASSWORD in the .env file\nPress Ctrl+C to stop.`);

if (!process.env.NO_OPEN) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore' }).on('error', () => {});
}

const shutdown = async () => {
  await app.stop();
  await database?.stop({ doCleanup: false }); // keep the data for next time
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
