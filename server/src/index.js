import { startServer } from './server.js';

const { MONGO_URI = 'mongodb://127.0.0.1:27017/metro', JWT_SECRET, PORT = 5000, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!JWT_SECRET || JWT_SECRET.length < 16) {
  console.error('Set JWT_SECRET (16+ characters). See .env.example');
  process.exit(1);
}
const app = await startServer({ mongoUri: MONGO_URI, jwtSecret: JWT_SECRET, port: Number(PORT), adminEmail: ADMIN_EMAIL, adminPassword: ADMIN_PASSWORD });
console.log(`Metro Station running on http://localhost:${app.port}`);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => app.stop().then(() => process.exit(0)));
