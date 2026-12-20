import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  getReactNativePersistence,
  initializeAuth,
} from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

const REQUIRED_FIREBASE_ENV_KEYS = [
  ['apiKey', 'EXPO_PUBLIC_FIREBASE_API_KEY'],
  ['authDomain', 'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN'],
  ['projectId', 'EXPO_PUBLIC_FIREBASE_PROJECT_ID'],
  ['storageBucket', 'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET'],
  ['messagingSenderId', 'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'],
  ['appId', 'EXPO_PUBLIC_FIREBASE_APP_ID'],
];

const PLACEHOLDER_VALUES = new Set([
  '',
  'your_firebase_api_key',
  'your_project_id.firebaseapp.com',
  'your_project_id',
  'your_project_id.firebasestorage.app',
  'your_messaging_sender_id',
  'your_firebase_app_id',
]);

function readExpoFirebaseEnv() {
  return {
    EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
      process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  };
}

export function getFirebaseEnvDiagnostics(env = readExpoFirebaseEnv()) {
  const missingVars = [];
  const config = {};

  for (const [configKey, envKey] of REQUIRED_FIREBASE_ENV_KEYS) {
    const rawValue = typeof env?.[envKey] === 'string' ? env[envKey].trim() : '';
    if (!rawValue || PLACEHOLDER_VALUES.has(rawValue)) {
      missingVars.push(envKey);
    } else {
      config[configKey] = rawValue;
    }
  }

  return {
    config,
    missingVars,
    isConfigured: missingVars.length === 0,
  };
}

const isEmulatorEnabled = process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATOR === 'true';
const emulatorHost = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST || '10.0.2.2';

let cachedInstances = null;
let emulatorsConnected = false;

export function getFirebaseDiagnostics() {
  const envDiag = getFirebaseEnvDiagnostics();
  return {
    isConfigured: envDiag.isConfigured,
    missingVars: envDiag.missingVars,
    error: '',
  };
}

export function getFirebaseInstances() {
  const envDiag = getFirebaseEnvDiagnostics();
  if (!envDiag.isConfigured) {
    return {
      app: null,
      auth: null,
      db: null,
      isConfigured: false,
      missingVars: envDiag.missingVars,
    };
  }

  if (cachedInstances) {
    return cachedInstances;
  }

  const app = getApps().length ? getApp() : initializeApp(envDiag.config);

  let auth;
  try {
    auth =
      typeof getReactNativePersistence === 'function'
        ? initializeAuth(app, {
            persistence: getReactNativePersistence(AsyncStorage),
          })
        : getAuth(app);
  } catch {
    auth = getAuth(app);
  }

  const db = getFirestore(app);

  if (isEmulatorEnabled && !emulatorsConnected) {
    try {
      connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
      connectFirestoreEmulator(db, emulatorHost, 8080);
      emulatorsConnected = true;
    } catch {
      // Ignore duplicate emulator calls across Fast Refresh
    }
  }

  cachedInstances = {
    app,
    auth,
    db,
    isConfigured: true,
    missingVars: [],
  };

  return cachedInstances;
}

export { isEmulatorEnabled, emulatorHost };
