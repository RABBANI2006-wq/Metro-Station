// Offline AI assistant: a multinomial Naive Bayes intent classifier + entity extraction (station names).
import { STATIONS, byName, planTrip } from './metro.js';

const EXAMPLES = {
  fare: ['what is the fare', 'how much is a ticket', 'price from here to there', 'ticket cost', 'how much to travel'],
  route: ['how do i reach', 'route to', 'how to go', 'which direction', 'how long does the journey take', 'travel time'],
  crowd: ['is it crowded', 'how busy is the station', 'crowd level now', 'rush on platform', 'best time to travel'],
  train: ['next train', 'when is the train', 'train arrival', 'is the train coming', 'train timing'],
  facility: ['is the lift working', 'escalator status', 'wheelchair access', 'elevator out of order', 'facilities available'],
  help: ['emergency', 'i lost my bag', 'complaint', 'need help', 'contact staff', 'medical help'],
  booking: ['book a ticket', 'buy ticket', 'reserve a ticket', 'i want to book'],
  greet: ['hello', 'hi there', 'good morning', 'hey'],
  thanks: ['thank you', 'thanks', 'bye', 'great thanks'],
};

const tokens = (t) => String(t).toLowerCase().match(/[a-z]+/g) ?? [];
const counts = {};
const vocab = new Set();
for (const [intent, list] of Object.entries(EXAMPLES)) {
  const words = list.flatMap(tokens);
  counts[intent] = { total: words.length, freq: words.reduce((m, w) => ((m[w] = (m[w] || 0) + 1), m), {}) };
  words.forEach((w) => vocab.add(w));
}

export function classify(text) {
  const words = tokens(text).filter((w) => vocab.has(w));
  if (!words.length) return { intent: 'unknown', confidence: 0 };
  const scores = Object.entries(counts).map(([intent, c]) => [
    intent,
    words.reduce((s, w) => s + Math.log(((c.freq[w] || 0) + 0.3) / (c.total + 0.3 * vocab.size)), 0),
  ]);
  const max = Math.max(...scores.map((s) => s[1]));
  const exp = scores.map(([i, s]) => [i, Math.exp(s - max)]);
  const sum = exp.reduce((a, [, v]) => a + v, 0);
  const [intent, v] = exp.sort((a, b) => b[1] - a[1])[0];
  return { intent, confidence: v / sum };
}

const ALIASES = {
  'mg road': 'Mahatma Gandhi Road', whitefield: 'Whitefield (Kadugodi)', 'kr puram': 'Krishnarajapura', 'silk board': 'Central Silk Board',
  jayanagar: 'Jayanagara', rajajinagar: 'Rajajinagara', vijayanagar: 'Vijayanagara', 'rashtreeya vidyalaya road': 'RV Road',
  kempegowda: 'Majestic', 'railway station': 'Krantivira Sangolli Rayanna Railway Station', 'kr market': 'Krishna Rajendra Market',
  'jp nagar': 'Jaya Prakash Nagar', bommasandra: 'Delta Electronics Bommasandra', 'sampige road': 'Mantri Square Sampige Road',
};
// longest names first, so "Peenya Industry" is not read as "Peenya"
const LOOKUP = [...STATIONS.map((s) => [s.name.toLowerCase(), s.name]), ...Object.entries(ALIASES)].sort((a, b) => b[0].length - a[0].length);

export function findStations(text) {
  let rest = String(text).toLowerCase();
  const found = [];
  for (const [key, name] of LOOKUP) {
    const at = rest.search(new RegExp(`(?<![a-z])${key.replace(/[()]/g, '\\$&')}(?![a-z])`));
    if (at < 0) continue;
    rest = rest.slice(0, at) + '#'.repeat(key.length) + rest.slice(at + key.length);
    if (!found.some((f) => f.s.name === name)) found.push({ s: byName(name), at });
  }
  return found.sort((a, b) => a.at - b.at).map((x) => x.s);
}

/** live = latest monitoring snapshot (may be null). Answers come only from real app data. */
export function reply(text, live) {
  const found = findStations(text);
  let { intent } = classify(text);
  if (found.length === 2 && !['route', 'booking'].includes(intent)) intent = 'fare';
  const answer = (message) => ({ intent, message, source: 'local-model' });

  if (intent === 'fare' || intent === 'route') {
    if (found.length < 2) return answer('Tell me both stations, for example: "fare from Majestic to Indiranagar".');
    const t = planTrip(found[0].code, found[1].code);
    const how = t.legs.map((l) => `${l.lineName} towards ${l.towards}`).join(`, change at ${t.changes.join(' and ')} to the `);
    return answer(`${found[0].name} to ${found[1].name}: about ₹${t.fare}, ${t.stops} stops, ${t.minutes} minutes. Take the ${how}. Fare and time are estimates.`);
  }
  if (intent === 'crowd' || intent === 'train') {
    if (!live) return answer('Live data is not connected yet. Please try again in a few seconds.');
    const wanted = found.length ? live.stations.filter((s) => s.code === found[0].code) : live.stations;
    if (intent === 'crowd') {
      const s = wanted.reduce((a, b) => (b.occupancy > a.occupancy ? b : a));
      return answer(`${found.length ? '' : 'Busiest right now: '}${s.name} is at ${s.occupancy}% capacity (simulated sensors).`);
    }
    const s = found.length ? wanted[0] : live.stations.find((x) => x.name === 'Majestic');
    return answer(`Next train at ${s.name} in about ${s.nextTrainMin} min (simulated).`);
  }
  if (intent === 'facility') {
    const down = live?.stations.filter((s) => !s.liftOk || !s.escalatorOk).map((s) => s.name) ?? [];
    return answer(down.length ? `Lift or escalator trouble at: ${down.join(', ')}.` : 'All lifts and escalators are reporting normal.');
  }
  const fixed = {
    help: 'In an emergency use the station help point or call 112. For anything else, send it from the Support page.',
    booking: 'Open the Book page, pick your stations and press Book ticket.',
    greet: 'Hello! Ask me about fares, routes, crowd levels, trains or lifts.',
    thanks: 'Happy to help. Have a good journey!',
  };
  return answer(fixed[intent] ?? 'I can help with fares, routes, crowd levels, next trains, lifts and escalators.');
}
