import { useEffect, useState } from 'react';
import Station3D, { level } from '../components/Station3D.jsx';
import LineMap from '../components/LineMap.jsx';
import api from '../api/index.js';
import { STATIONS, byName, lineById } from '../../../shared/metro.js';

function Forecast() {
  const [data, setData] = useState(null);
  const [day, setDay] = useState('false');
  const hour = new Date().getHours();
  useEffect(() => {
    let alive = true;
    api.forecast(hour, day).then((d) => alive && setData(d)).catch(() => alive && setData(null));
    return () => { alive = false; };
  }, [hour, day]);
  return (
    <section className="card">
      <div className="row between">
        <h2>AI crowd forecast</h2>
        <select value={day} onChange={(e) => setDay(e.target.value)} aria-label="Day type">
          <option value="false">Weekday</option><option value="true">Weekend</option>
        </select>
      </div>
      {!data ? <p>Loading…</p> : (
        <>
          <div className="bars">
            {data.hours.map((h) => (
              <div key={h.hour}>
                <span>{h.occupancy}%</span>
                <i style={{ height: `${h.occupancy}px`, background: level(h.occupancy) }} />
                <small>{h.hour}:00</small>
              </div>
            ))}
          </div>
          <p className="note">Next 8 hours. Average error {data.mae} points on a held-out week of synthetic data.</p>
        </>
      )}
    </section>
  );
}

export default function Live({ snapshot, alerts }) {
  const [selected, setSelected] = useState(() => byName('Majestic').code);
  const current = snapshot?.stations.find((s) => s.code === selected);
  const info = STATIONS.find((s) => s.code === selected);
  return (
    <>
      <label className="field picker">
        <span>Station</span>
        <select aria-label="Station" value={selected} onChange={(e) => setSelected(e.target.value)}>
          {[...STATIONS].sort((x, y) => x.name.localeCompare(y.name)).map((st) => <option key={st.code} value={st.code}>{st.name}</option>)}
        </select>
      </label>
      <section className="hero">
        <Station3D key={selected} code={selected} snapshot={snapshot} />
        {current && (
          <div className="readout">
            <h2>{current.name}</h2>
            <p>{info.lines.map((l) => lineById(l).name).join(' + ')} · {info.underground ? 'underground' : 'above ground'}</p>
            <p><b style={{ color: level(current.occupancy) }}>{current.occupancy}%</b> full (simulated)</p>
            <p>Next train {current.nextTrainMin} min</p>
            <p>Lift {current.liftOk ? 'working' : 'out of order'} · Escalator {current.escalatorOk ? 'working' : 'out of order'}</p>
          </div>
        )}
        <p className="hint">Drag to look around, scroll to zoom. Pick a station above or on the line map.</p>
      </section>
      <LineMap snapshot={snapshot} selected={selected} onSelect={setSelected} />
      <div className="grid">
        <Forecast />
        <section className="card">
          <h2>Live alerts</h2>
          {alerts.length === 0 && <p className="note">No alerts yet. New ones appear here as they happen.</p>}
          <ul className="list">{alerts.map((a) => <li key={a.id} data-level={a.level}><time>{a.time.toLocaleTimeString()}</time> {a.message}</li>)}</ul>
        </section>
      </div>
    </>
  );
}
