import http from 'node:http';
import { startServer } from './server.js';

const { MONGO_URI, JWT_SECRET, PORT = 5000, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

// If startup fails, stay up and say which setting to fix. Never include error text: it can hold the database password.
function explain(problem) {
  console.error(problem);
  http.createServer((_req, res) => {
    res.writeHead(503, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: false, problem }));
  }).listen(Number(PORT));
}

function reason(error) {
  const text = `${error.name} ${error.message}`;
  if (/auth/i.test(text)) return 'Database sign-in failed: check the username and password in MONGO_URI.';
  if (/scheme|URI|parse|ENOTFOUND|querySrv/i.test(text)) return 'MONGO_URI is not a valid connection string.';
  if (/ServerSelection|ECONNREFUSED|timed out/i.test(text)) return 'Cannot reach the database: allow 0.0.0.0/0 in Atlas Network Access and check the cluster is running.';
  return 'Startup failed: check the runtime logs.';
}

if (!MONGO_URI) explain('MONGO_URI is not set.');
else if (!JWT_SECRET || JWT_SECRET.length < 16) explain('JWT_SECRET is missing or shorter than 16 characters.');
else {
  try {
    const app = await startServer({ mongoUri: MONGO_URI, jwtSecret: JWT_SECRET, port: Number(PORT), adminEmail: ADMIN_EMAIL, adminPassword: ADMIN_PASSWORD });
    console.log(`Metro Station running on http://localhost:${app.port}`);
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => app.stop().then(() => process.exit(0)));
  } catch (error) {
    console.error(error.name);
    explain(reason(error));
  }
}
