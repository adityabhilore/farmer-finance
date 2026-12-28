import { useEffect, useState } from 'react';
import { api } from './api.js';

/** Loads an API path, or nothing without one, and keeps the last answer on screen while a new one is on its way. */
export function useLoad(path) {
  const [state, setState] = useState({ data: null, error: '' });
  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => setState({ data, error: '' }))
      .catch((e) => e.name !== 'AbortError' && setState((s) => ({ ...s, error: e.message })));
    return () => controller.abort();
  }, [path]);
  return { ...state, setData: (data) => setState({ data, error: '' }) };
}
