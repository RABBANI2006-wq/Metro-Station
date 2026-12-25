import { useEffect, useRef, useState } from 'react';
import Bot3D from './Bot3D.jsx';
import api from '../api/index.js';

const SUGGESTIONS = ['Fare from Majestic to Indiranagar', 'Is it crowded now?', 'Is the lift working?'];

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [mood, setMood] = useState('idle');
  const [text, setText] = useState('');
  const [log, setLog] = useState([{ from: 'bot', text: 'Hi, I am Metro Mitra. Ask me about fares, crowds, trains or lifts.' }]);
  const end = useRef(null);
  const input = useRef(null);
  const timer = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); setOpen(true); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); clearTimeout(timer.current); };
  }, []);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [log, open]);

  async function send(message) {
    const clean = message.trim();
    if (!clean || mood === 'thinking') return;
    setText('');
    setLog((l) => [...l, { from: 'me', text: clean }]);
    setMood('thinking');
    let answer;
    try { answer = (await api.chat(clean)).message; } catch (e) { answer = e.message; }
    setLog((l) => [...l, { from: 'bot', text: answer }]);
    setMood('talking');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMood('idle'), Math.min(4000, answer.length * 40));
  }

  if (!open) return <button className="chat-toggle" onClick={() => setOpen(true)}>Ask Metro Mitra</button>;
  return (
    <section className="chat" aria-label="Chat assistant">
      <header>
        <Bot3D mood={mood} />
        <div><strong>Metro Mitra</strong><small>{mood === 'thinking' ? 'Thinking…' : mood === 'talking' ? 'Answering' : 'Ready'}</small></div>
        <button className="ghost" onClick={() => setOpen(false)} aria-label="Close chat">✕</button>
      </header>
      <div className="log" aria-live="polite">
        {log.map((m, i) => <p key={i} className={m.from}>{m.text}</p>)}
        <span ref={end} />
      </div>
      <div className="chips">{SUGGESTIONS.map((s) => <button key={s} className="ghost" onClick={() => send(s)}>{s}</button>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input ref={input} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder="Type your question" aria-label="Message" />
        <button>Send</button>
      </form>
    </section>
  );
}
