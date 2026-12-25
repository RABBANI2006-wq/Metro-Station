import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { User, Reading } from './models.js';
import { createSimulator } from '../../shared/simulator.js';

export async function startServer({ mongoUri, jwtSecret, port = 5000, intervalMs = 2000, adminEmail, adminPassword, authLimit } = {}) {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 8000 });
  await User.init(); // make sure the unique email index exists before accepting sign-ups

  if (adminEmail && adminPassword) {
    const email = adminEmail.toLowerCase();
    if (!(await User.exists({ email }))) {
      await User.create({ name: 'Station Admin', email, phone: '9000000000', role: 'admin', passwordHash: await bcrypt.hash(adminPassword, 10) });
    }
  }

  const step = createSimulator();
  let snapshot = step();
  let io;
  const clientDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  const app = createApp({ jwtSecret, authLimit, clientDir, live: () => snapshot, broadcast: (a) => io.emit('alert', a) });
  const server = http.createServer(app);
  io = new Server(server, { cors: process.env.CLIENT_ORIGIN ? { origin: process.env.CLIENT_ORIGIN } : undefined });
  io.on('connection', (socket) => socket.emit('live', snapshot));

  let ticks = 0;
  const timer = setInterval(() => {
    snapshot = step();
    io.emit('live', snapshot);
    snapshot.alerts.forEach((a) => io.emit('alert', a));
    if (ticks++ % 15 === 0) {
      Reading.insertMany(snapshot.stations.map((s) => ({ at: snapshot.at, station: s.code, occupancy: s.occupancy })))
        .catch((e) => console.error('history write failed:', e.message));
    }
  }, intervalMs);

  await new Promise((resolve, reject) => server.once('error', reject).listen(port, resolve));
  return {
    port: server.address().port,
    async stop() {
      clearInterval(timer);
      await io.close();
      await mongoose.disconnect();
    },
  };
}
