// Bengaluru Namma Metro network (unofficial student project). Station order: Wikipedia line pages, checked Dec 2026.
// Fare slabs: BMRCL revision of 9 Feb 2026 as reported by India TV News. Distances are ESTIMATED from line length.
const PURPLE = `Whitefield (Kadugodi)|Hopefarm Channasandra|Kadugodi Tree Park|Pattandur Agrahara|Sri Sathya Sai Hospital|Nallurhalli|Kundalahalli|Seetharampalya|Hoodi|Garudacharpalya|Singayyanapalya|Krishnarajapura|Benniganahalli|Baiyappanahalli|Swami Vivekananda Road|Indiranagar|Halasuru|Trinity|Mahatma Gandhi Road|Cubbon Park|Vidhana Soudha|Central College|Majestic|Krantivira Sangolli Rayanna Railway Station|Magadi Road|Hosahalli|Vijayanagara|Attiguppe|Deepanjali Nagar|Mysuru Road|Pantharapalya - Nayandahalli|Rajarajeshwari Nagar|Jnanabharathi|Pattanagere|Kengeri Bus Terminal|Kengeri|Challaghatta`;
const GREEN = `Madavara|Chikkabidarakallu|Manjunath Nagar|Nagasandra|Dasarahalli|Jalahalli|Peenya Industry|Peenya|Goraguntepalya|Yeshwanthpur|Sandal Soap Factory|Mahalakshmi|Rajajinagara|Mahakavi Kuvempu Road|Srirampura|Mantri Square Sampige Road|Majestic|Chickpete|Krishna Rajendra Market|National College|Lalbagh|South End Circle|Jayanagara|RV Road|Banashankari|Jaya Prakash Nagar|Yelachenahalli|Konanakunte Cross|Doddakallasandra|Vajarahalli|Thalaghattapura|Silk Institute`;
const YELLOW = `RV Road|Ragigudda|Jayadeva Hospital|BTM Layout|Central Silk Board|Bommanahalli|Hongasandra|Kudlu Gate|Singasandra|Hosa Road|Beratena Agrahara|Electronic City|Infosys Foundation Konappana Agrahara|Huskur Road|Biocon Hebbagodi|Delta Electronics Bommasandra`;
const UNDERGROUND = ['Cubbon Park', 'Vidhana Soudha', 'Central College', 'Majestic', 'Krantivira Sangolli Rayanna Railway Station', 'Chickpete', 'Krishna Rajendra Market'];

export const STATIONS = [];
export const LINES = [
  ['purple', 'Purple Line', '#8e3a9d', PURPLE, 43.49],
  ['green', 'Green Line', '#1f9d55', GREEN, 33.46],
  ['yellow', 'Yellow Line', '#d9a400', YELLOW, 19.15],
].map(([id, name, color, list, km]) => {
  const names = list.split('|');
  const codes = names.map((n) => {
    let s = STATIONS.find((x) => x.name === n);
    if (!s) STATIONS.push((s = { code: `S${String(STATIONS.length + 1).padStart(2, '0')}`, name: n, index: STATIONS.length, lines: [], underground: UNDERGROUND.includes(n) }));
    s.lines.push(id);
    return s.code;
  });
  return { id, name, color, codes, gapKm: km / (codes.length - 1) };
});

export const byCode = (code) => STATIONS.find((s) => s.code === code);
export const byName = (name) => STATIONS.find((s) => s.name === name);
export const lineById = (id) => LINES.find((l) => l.id === id);

const SLABS = [[2, 11], [4, 21], [6, 32], [8, 42], [10, 53], [15, 63], [20, 74], [25, 84], [Infinity, 95]];
export const fareFor = (km) => SLABS.find(([max]) => km <= max)[1];
const CHANGE_MIN = 5;

/** Dijkstra over (station, line) pairs, so changing lines costs time. */
function shortest(from, to) {
  const queue = byCode(from).lines.map((line) => ({ code: from, line, min: 0, trail: [{ code: from, line }] }));
  const seen = new Set();
  while (queue.length) {
    queue.sort((a, b) => a.min - b.min);
    const at = queue.shift();
    if (at.code === to) return at;
    const key = `${at.code}:${at.line}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const line = lineById(at.line);
    const i = line.codes.indexOf(at.code);
    for (const next of [line.codes[i - 1], line.codes[i + 1]].filter(Boolean)) {
      queue.push({ code: next, line: at.line, min: at.min + line.gapKm * 1.9, trail: [...at.trail, { code: next, line: at.line }] });
    }
    for (const other of byCode(at.code).lines.filter((l) => l !== at.line)) {
      queue.push({ code: at.code, line: other, min: at.min + CHANGE_MIN, trail: [...at.trail, { code: at.code, line: other }] });
    }
  }
  throw new Error('No route found');
}

export function planTrip(from, to, passengers = 1) {
  const a = byCode(from);
  const b = byCode(to);
  const count = Number(passengers);
  if (!a || !b) throw new Error('Unknown station');
  if (a === b) throw new Error('Choose two different stations');
  if (!Number.isInteger(count) || count < 1 || count > 6) throw new Error('Passengers must be 1 to 6');
  const route = shortest(from, to);
  const legs = [];
  let km = 0;
  for (let k = 1; k < route.trail.length; k++) {
    const prev = route.trail[k - 1];
    const step = route.trail[k];
    if (prev.code === step.code) continue; // line change
    const line = lineById(step.line);
    km += line.gapKm;
    let leg = legs.at(-1);
    if (leg?.line !== line.id) {
      const forward = line.codes.indexOf(step.code) > line.codes.indexOf(prev.code);
      legs.push((leg = { line: line.id, lineName: line.name, towards: byCode(forward ? line.codes.at(-1) : line.codes[0]).name, stations: [byCode(prev.code).name] }));
    }
    leg.stations.push(byCode(step.code).name);
  }
  const path = legs.flatMap((l, i) => (i ? l.stations.slice(1) : l.stations));
  return {
    from, to, passengers: count, legs, path, stops: path.length - 1, km: Number(km.toFixed(1)),
    minutes: Math.round(route.min), fare: fareFor(km) * count,
    changes: legs.slice(1).map((l) => l.stations[0]),
    towards: legs[0].towards,
  };
}
