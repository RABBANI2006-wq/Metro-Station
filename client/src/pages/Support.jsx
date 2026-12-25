import { useEffect, useState } from 'react';
import { STATIONS, byCode } from '../../../shared/metro.js';
import { useForm } from '../hooks/index.js';
import Field from '../components/Field.jsx';
import api from '../api/index.js';
import { toast } from '../toast.js';

/** Passengers report problems; admins also resolve them, send announcements and validate tickets at the gate. */
export default function Support({ user }) {
  const form = useForm({ station: 'S23', message: '' }, { station: 'stationCode', message: 'text' });
  const notice = useForm({ message: '' }, { message: 'text' });
  const gate = useForm({ code: '' }, { code: 'ticketCode' });
  const [items, setItems] = useState([]);
  const isAdmin = user?.role === 'admin';
  const load = () => api.complaints().then(setItems).catch((e) => toast(e.message, 'error'));
  useEffect(() => { if (user) load(); else setItems([]); }, [user]);

  if (!user) return <section className="card"><h2>Support</h2><a className="button" href="#account">Sign in to report a problem</a></section>;
  return (
    <div className="grid">
      <form className="card" noValidate onSubmit={form.submit(async (v) => { await api.complain(v); form.reset(); toast('Report sent'); await load(); })}>
        <h2>Report a problem</h2>
        <p className="note">This is a student project. Reports do not reach BMRCL.</p>
        <Field form={form} name="station" label="Station" as="select">{STATIONS.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}</Field>
        <Field form={form} name="message" label="What happened?" as="textarea" rows="4" maxLength="500" />
        <p className="note">{form.values.message.length}/500</p>
        <button disabled={form.busy}>Send report</button>
      </form>
      <section className="card">
        <h2>{isAdmin ? 'All reports' : 'My reports'}</h2>
        {items.length === 0 && <p className="note">Nothing reported yet.</p>}
        <ul className="list">
          {items.map((c) => (
            <li key={c._id}><b>{byCode(c.station).name}</b> {c.message} <span className="tag">{c.status}</span>
              {isAdmin && c.status === 'open' && <button className="ghost" onClick={() => api.resolve(c._id).then(load)}>Resolve</button>}
            </li>
          ))}
        </ul>
      </section>
      {isAdmin && (
        <>
          <form className="card" noValidate onSubmit={notice.submit(async (v) => { await api.announce(v.message); notice.reset(); })}>
            <h2>Broadcast announcement</h2>
            <Field form={notice} name="message" label="Message to all screens" as="textarea" rows="3" />
            <button disabled={notice.busy}>Broadcast</button>
          </form>
          <form className="card" noValidate onSubmit={gate.submit(async (v) => { const t = await api.gate(v.code.toUpperCase()); gate.reset(); toast(`Gate open: ${t.passengers} passenger(s)`); })}>
            <h2>Entry gate</h2>
            <Field form={gate} name="code" label="Ticket code" placeholder="MT-1A2B3C4D" autoCapitalize="characters" />
            <button disabled={gate.busy}>Validate</button>
          </form>
        </>
      )}
    </div>
  );
}
