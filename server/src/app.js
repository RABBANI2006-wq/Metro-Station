import path from 'node:path';
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User, Ticket, Complaint, Reading } from './models.js';
import { ask } from './assistant.js';
import { validate, check } from '../../shared/validation.js';
import { STATIONS, planTrip } from '../../shared/metro.js';
import { evaluate, predict } from '../../shared/forecast.js';

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const fail = (status, message, fields) => Object.assign(new Error(message), { status, fields });
const assertValid = (schema, body) => {
  const errors = validate(schema, body);
  if (Object.keys(errors).length) throw fail(400, 'Please fix the highlighted fields', errors);
};

export function createApp({ jwtSecret, live = () => null, broadcast = () => {}, authLimit = 30, clientDir } = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  if (process.env.CLIENT_ORIGIN) app.use(cors({ origin: process.env.CLIENT_ORIGIN }));
  app.use(express.json({ limit: '10kb' }));

  const model = evaluate();
  const sign = (u) => ({
    token: jwt.sign({ id: u.id, role: u.role }, jwtSecret, { expiresIn: '2h' }),
    user: { name: u.name, email: u.email, role: u.role },
  });
  const auth = (req, _res, next) => {
    try {
      req.user = jwt.verify((req.headers.authorization || '').replace(/^Bearer /, ''), jwtSecret, { algorithms: ['HS256'] });
      next();
    } catch { next(fail(401, 'Please sign in')); }
  };
  const admin = (req, _res, next) => next(req.user.role === 'admin' ? undefined : fail(403, 'Admin only'));
  const validId = (id) => { if (!mongoose.isValidObjectId(id)) throw fail(404, 'Not found'); return id; };
  const limiter = (limit) => rateLimit({ windowMs: 15 * 60e3, limit, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests, try later' } });

  app.get('/api/health', (_req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 }));
  app.get('/api/stations', (_req, res) => res.json(STATIONS));
  app.get('/api/live', (_req, res) => res.json(live()));
  app.get('/api/fare', (req, res, next) => {
    try { res.json(planTrip(req.query.from, req.query.to, req.query.passengers ?? 1)); }
    catch (e) { next(fail(400, e.message)); }
  });
  app.get('/api/forecast', (req, res, next) => {
    const hour = Number(req.query.hour ?? 0);
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) return next(fail(400, 'hour must be 0-23'));
    const weekend = req.query.weekend === 'true';
    res.json({ mae: model.mae, hours: Array.from({ length: 8 }, (_, k) => ({ hour: (hour + k) % 24, occupancy: predict(model.weights, (hour + k) % 24, weekend) })) });
  });
  app.get('/api/history/:station', wrap(async (req, res) => {
    if (check('stationCode', req.params.station)) throw fail(400, 'Unknown station');
    const rows = await Reading.find({ station: req.params.station }).sort({ at: -1 }).limit(60).lean();
    res.json(rows.reverse().map((r) => ({ at: r.at, occupancy: r.occupancy })));
  }));

  app.post('/api/auth/register', limiter(authLimit), wrap(async (req, res) => {
    assertValid({ name: 'name', email: 'email', phone: 'phone', password: 'password' }, req.body);
    const { name, email, phone, password } = req.body;
    try {
      // role is never read from the request body
      const user = await User.create({ name: name.trim(), email: email.trim(), phone: phone.trim(), passwordHash: await bcrypt.hash(password, 10) });
      res.status(201).json(sign(user));
    } catch (e) {
      throw e.code === 11000 ? fail(409, 'That email is already registered') : e;
    }
  }));
  app.post('/api/auth/login', limiter(authLimit), wrap(async (req, res) => {
    const { email, password } = req.body ?? {};
    const user = typeof email === 'string' ? await User.findOne({ email: email.trim().toLowerCase() }) : null;
    if (!user || typeof password !== 'string' || !(await bcrypt.compare(password, user.passwordHash))) throw fail(401, 'Wrong email or password');
    res.json(sign(user));
  }));

  app.post('/api/tickets', auth, wrap(async (req, res) => {
    let trip;
    try { trip = planTrip(req.body.from, req.body.to, req.body.passengers); } catch (e) { throw fail(400, e.message); }
    const ticket = await Ticket.create({
      user: req.user.id, code: `MT-${randomBytes(4).toString('hex').toUpperCase()}`,
      from: trip.from, to: trip.to, passengers: trip.passengers, fare: trip.fare, // fare is computed here, never trusted from the client
    });
    res.status(201).json(ticket);
  }));
  app.get('/api/tickets', auth, wrap(async (req, res) => res.json(await Ticket.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(50))));
  app.patch('/api/tickets/:id/cancel', auth, wrap(async (req, res) => {
    const ticket = await Ticket.findOneAndUpdate({ _id: validId(req.params.id), user: req.user.id, status: 'active' }, { status: 'cancelled' }, { returnDocument: 'after' });
    if (!ticket) throw fail(404, 'No active ticket found');
    res.json(ticket);
  }));
  app.post('/api/admin/gate', auth, admin, wrap(async (req, res) => {
    const code = String(req.body.code ?? '').trim().toUpperCase();
    assertValid({ code: 'ticketCode' }, { code });
    const ticket = await Ticket.findOneAndUpdate({ code, status: 'active' }, { status: 'used' }, { returnDocument: 'after' }); // atomic: one entry only
    if (!ticket) throw fail(409, 'Ticket is invalid, cancelled or already used');
    res.json(ticket);
  }));

  app.post('/api/complaints', auth, wrap(async (req, res) => {
    assertValid({ station: 'stationCode', message: 'text' }, req.body);
    res.status(201).json(await Complaint.create({ user: req.user.id, station: req.body.station, message: req.body.message.trim() }));
  }));
  app.get('/api/complaints', auth, wrap(async (req, res) => {
    const filter = req.user.role === 'admin' ? {} : { user: req.user.id };
    res.json(await Complaint.find(filter).sort({ createdAt: -1 }).limit(100));
  }));
  app.patch('/api/admin/complaints/:id', auth, admin, wrap(async (req, res) => {
    const c = await Complaint.findByIdAndUpdate(validId(req.params.id), { status: 'resolved' }, { returnDocument: 'after' });
    if (!c) throw fail(404, 'Not found');
    res.json(c);
  }));
  app.post('/api/admin/announce', auth, admin, wrap(async (req, res) => {
    assertValid({ message: 'text' }, req.body);
    broadcast({ level: 'announcement', message: req.body.message.trim() });
    res.status(202).json({ sent: true });
  }));

  app.post('/api/chat', limiter(200), wrap(async (req, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 300) throw fail(400, 'Message must be 1-300 characters');
    res.json(await ask(message, live()));
  }));

  app.use('/api', (_req, _res, next) => next(fail(404, 'Not found')));
  if (clientDir && fs.existsSync(clientDir)) {
    app.use(express.static(clientDir));
    app.use((_req, res) => res.sendFile(path.join(clientDir, 'index.html')));
  }
  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong' : err.message, fields: err.fields });
  });
  return app;
}
