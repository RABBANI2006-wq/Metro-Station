// Stands in for turnstile/platform sensors. To use real hardware, emit the same snapshot shape.
import { STATIONS, LINES } from './metro.js';
import { baseLoad } from './forecast.js';

const clamp = (v) => Math.round(Math.min(100, Math.max(0, v)));

export function createSimulator(random = Math.random) {
  let tick = 0;
  const state = STATIONS.map((s) => ({ code: s.code, name: s.name, occupancy: null, liftOk: true, escalatorOk: true, nextTrainMin: (s.index % 5) + 1 }));
  return function step(now = new Date()) {
    tick++;
    const ist = new Date(now.getTime() + 5.5 * 3600e3);
    const hour = ist.getUTCHours() + ist.getUTCMinutes() / 60;
    const weekend = [0, 6].includes(ist.getUTCDay());
    const alerts = [];
    for (const [i, s] of state.entries()) {
      const target = baseLoad(hour, weekend) * (STATIONS[i].lines.length > 1 ? 1.25 : 0.75 + (i % 5) * 0.08);
      const previous = s.occupancy ?? target;
      const surge = random() < 0.0007 ? 35 : 0;
      s.occupancy = clamp(previous + (target - previous) * 0.2 + (random() - 0.5) * 8 + surge);
      if (surge || (s.occupancy >= 85 && previous < 85)) alerts.push({ level: 'warning', message: `${surge ? 'Sudden surge' : 'Heavy crowd'} at ${s.name}: ${s.occupancy}%` });
      for (const key of ['liftOk', 'escalatorOk']) {
        const was = s[key];
        s[key] = was ? random() > 0.0002 : random() < 0.15;
        if (was && !s[key]) alerts.push({ level: 'info', message: `${key === 'liftOk' ? 'Lift' : 'Escalator'} fault reported at ${s.name}` });
      }
      if (tick % 6 === 0) s.nextTrainMin = s.nextTrainMin > 1 ? s.nextTrainMin - 1 : 5;
    }
    // trains run ping-pong along each line; position is a station index on that line
    const trains = LINES.flatMap((line) => {
      const last = line.codes.length - 1;
      return [0, 1, 2, 3].map((n) => {
        const p = (tick * 0.08 + (n * last) / 2) % (2 * last);
        return { id: `${line.id[0].toUpperCase()}${n + 1}`, line: line.id, position: Number((p <= last ? p : 2 * last - p).toFixed(2)), direction: p <= last ? 1 : -1 };
      });
    });
    return { at: now.toISOString(), stations: state.map((s) => ({ ...s })), trains, alerts };
  };
}
