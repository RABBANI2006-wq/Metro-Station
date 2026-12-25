// Browser-only stand-in for the server, used by the hosted preview. Nothing leaves the page; reload resets it.
import { planTrip } from '../../../shared/metro.js';
import { reply } from '../../../shared/chatbot.js';
import { createSimulator } from '../../../shared/simulator.js';
import { evaluate, predict } from '../../../shared/forecast.js';
import { validate } from '../../../shared/validation.js';

const step = createSimulator();
let snapshot = step();
let user = null;
let seq = 0;
const tickets = [];
const complaints = [];
const listeners = new Set();
const model = evaluate();

const fail = (message, fields) => { throw Object.assign(new Error(message), { fields }); };
const need = () => user ?? fail('Please sign in');
const code = () => `MT-${Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()}`;

export default {
  demo: true,
  restore: () => user,
  logout() { user = null; },
  async demoSignIn(role) { user = { name: role === 'admin' ? 'Demo Admin' : 'Demo Passenger', role, email: `${role}@demo.invalid` }; return user; },
  async tickets() { need(); return tickets.filter((t) => t.owner === user.email).map((t) => ({ ...t })); },
  async book(body) {
    need();
    const trip = planTrip(body.from, body.to, body.passengers);
    const ticket = { _id: String(++seq), code: code(), from: trip.from, to: trip.to, passengers: trip.passengers, fare: trip.fare, status: 'active', owner: user.email };
    tickets.unshift(ticket);
    return { ...ticket };
  },
  async cancel(id) {
    const t = tickets.find((x) => x._id === id && x.status === 'active') ?? fail('No active ticket found');
    t.status = 'cancelled';
    return { ...t };
  },
  async complaints() { need(); return complaints.filter((c) => user.role === 'admin' || c.owner === user.email).map((c) => ({ ...c })); },
  async complain(body) {
    need();
    const errors = validate({ station: 'stationCode', message: 'text' }, body);
    if (Object.keys(errors).length) fail('Please fix the highlighted fields', errors);
    complaints.unshift({ _id: String(++seq), ...body, status: 'open', owner: user.email });
    return complaints[0];
  },
  async resolve(id) { const c = complaints.find((x) => x._id === id) ?? fail('Not found'); c.status = 'resolved'; return c; },
  async announce(message) {
    const errors = validate({ message: 'text' }, { message });
    if (errors.message) fail(errors.message);
    listeners.forEach((l) => l({ level: 'announcement', message }));
  },
  async gate(c) {
    const t = tickets.find((x) => x.code === c.trim().toUpperCase() && x.status === 'active') ?? fail('Ticket is invalid, cancelled or already used');
    t.status = 'used';
    return { ...t };
  },
  async chat(message) { return reply(message, snapshot); },
  async forecast(hour, weekend) {
    return { mae: model.mae, hours: Array.from({ length: 8 }, (_, k) => ({ hour: (hour + k) % 24, occupancy: predict(model.weights, (hour + k) % 24, weekend) })) };
  },
  subscribe(onLive, onAlert, onStatus) {
    listeners.add(onAlert);
    onStatus(true);
    onLive(snapshot);
    const timer = setInterval(() => { snapshot = step(); onLive(snapshot); snapshot.alerts.forEach(onAlert); }, 2000);
    return () => { clearInterval(timer); listeners.delete(onAlert); };
  },
};
