import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getFirebaseDiagnostics } from '../config/firebase';
import {
  DEMO_MANAGER_PROFILE,
  DEMO_MANAGER_USER,
  isDemoSessionActive,
  startDemoSession,
  stopDemoSession,
} from '../demo/demoStore';
import {
  fetchManagerProfile,
  isAuthorizedManagerProfile,
  loginManager,
  logoutManager,
  mapAuthError,
  subscribeToAuthState,
} from '../services/authService';

const AuthContext = createContext(null);

const isDemoEnabled = process.env.EXPO_PUBLIC_DISABLE_DEMO_MODE !== 'true';

export function AuthProvider({ children }) {
  const firebaseDiag = getFirebaseDiagnostics();
  const [user, setUser] = useState(null);
  const [managerProfile, setManagerProfile] = useState(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [loading, setLoading] = useState(firebaseDiag.isConfigured);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (!firebaseDiag.isConfigured) {
      return undefined;
    }

    let isMounted = true;
    const unsubscribe = subscribeToAuthState(async (firebaseUser) => {
      if (!isMounted) return;

      if (!firebaseUser) {
        if (!isDemoSessionActive()) {
          setUser(null);
          setManagerProfile(null);
          setIsDemoMode(false);
        }
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const profile = await fetchManagerProfile(firebaseUser.uid);
        if (!isMounted) return;

        if (!isAuthorizedManagerProfile(profile)) {
          await logoutManager();
          if (!isMounted) return;
          setUser(null);
          setManagerProfile(null);
          setAuthError(mapAuthError({ code: 'auth/unauthorized-manager' }));
        } else {
          setUser(firebaseUser);
          setManagerProfile(profile);
          setAuthError('');
        }
      } catch (error) {
        if (!isMounted) return;
        setUser(null);
        setManagerProfile(null);
        setAuthError(mapAuthError(error));
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    });

    return () => {
      isMounted = false;
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, [firebaseDiag.isConfigured]);

  const login = useCallback(async (email, password) => {
    setAuthError('');
    stopDemoSession();
    setIsDemoMode(false);
    const result = await loginManager(email, password);
    setUser(result.user);
    setManagerProfile(result.profile);
    return result;
  }, []);

  const loginDemo = useCallback(() => {
    if (!isDemoEnabled) return;
    setAuthError('');
    startDemoSession();
    setIsDemoMode(true);
    setUser(DEMO_MANAGER_USER);
    setManagerProfile(DEMO_MANAGER_PROFILE);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    setAuthError('');
    if (isDemoSessionActive()) {
      stopDemoSession();
      setIsDemoMode(false);
    }
    await logoutManager();
    setUser(null);
    setManagerProfile(null);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError('');
  }, []);

  const value = useMemo(
    () => ({
      user,
      managerProfile,
      loading,
      authError,
      clearAuthError,
      login,
      loginDemo,
      logout,
      isDemoMode,
      isDemoEnabled,
      isAuthenticated: Boolean(
        (user && isAuthorizedManagerProfile(managerProfile)) || isDemoMode
      ),
      isFirebaseConfigured: firebaseDiag.isConfigured,
    }),
    [
      user,
      managerProfile,
      loading,
      authError,
      clearAuthError,
      login,
      loginDemo,
      logout,
      isDemoMode,
      firebaseDiag.isConfigured,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function useOptionalAuth() {
  return useContext(AuthContext);
}
