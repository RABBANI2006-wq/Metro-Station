import { useEffect, useState } from 'react';
import { useHashRoute, useLive } from './hooks/index.js';
import Live from './pages/Live.jsx';
import Book from './pages/Book.jsx';
import Support from './pages/Support.jsx';
import Account from './pages/Account.jsx';
import Chatbot from './components/Chatbot.jsx';
import api from './api/index.js';

const PAGES = { live: 'Live station', book: 'Tickets', support: 'Support', account: 'Account' };

export default function App() {
  const hash = useHashRoute();
  const route = PAGES[hash] ? hash : 'live';
  const [user, setUser] = useState(() => api.restore());
  const { snapshot, alerts, online } = useLive();
  useEffect(() => { document.title = `${PAGES[route]} · Metro Station`; }, [route]);

  return (
    <>
      <header className="top">
        <a href="#live" className="brand"><i /> Metro Station <small>unofficial · Bengaluru</small></a>
        <nav>{Object.entries(PAGES).map(([key, name]) => <a key={key} href={`#${key}`} aria-current={route === key ? 'page' : undefined}>{name}</a>)}</nav>
        <span className={`status ${online ? 'up' : ''}`}>{online ? (api.demo ? 'Demo feed' : 'Live') : 'Reconnecting'}</span>
      </header>
      <main>
        {route === 'live' && <Live snapshot={snapshot} alerts={alerts} />}
        {route === 'book' && <Book user={user} />}
        {route === 'support' && <Support user={user} />}
        {route === 'account' && <Account user={user} setUser={setUser} />}
      </main>
      <footer>Unofficial student project, not connected with BMRCL. Crowd, train and lift data are simulated. 3D station is illustrative, not an as-built model.</footer>
      <Chatbot />
    </>
  );
}
