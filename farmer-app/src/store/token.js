import * as SecureStore from 'expo-secure-store';

const KEY = 'hishob_token';
export const readToken = () => SecureStore.getItemAsync(KEY);
export const saveToken = (token) => SecureStore.setItemAsync(KEY, token);
export const dropToken = () => SecureStore.deleteItemAsync(KEY);
