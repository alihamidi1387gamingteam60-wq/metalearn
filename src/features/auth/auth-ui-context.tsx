'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { authPost, currentUser, type AuthRole, type AuthUser } from './auth-api';
import { createSessionRevalidator } from './session-revalidator';

export type EmailVerificationState = 'none' | 'unverified' | 'pending' | 'verified';

export interface AuthUIProfile {
  roles: AuthRole[];
  fullName: string;
  avatarId: number | null;
  avatarPhotoKey: string | null;
  phone: string;
  phoneVerified: boolean;
  email: string;
  emailStatus: EmailVerificationState;
}

interface AuthUIContextValue {
  isSignedIn: boolean;
  sessionStatus: 'loading' | 'ready' | 'error';
  retrySession: () => void;
  profile: AuthUIProfile;
  setAuthenticatedUser: (user: AuthUser) => void;
  clearAuthenticatedUser: () => void;
  signOut: () => Promise<void>;
  markModalOpenedInApp: () => void;
  consumeModalOpenedInApp: () => boolean;
}

const EMPTY_PROFILE: AuthUIProfile = {
  roles: [],
  fullName: '',
  avatarId: null,
  avatarPhotoKey: null,
  phone: '',
  phoneVerified: false,
  email: '',
  emailStatus: 'none'
};

const AuthUIContext = createContext<AuthUIContextValue | null>(null);

/** Session state is hydrated from the backend, never inferred from form inputs. */
export function AuthUIProvider({ children }: { children: ReactNode }) {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [sessionStatus, setSessionStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [profile, setProfile] = useState<AuthUIProfile>(EMPTY_PROFILE);
  const modalFromAppRef = useRef(false);
  const authGeneration = useRef(0);
  const setAuthenticatedUser = useCallback((user: AuthUser) => {
    authGeneration.current += 1;
    setIsSignedIn(true);
    setSessionStatus('ready');
    setProfile({ roles: user.roles ?? [], fullName: user.displayName, avatarId: user.avatarId ?? null, avatarPhotoKey: user.avatarPhotoKey ?? null, phone: user.phone ?? '', phoneVerified: user.phoneVerified, email: user.email ?? '', emailStatus: user.email ? (user.emailVerified ? 'verified' : 'unverified') : 'none' });
  }, []);
  const retrySession = useCallback(() => {
    const generation = authGeneration.current;
    setSessionStatus('loading');
    void currentUser().then(user => {
      if (generation !== authGeneration.current) return;
      if (user) setAuthenticatedUser(user);
      else setSessionStatus('ready');
    }).catch(() => {
      if (generation === authGeneration.current) setSessionStatus('error');
    });
  }, [setAuthenticatedUser]);
  useEffect(() => {
    // The generation guard prevents stale hydration from overwriting a newer login/logout.
    const generation = authGeneration.current;
    let active = true;
    void currentUser().then(user => {
      if (!active || generation !== authGeneration.current) return;
      if (user) setAuthenticatedUser(user);
      else setSessionStatus('ready');
    }).catch(() => { if (active && generation === authGeneration.current) setSessionStatus('error'); });
    return () => { active = false; };
  }, [setAuthenticatedUser]);

  const clearAuthenticatedUser = useCallback(() => {
    authGeneration.current += 1;
    setIsSignedIn(false);
    setSessionStatus('ready');
    setProfile(EMPTY_PROFILE);
  }, []);

  useEffect(() => {
    if (!isSignedIn) return;
    const monitor = createSessionRevalidator({
      check: currentUser,
      generation: () => authGeneration.current,
      onUser: setAuthenticatedUser,
      onInvalid: clearAuthenticatedUser
    });
    const checkVisible = () => { if (document.visibilityState === 'visible') void monitor.check(); };
    window.addEventListener('focus', checkVisible);
    document.addEventListener('visibilitychange', checkVisible);
    const timer = window.setInterval(checkVisible, 30_000);
    return () => {
      monitor.stop();
      window.clearInterval(timer);
      window.removeEventListener('focus', checkVisible);
      document.removeEventListener('visibilitychange', checkVisible);
    };
  }, [isSignedIn, setAuthenticatedUser, clearAuthenticatedUser]);

  const signOut = useCallback(async () => {
    await authPost('logout', {});
    clearAuthenticatedUser();
  }, [clearAuthenticatedUser]);

  const markModalOpenedInApp = useCallback(() => {
    modalFromAppRef.current = true;
  }, []);

  const consumeModalOpenedInApp = useCallback(() => {
    const value = modalFromAppRef.current;
    modalFromAppRef.current = false;
    return value;
  }, []);

  const value = useMemo<AuthUIContextValue>(() => ({
    isSignedIn,
    sessionStatus,
    retrySession,
    profile,
    setAuthenticatedUser,
    clearAuthenticatedUser,
    signOut,
    markModalOpenedInApp,
    consumeModalOpenedInApp
  }), [
    clearAuthenticatedUser,
    consumeModalOpenedInApp,
    isSignedIn,
    markModalOpenedInApp,
    profile,
    retrySession,
    sessionStatus,
    setAuthenticatedUser,
    signOut
  ]);

  return <AuthUIContext.Provider value={value}>{children}</AuthUIContext.Provider>;
}

export function useAuthUI(): AuthUIContextValue {
  const context = useContext(AuthUIContext);
  if (!context) throw new Error('useAuthUI must be used inside AuthUIProvider');
  return context;
}
