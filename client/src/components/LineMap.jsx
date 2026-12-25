import { useEffect, useRef } from 'react';
import { LINES, byCode } from '../../../shared/metro.js';
import { level } from './Station3D.jsx';

const STEP = 74;

function Line({ line, snapshot, selected, onSelect }) {
  const strip = useRef(null);
  useEffect(() => {
    // DOM scrolling: bring the chosen station into the middle of its strip without moving the page
    const i = line.codes.indexOf(selected);
    const el = strip.current;
    if (i >= 0 && el) el.scrollLeft = i * STEP - el.clientWidth / 2 + STEP / 2;
  }, [selected]);
  const occupancy = (code) => snapshot?.stations.find((s) => s.code === code)?.occupancy ?? 0;
  return (
    <div className="line" style={{ '--line-color': line.color }}>
      <h3>{line.name}</h3>
      <div className="strip" ref={strip}>
        <div className="track" style={{ width: line.codes.length * STEP }}>
          {snapshot?.trains.filter((t) => t.line === line.id).map((t) => (
            <span key={t.id} className="train" style={{ left: t.position * STEP + STEP / 2 }} title={`Train ${t.id} (simulated)`}>{t.direction > 0 ? '▶' : '◀'}</span>
          ))}
          {line.codes.map((code) => (
            <button key={code} className={`stop ${code === selected ? 'on' : ''}`} onClick={() => onSelect(code)} aria-pressed={code === selected}>
              <i style={{ background: level(occupancy(code)) }} />
              <span>{byCode(code).name}</span>
              <small>{occupancy(code)}%</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LineMap(props) {
  return <section className="card">{LINES.map((line) => <Line key={line.id} line={line} {...props} />)}</section>;
}
