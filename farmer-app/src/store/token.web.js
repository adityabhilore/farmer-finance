const KEY = 'hishob_token';
export const readToken = async () => localStorage.getItem(KEY);
export const saveToken = async (token) => localStorage.setItem(KEY, token);
export const dropToken = async () => localStorage.removeItem(KEY);
