import { useCallback, useEffect, useState } from 'react';
import { check } from '../../../shared/validation.js';
import api from '../api/index.js';
import { toast } from '../toast.js';

export function useHashRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '') || 'live';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function useLive() {
  const [snapshot, setSnapshot] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [online, setOnline] = useState(false);
  useEffect(() => api.subscribe(
    setSnapshot,
    (a) => {
      setAlerts((list) => [{ ...a, id: `${Date.now()}-${Math.random()}`, time: new Date() }, ...list].slice(0, 8));
      if (a.level === 'announcement') toast(a.message);
    },
    setOnline,
  ), []);
  return { snapshot, alerts, online };
}

/** Form state with live regex validation. schema: { field: ruleName } */
export function useForm(initial, schema) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const errorFor = (name, value) => (schema[name] ? check(schema[name], value) : '');

  const onChange = useCallback((e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((er) => (er[name] ? { ...er, [name]: errorFor(name, value) } : er));
  }, []);
  const onBlur = (e) => setErrors((er) => ({ ...er, [e.target.name]: errorFor(e.target.name, e.target.value) }));

  const submit = (action) => async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const found = Object.fromEntries(Object.keys(schema).map((k) => [k, errorFor(k, values[k])]).filter(([, m]) => m));
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) return form.elements.namedItem(first)?.focus();
    setBusy(true);
    try {
      await action(values);
    } catch (err) {
      setErrors(err.fields ?? {});
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return { values, errors, busy, onChange, onBlur, submit, reset: () => { setValues(initial); setErrors({}); } };
}
