export const SERVER = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const KEY = 'hishob_admin_token';

// Kept for this browser tab only, so closing it signs the admin out.
export const token = {
  get: () => sessionStorage.getItem(KEY),
  set: (value) => (value ? sessionStorage.setItem(KEY, value) : sessionStorage.removeItem(KEY)),
};

/** Every answer of the server goes through here. `path` starts after /api. */
async function ask(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(`${SERVER}/api${path}`, {
      method,
      signal,
      headers: { ...(token.get() && { Authorization: `Bearer ${token.get()}` }), ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Could not reach the Hishob server. Check that it is running.');
  }
  if (res.ok) return res;
  if (res.status === 401 && path !== '/admin/login') {
    token.set(null);
    window.location.assign('/');
  }
  const { message = 'Something went wrong. Try again.', code, fields } = (await res.json().catch(() => null))?.error ?? {};
  throw Object.assign(new Error(message), { code, fields });
}

export const api = async (path, options) => (await ask(`/admin${path}`, options)).json();

/** Other computers with this login are signed out. This one goes on with a new token. */
export async function changePassword(body) {
  token.set((await (await ask('/auth/change-password', { method: 'POST', body })).json()).token);
}

/** Saves a list as a file. A plain link cannot do it, because the server needs to know who asks. */
export async function download(path) {
  const res = await ask(`/admin${path}`);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await res.blob());
  link.download = `${path.split('/').at(-1).split('.')[0]}-${new Date().toLocaleDateString('en-CA')}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
