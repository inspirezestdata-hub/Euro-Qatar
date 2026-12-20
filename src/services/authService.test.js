import { isAuthorizedManagerProfile, mapAuthError } from './authService';

describe('isAuthorizedManagerProfile', () => {
  it('returns true only for manager role', () => {
    expect(isAuthorizedManagerProfile({ uid: '123', role: 'manager' })).toBe(true);
  });

  it('returns false for missing profile or non-manager roles', () => {
    expect(isAuthorizedManagerProfile(null)).toBe(false);
    expect(isAuthorizedManagerProfile(undefined)).toBe(false);
    expect(isAuthorizedManagerProfile({ uid: '123', role: 'driver' })).toBe(false);
    expect(isAuthorizedManagerProfile({ uid: '123' })).toBe(false);
  });
});

describe('mapAuthError', () => {
  it('maps known Firebase and portal error codes to user-friendly strings', () => {
    expect(mapAuthError({ code: 'auth/invalid-credential' })).toMatch(/Invalid email or password/i);
    expect(mapAuthError({ code: 'auth/unauthorized-manager' })).toMatch(/authorized manager access/i);
    expect(mapAuthError({ code: 'auth/firebase-not-configured' })).toMatch(/Firebase configuration is missing/i);
    expect(mapAuthError({ code: 'auth/too-many-requests' })).toMatch(/Too many failed/i);
  });

  it('falls back cleanly on unknown errors', () => {
    expect(mapAuthError({ message: 'Custom failure' })).toBe('Custom failure');
    expect(mapAuthError(null)).toMatch(/Unable to sign in/i);
  });
});
