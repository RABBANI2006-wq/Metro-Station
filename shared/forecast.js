// Crowd forecasting: ridge regression on daily harmonics + weekend flag, trained by solving the normal equations.
const features = (hour, weekend) => {
  const row = [1, weekend ? 1 : 0];
  for (let k = 1; k <= 4; k++) row.push(Math.sin((2 * Math.PI * k * hour) / 24), Math.cos((2 * Math.PI * k * hour) / 24));
  return row;
};

function solve(A, b) { // Gaussian elimination with partial pivoting
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

export function train(samples, lambda = 0.1) {
  const size = features(0, false).length;
  const A = Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => (i === j ? lambda : 0)));
  const b = Array(size).fill(0);
  for (const { hour, weekend, occupancy } of samples) {
    const x = features(hour, weekend);
    for (let i = 0; i < size; i++) {
      b[i] += x[i] * occupancy;
      for (let j = 0; j < size; j++) A[i][j] += x[i] * x[j];
    }
  }
  return solve(A, b);
}

export const predict = (weights, hour, weekend) =>
  Math.round(Math.min(100, Math.max(0, features(hour, weekend).reduce((s, v, i) => s + v * weights[i], 0))));

// Synthetic ridership with morning/evening peaks. Seeded so results are repeatable.
export function baseLoad(hour, weekend) {
  const bump = (mu, sd) => Math.exp(-((hour - mu) ** 2) / (2 * sd * sd));
  return weekend ? 15 + 40 * bump(13, 3) + 30 * bump(19, 2) : 12 + 70 * bump(9, 1.5) + 65 * bump(18.5, 1.8) + 20 * bump(13, 2);
}

export function history(days = 28, seed = 7) {
  let s = seed;
  const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const out = [];
  for (let d = 0; d < days; d++) {
    const weekend = d % 7 >= 5;
    for (let hour = 0; hour < 24; hour++) out.push({ day: d, hour, weekend, occupancy: Math.max(0, baseLoad(hour, weekend) + (rand() - 0.5) * 10) });
  }
  return out;
}

/** Train on the first 3 weeks, report mean absolute error on the unseen 4th week. */
export function evaluate() {
  const data = history(28);
  const weights = train(data.filter((s) => s.day < 21));
  const test = data.filter((s) => s.day >= 21);
  const mae = test.reduce((sum, s) => sum + Math.abs(predict(weights, s.hour, s.weekend) - s.occupancy), 0) / test.length;
  return { weights, mae: Number(mae.toFixed(2)) };
}
