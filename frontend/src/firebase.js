import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

let auth = null;
let initialization = null;

export async function initializeAuth(publicConfig) {
  if (auth) return auth;
  if (initialization) return initialization;
  const config = {
    apiKey: process.env.REACT_APP_FIREBASE_API_KEY || publicConfig?.apiKey,
    authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN || publicConfig?.authDomain,
    projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID || publicConfig?.projectId,
    appId: process.env.REACT_APP_FIREBASE_APP_ID || publicConfig?.appId,
  };
  if (!config.apiKey || !config.projectId || config.apiKey.startsWith('YOUR_')) return null;
  initialization = Promise.resolve().then(() => {
    auth = getAuth(getApps().length ? getApp() : initializeApp({ ...config, authDomain: config.authDomain || `${config.projectId}.firebaseapp.com` }));
    return auth;
  }).catch(error => { initialization = null; throw error; });
  return initialization;
}
