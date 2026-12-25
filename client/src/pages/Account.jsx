import { useState } from 'react';
import { useForm } from '../hooks/index.js';
import Field from '../components/Field.jsx';
import api from '../api/index.js';

export default function Account({ user, setUser }) {
  const [mode, setMode] = useState('login');
  const register = mode === 'register';
  const form = useForm(
    { name: '', email: '', phone: '', password: '' },
    register ? { name: 'name', email: 'email', phone: 'phone', password: 'password' } : { email: 'email' },
  );
  const signedIn = (u) => { setUser(u); window.location.hash = '#book'; };

  if (user) return (
    <section className="card narrow">
      <h2>{user.name}</h2><p>{user.email} · {user.role}</p>
      <button onClick={() => { api.logout(); setUser(null); }}>Sign out</button>
    </section>
  );
  if (api.demo) return (
    <section className="card narrow">
      <h2>Try the demo</h2>
      <p>No password needed. Data stays in this page and resets on reload.</p>
      <button onClick={() => api.demoSignIn('passenger').then(signedIn)}>Continue as passenger</button>
      <button className="ghost" onClick={() => api.demoSignIn('admin').then(signedIn)}>Continue as station admin</button>
    </section>
  );
  return (
    <form className="card narrow" noValidate onSubmit={form.submit(async (v) => signedIn(await (register ? api.register(v) : api.login(v))))}>
      <h2>{register ? 'Create account' : 'Sign in'}</h2>
      {register && <Field form={form} name="name" label="Full name" autoComplete="name" />}
      <Field form={form} name="email" label="Email" type="email" autoComplete="email" />
      {register && <Field form={form} name="phone" label="Mobile number" inputMode="numeric" autoComplete="tel" />}
      <Field form={form} name="password" label="Password" type="password" autoComplete={register ? 'new-password' : 'current-password'} />
      <button disabled={form.busy}>{register ? 'Create account' : 'Sign in'}</button>
      <button type="button" className="ghost" onClick={() => setMode(register ? 'login' : 'register')}>{register ? 'I already have an account' : 'New here? Register'}</button>
    </form>
  );
}
