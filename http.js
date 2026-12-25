import { io } from 'socket.io-client';

let token = null;
try { token = sessionStorage.getItem('token'); } catch { /* storage blocked */ }

async function call(path, method = 'GET', body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status, fields: data.fields });
  return data;
}

const session = ({ token: t, user }) => {
  token = t;
  try { sessionStorage.setItem('token', t); sessionStorage.setItem('user', JSON.stringify(user)); } catch { /* ignore */ }
  return user;
};

export default {
  demo: false,
  restore() { try { return JSON.parse(sessionStorage.getItem('user')); } catch { return null; } },
  logout() { token = null; try { sessionStorage.clear(); } catch { /* ignore */ } },
  register: async (body) => session(await call('/auth/register', 'POST', body)),
  login: async (body) => session(await call('/auth/login', 'POST', body)),
  tickets: () => call('/tickets'),
  book: (body) => call('/tickets', 'POST', body),
  cancel: (id) => call(`/tickets/${id}/cancel`, 'PATCH'),
  complaints: () => call('/complaints'),
  complain: (body) => call('/complaints', 'POST', body),
  resolve: (id) => call(`/admin/complaints/${id}`, 'PATCH'),
  announce: (message) => call('/admin/announce', 'POST', { message }),
  gate: (code) => call('/admin/gate', 'POST', { code }),
  chat: (message) => call('/chat', 'POST', { message }),
  forecast: (hour, weekend) => call(`/forecast?hour=${hour}&weekend=${weekend}`),
  subscribe(onLive, onAlert, onStatus) {
    const socket = io({ transports: ['websocket'] }); // long-polling breaks across serverless instances
    socket.on('connect', () => onStatus(true));
    socket.on('disconnect', () => onStatus(false));
    socket.on('live', onLive);
    socket.on('alert', onAlert);
    return () => socket.disconnect();
  },
};
