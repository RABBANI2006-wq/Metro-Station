import { useEffect, useState } from 'react';
import { STATIONS, byCode, byName, lineById, planTrip } from '../../../shared/metro.js';
import { useForm } from '../hooks/index.js';
import Field from '../components/Field.jsx';
import api from '../api/index.js';
import { toast } from '../toast.js';

const options = [...STATIONS].sort((a, b) => a.name.localeCompare(b.name)).map((s) => <option key={s.code} value={s.code}>{s.name}</option>);

export default function Book({ user }) {
  const form = useForm({ from: byName('Majestic').code, to: byName('Indiranagar').code, passengers: '1' }, { from: 'stationCode', to: 'stationCode' });
  const [tickets, setTickets] = useState([]);
  let trip = null, problem = '';
  try { trip = planTrip(form.values.from, form.values.to, Number(form.values.passengers)); } catch (e) { problem = e.message; }

  const load = () => api.tickets().then(setTickets).catch((e) => toast(e.message, 'error'));
  useEffect(() => { if (user) load(); else setTickets([]); }, [user]);

  const book = form.submit(async (v) => {
    const t = await api.book({ from: v.from, to: v.to, passengers: Number(v.passengers) });
    toast(`Booked. Your code is ${t.code}`);
    await load();
  });

  return (
    <div className="grid">
      <form className="card" onSubmit={book} noValidate>
        <h2>Plan and book</h2>
        <Field form={form} name="from" label="From" as="select">{options}</Field>
        <Field form={form} name="to" label="To" as="select">{options}</Field>
        <Field form={form} name="passengers" label="Passengers" as="select">{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</Field>
        {trip ? (
          <div className="trip">
            <p><b>about ₹{trip.fare}</b> · {trip.stops} stops · about {trip.km} km · about {trip.minutes} min</p>
            {trip.legs.map((leg, i) => (
              <div key={leg.line}>
                <p className="note">{i > 0 && `Change at ${leg.stations[0]}. `}{leg.lineName} towards {leg.towards}</p>
                <ol style={{ '--line-color': lineById(leg.line).color }}>{leg.stations.map((p) => <li key={p}>{p}</li>)}</ol>
              </div>
            ))}
          </div>
        ) : <p className="note">{problem}</p>}
        {user ? <button disabled={!trip || form.busy}>Book ticket</button> : <a className="button" href="#account">Sign in to book</a>}
        <p className="note">Practice tickets only: not valid for travel, no payment. Fares are estimated from distance slabs; check BMRCL for the official fare.</p>
      </form>
      <section className="card">
        <h2>My tickets</h2>
        {tickets.length === 0 && <p className="note">{user ? 'No tickets yet.' : 'Sign in to see your tickets.'}</p>}
        <ul className="list">
          {tickets.map((t) => (
            <li key={t._id}>
              <code>{t.code}</code> {byCode(t.from).name} → {byCode(t.to).name} · {t.passengers} · ₹{t.fare} <span className="tag">{t.status}</span>
              {t.status === 'active' && <button className="ghost" onClick={() => api.cancel(t._id).then(load).catch((e) => toast(e.message, 'error'))}>Cancel</button>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
