import { getFirebaseEnvDiagnostics } from './firebase';

describe('getFirebaseEnvDiagnostics', () => {
  it('flags missing EXPO_PUBLIC_FIREBASE_* keys when empty', () => {
    const result = getFirebaseEnvDiagnostics({});
    expect(result.isConfigured).toBe(false);
    expect(result.missingVars).toHaveLength(6);
    expect(result.missingVars).toContain('EXPO_PUBLIC_FIREBASE_API_KEY');
    expect(result.missingVars).toContain('EXPO_PUBLIC_FIREBASE_PROJECT_ID');
  });

  it('flags placeholder values as unconfigured', () => {
    const result = getFirebaseEnvDiagnostics({
      EXPO_PUBLIC_FIREBASE_API_KEY: 'your_firebase_api_key',
      EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'your_project_id.firebaseapp.com',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'your_project_id',
      EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: 'your_project_id.firebasestorage.app',
      EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: 'your_messaging_sender_id',
      EXPO_PUBLIC_FIREBASE_APP_ID: 'your_firebase_app_id',
    });

    expect(result.isConfigured).toBe(false);
    expect(result.missingVars).toHaveLength(6);
  });

  it('returns configured true when all required variables are populated', () => {
    const result = getFirebaseEnvDiagnostics({
      EXPO_PUBLIC_FIREBASE_API_KEY: 'AIzaTestKey123',
      EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'tms-prod.firebaseapp.com',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'tms-prod',
      EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: 'tms-prod.firebasestorage.app',
      EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '1234567890',
      EXPO_PUBLIC_FIREBASE_APP_ID: '1:1234567890:web:abcdef',
    });

    expect(result.isConfigured).toBe(true);
    expect(result.missingVars).toEqual([]);
    expect(result.config.projectId).toBe('tms-prod');
  });
});
