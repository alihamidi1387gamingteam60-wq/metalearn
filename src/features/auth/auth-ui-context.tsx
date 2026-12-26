'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { authPost, currentUser, type AuthRole, type AuthUser } from './auth-api';
import { useBackdropDismiss } from '@/hooks/use-backdrop-dismiss';
import { useLocale } from '@/hooks/use-locale';
import './sign-out-confirm.css';
import { createSessionRevalidator } from './session-revalidator';

export type EmailVerificationState = 'none' | 'unverified' | 'pending' | 'verified';

export interface AuthUIProfile {
  userId: string | null;
  createdAt: string | null;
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
  requestSignOut: () => Promise<boolean>;
  markModalOpenedInApp: () => void;
  consumeModalOpenedInApp: () => boolean;
}

const EMPTY_PROFILE: AuthUIProfile = {
  userId: null,
  createdAt: null,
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
  const { language } = useLocale();
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signOutBusy, setSignOutBusy] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const signOutRequest = useRef<{resolve:(value:boolean)=>void; reject:(error:unknown)=>void} | null>(null);
  const signOutLock = useRef(false);
  const modalFromAppRef = useRef(false);
  const authGeneration = useRef(0);
  const setAuthenticatedUser = useCallback((user: AuthUser) => {
    authGeneration.current += 1;
    setIsSignedIn(true);
    setSessionStatus('ready');
    setProfile({ userId: user.id, createdAt: user.createdAt ?? null, roles: user.roles ?? [], fullName: user.displayName, avatarId: user.avatarId ?? null, avatarPhotoKey: user.avatarPhotoKey ?? null, phone: user.phone ?? '', phoneVerified: user.phoneVerified, email: user.email ?? '', emailStatus: user.email ? (user.emailVerified ? 'verified' : 'unverified') : 'none' });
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

  const requestSignOut = useCallback((): Promise<boolean> => {
    if (signOutRequest.current) return Promise.resolve(false);
    return new Promise((resolve, reject) => { signOutRequest.current = {resolve, reject}; setSignOutOpen(true); });
  }, []);
  const cancelSignOut = useCallback(() => {
    if (signOutLock.current) return;
    const request = signOutRequest.current; signOutRequest.current = null; setSignOutOpen(false); request?.resolve(false);
  }, []);
  const signOutBackdrop = useBackdropDismiss<HTMLDialogElement>(cancelSignOut, signOutBusy);
  const confirmSignOut = useCallback(async () => {
    if (signOutLock.current || !signOutRequest.current) return;
    signOutLock.current = true; setSignOutBusy(true);
    try {
      await signOut();
      const request = signOutRequest.current; signOutRequest.current = null; setSignOutOpen(false); request?.resolve(true);
    } catch (error) {
      const request = signOutRequest.current; signOutRequest.current = null; setSignOutOpen(false); request?.reject(error);
    } finally { signOutLock.current = false; setSignOutBusy(false); }
  }, [signOut]);
  useEffect(() => {
    if (!signOutOpen) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal(); cancelRef.current?.focus();
    return () => { if (dialog.open) dialog.close(); };
  }, [signOutOpen]);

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
    requestSignOut,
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
    requestSignOut
  ]);

  return <AuthUIContext.Provider value={value}>{children}
    {signOutOpen && <dialog {...signOutBackdrop} ref={dialogRef} className="sign-out-confirm" aria-modal="true" aria-labelledby="sign-out-confirm-title" onCancel={event => { event.preventDefault(); cancelSignOut(); }}>
      <span className="sign-out-confirm__icon" aria-hidden="true">↪</span>
      <h2 id="sign-out-confirm-title">{language === 'fa' ? 'از حساب خارج می‌شوید؟' : 'Sign out of your account?'}</h2>
      <p>{language === 'fa' ? 'برای ورود دوباره به حسابت باید مجدداً وارد شوی.' : 'You will need to sign in again to access your account.'}</p>
      <div className="sign-out-confirm__actions"><button ref={cancelRef} type="button" disabled={signOutBusy} onClick={cancelSignOut}>{language === 'fa' ? 'انصراف' : 'Cancel'}</button><button className="sign-out-confirm__submit" type="button" disabled={signOutBusy} onClick={() => void confirmSignOut()}>{signOutBusy ? (language === 'fa' ? 'در حال خروج…' : 'Signing out…') : (language === 'fa' ? 'تأیید خروج' : 'Confirm sign out')}</button></div>
    </dialog>}
  </AuthUIContext.Provider>;
}

export function useAuthUI(): AuthUIContextValue {
  const context = useContext(AuthUIContext);
  if (!context) throw new Error('useAuthUI must be used inside AuthUIProvider');
  return context;
}
