export const SERVER = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const KEY = 'hishob_admin_token';

// Kept for this browser tab only, so closing it signs the admin out.
export const token = {
  get: () => sessionStorage.getItem(KEY),
  set: (value) => (value ? sessionStorage.setItem(KEY, value) : sessionStorage.removeItem(KEY)),
};

export async function api(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(`${SERVER}/api/admin${path}`, {
      method,
      signal,
      headers: { ...(token.get() && { Authorization: `Bearer ${token.get()}` }), ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Could not reach the Hishob server. Check that it is running.');
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401 && path !== '/login') {
    token.set(null);
    window.location.assign('/');
  }
  if (!res.ok) {
    const { message = 'Something went wrong. Try again.', code, fields } = data?.error ?? {};
    throw Object.assign(new Error(message), { code, fields });
  }
  return data;
}
