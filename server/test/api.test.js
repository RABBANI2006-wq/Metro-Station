// Integration tests against a REAL MongoDB and a real HTTP + Socket.IO server.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { io as connect } from 'socket.io-client';
import { startServer } from '../src/server.js';

const mongoUri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/metro_test';
let server, base, adminToken, token, ticket;

const call = async (path, { method = 'GET', body, auth } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(auth && { authorization: `Bearer ${auth}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};
const passenger = { name: 'Asha Rao', email: 'asha@example.com', phone: '9876543210', password: 'Metro@2026' };

before(async () => {
  await mongoose.connect(mongoUri);
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server = await startServer({ mongoUri, jwtSecret: 'test-secret-0123456789', port: 0, intervalMs: 100, adminEmail: 'admin@example.com', adminPassword: 'Admin@12345' });
  base = `http://127.0.0.1:${server.port}`;
  adminToken = (await call('/api/auth/login', { method: 'POST', body: { email: 'admin@example.com', password: 'Admin@12345' } })).body.token;
});
after(() => server.stop());

test('health reports database connected', async () => {
  assert.deepEqual((await call('/api/health')).body, { ok: true, db: true });
});

test('register validates, refuses duplicates and ignores role', async () => {
  const bad = await call('/api/auth/register', { method: 'POST', body: { name: '1', email: 'x', phone: '1', password: 'a' } });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.body.fields), ['name', 'email', 'phone', 'password']);
  const ok = await call('/api/auth/register', { method: 'POST', body: { ...passenger, role: 'admin' } });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.user.role, 'passenger');
  token = ok.body.token;
  assert.equal((await call('/api/auth/register', { method: 'POST', body: passenger })).status, 409);
});

test('login rejects wrong password and injection objects', async () => {
  assert.equal((await call('/api/auth/login', { method: 'POST', body: { email: passenger.email, password: 'no' } })).status, 401);
  assert.equal((await call('/api/auth/login', { method: 'POST', body: { email: { $ne: null }, password: { $ne: null } } })).status, 401);
});

test('booking needs sign-in and the server sets the fare', async () => {
  assert.equal((await call('/api/tickets', { method: 'POST', body: {} })).status, 401);
  const res = await call('/api/tickets', { method: 'POST', auth: token, body: { from: 'S01', to: 'S02', passengers: 2, fare: 0 } });
  assert.equal(res.status, 201);
  assert.equal(res.body.fare, 22);
  ticket = res.body;
});

test('gate lets a ticket through exactly once', async () => {
  assert.equal((await call('/api/admin/gate', { method: 'POST', auth: token, body: { code: ticket.code } })).status, 403);
  const results = await Promise.all([1, 2, 3].map(() => call('/api/admin/gate', { method: 'POST', auth: adminToken, body: { code: ticket.code } })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409]);
});

test('users cannot cancel other people\'s tickets', async () => {
  const mine = (await call('/api/tickets', { method: 'POST', auth: token, body: { from: 'S02', to: 'S03', passengers: 1 } })).body;
  assert.equal((await call(`/api/tickets/${mine._id}/cancel`, { method: 'PATCH', auth: adminToken })).status, 404);
  assert.equal((await call(`/api/tickets/${mine._id}/cancel`, { method: 'PATCH', auth: token })).body.status, 'cancelled');
  assert.equal((await call('/api/tickets/garbage/cancel', { method: 'PATCH', auth: token })).status, 404);
});

test('complaint workflow', async () => {
  const c = await call('/api/complaints', { method: 'POST', auth: token, body: { station: 'S05', message: 'The platform light is broken.' } });
  assert.equal(c.status, 201);
  assert.equal((await call(`/api/admin/complaints/${c.body._id}`, { method: 'PATCH', auth: adminToken })).body.status, 'resolved');
});

test('live data and announcements arrive over the socket; history is stored', async () => {
  const socket = connect(base, { transports: ['websocket'] });
  const next = (event, match = () => true) => new Promise((resolve) => {
    const on = (data) => { if (match(data)) { socket.off(event, on); resolve(data); } };
    socket.on(event, on);
  });
  const snap = await next('live');
  assert.equal(snap.stations.length, 83);
  const heard = next('alert', (a) => a.level === 'announcement');
  await call('/api/admin/announce', { method: 'POST', auth: adminToken, body: { message: 'Platform 2 is closed today.' } });
  assert.equal((await heard).message, 'Platform 2 is closed today.');
  socket.close();
  await new Promise((r) => setTimeout(r, 300));
  assert.ok((await call('/api/history/S05')).body.length > 0);
});

test('chat, forecast, fare and 404 endpoints', async () => {
  assert.match((await call('/api/chat', { method: 'POST', body: { message: 'is it crowded' } })).body.message, /capacity/);
  assert.equal((await call('/api/chat', { method: 'POST', body: { message: '' } })).status, 400);
  assert.equal((await call('/api/forecast?hour=8')).body.hours.length, 8);
  assert.equal((await call('/api/forecast?hour=40')).status, 400);
  assert.equal((await call('/api/fare?from=S01&to=S01')).status, 400);
  assert.equal((await call('/api/nothing')).status, 404);
});
