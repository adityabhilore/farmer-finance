import Constants from 'expo-constants';

function findServer() {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, '');
  // In development the API runs on the same computer as Expo.
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:4000`;
}
const SERVER = findServer();

/** status 0 means the server could not be reached. */
export class RequestError extends Error {
  constructor(status, code, fields) {
    super(code);
    Object.assign(this, { status, code, fields });
  }
}

export async function request(method, path, { token, body, form, timeout = 20000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(`${SERVER}/api${path}`, {
      method,
      signal: controller.signal,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
      body: form ?? (body ? JSON.stringify(body) : undefined),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new RequestError(res.ok ? 0 : res.status, data?.error?.code ?? 'SERVER_ERROR', data?.error?.fields);
    return data;
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError(0, 'OFFLINE');
  } finally {
    clearTimeout(timer);
  }
}
