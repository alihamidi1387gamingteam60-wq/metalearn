'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

export type EmailVerificationState = 'none' | 'unverified' | 'pending' | 'verified';

export interface AuthUIProfile {
  fullName: string;
  phone: string;
  email: string;
  emailStatus: EmailVerificationState;
}

interface AuthUIContextValue {
  isSignedIn: boolean;
  profile: AuthUIProfile;
  completeRegistration: (data: { fullName: string; phone: string; email: string }) => void;
  completePhoneLogin: (phone: string) => void;
  completeEmailLogin: (email: string) => void;
  setEmail: (email: string) => void;
  markEmailPending: () => void;
  markEmailVerified: () => void;
  signOut: () => void;
  markModalOpenedInApp: () => void;
  consumeModalOpenedInApp: () => boolean;
}

const EMPTY_PROFILE: AuthUIProfile = {
  fullName: '',
  phone: '',
  email: '',
  emailStatus: 'none'
};

const AuthUIContext = createContext<AuthUIContextValue | null>(null);

/** Short UI-only delay for form submitting/loading feedback (no network/backend calls). */
export function waitUiFeedback(ms = 420): Promise<void> {
  return new Promise(resolve => {
    window.setTimeout(resolve, ms);
  });
}

/**
 * Holds non-sensitive frontend UI state across SPA route transitions so
 * registration -> phone verification -> profile email verification flow stays
 * coherent without any backend service or password storage.
 */
export function AuthUIProvider({ children }: { children: ReactNode }) {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [profile, setProfile] = useState<AuthUIProfile>(EMPTY_PROFILE);
  const modalFromAppRef = useRef(false);

  const completeRegistration = useCallback((data: { fullName: string; phone: string; email: string }) => {
    const trimmedEmail = data.email.trim();
    setProfile({
      fullName: data.fullName.trim(),
      phone: data.phone.trim(),
      email: trimmedEmail,
      emailStatus: trimmedEmail ? 'pending' : 'none'
    });
    setIsSignedIn(true);
  }, []);

  const completePhoneLogin = useCallback((phone: string) => {
    setProfile(previous => ({
      ...previous,
      phone: phone.trim()
    }));
    setIsSignedIn(true);
  }, []);

  const completeEmailLogin = useCallback((email: string) => {
    setProfile(previous => ({
      ...previous,
      email: email.trim(),
      emailStatus: 'verified'
    }));
    setIsSignedIn(true);
  }, []);

  const setEmail = useCallback((email: string) => {
    const trimmed = email.trim();
    setProfile(previous => ({
      ...previous,
      email: trimmed,
      emailStatus: trimmed ? 'pending' : 'none'
    }));
  }, []);

  const markEmailPending = useCallback(() => {
    setProfile(previous => (previous.email ? { ...previous, emailStatus: 'pending' } : previous));
  }, []);

  const markEmailVerified = useCallback(() => {
    setProfile(previous => (previous.email ? { ...previous, emailStatus: 'verified' } : previous));
  }, []);

  const signOut = useCallback(() => {
    setIsSignedIn(false);
    setProfile(EMPTY_PROFILE);
  }, []);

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
    profile,
    completeRegistration,
    completePhoneLogin,
    completeEmailLogin,
    setEmail,
    markEmailPending,
    markEmailVerified,
    signOut,
    markModalOpenedInApp,
    consumeModalOpenedInApp
  }), [
    completeEmailLogin,
    completePhoneLogin,
    completeRegistration,
    consumeModalOpenedInApp,
    isSignedIn,
    markEmailPending,
    markEmailVerified,
    markModalOpenedInApp,
    profile,
    setEmail,
    signOut
  ]);

  return <AuthUIContext.Provider value={value}>{children}</AuthUIContext.Provider>;
}

export function useAuthUI(): AuthUIContextValue {
  const context = useContext(AuthUIContext);
  if (!context) throw new Error('useAuthUI must be used inside AuthUIProvider');
  return context;
}
