'use client';
import {guardedPush} from '@/lib/navigation/guarded-navigation';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AccountAvatar } from '@/components/ui/avatar/AccountAvatar';
import { Icon } from '@/components/ui/icon/Icon';
import { showToast } from '@/components/ui/toast/toast';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';

export function AccountMenu() {
  const { profile, requestSignOut } = useAuthUI();
  const { language } = useLocale();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const mouseOver = useRef(false);
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  async function logout() {
    if (busy) return;
    setBusy(true);
    try {
      if (!await requestSignOut()) return;
      setOpen(false);
      showToast({ fa: 'از حساب خارج شدید.', en: 'Signed out.' }, 'success');
      if ((pathname.startsWith('/dashboard') || pathname.startsWith('/admin'))) guardedPush(router,'/');
    } catch {
      showToast({ fa: 'خروج انجام نشد؛ دوباره تلاش کنید.', en: 'Sign-out failed. Please try again.' },
        'error',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="account-menu"
      ref={wrapper}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') {
          mouseOver.current = true;
          setOpen(true);
        }
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') {
          mouseOver.current = false;
          if (!wrapper.current?.querySelector('.account-menu__panel')?.contains(document.activeElement)) {
            setOpen(false);
          }
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget) && !mouseOver.current) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className="auth-button auth-button--link account-menu__trigger"
        aria-expanded={open}
        aria-controls="account-menu-panel"
        onClick={(event) => setOpen((wasOpen) => (event.detail > 0 && mouseOver.current ? true : !wasOpen))}
      >
        <span className="account-menu__trigger-avatar"><AccountAvatar avatarId={profile.avatarId} avatarPhotoKey={profile.avatarPhotoKey} loading="eager" /></span>
        <span>{language === 'fa' ? 'حساب کاربری' : 'Account'}</span>
      </button>
      {open && (
        <div className="account-menu__panel" id="account-menu-panel">
          <div className="account-menu__identity">
            <span className="account-menu__avatar">
              <AccountAvatar avatarId={profile.avatarId} avatarPhotoKey={profile.avatarPhotoKey} loading="eager" />
            </span>
            <div>
              <strong>{profile.fullName}</strong>
              <small>{language === 'fa' ? 'حساب متالرن' : 'MetaLearn account'}</small>
            </div>
          </div>
          <Link href="/dashboard" className="account-menu__item" onClick={() => setOpen(false)}>
            <Icon name="user" />
            <span>{language === 'fa' ? 'پیشخوان' : 'Dashboard'}</span>
          </Link>
          {(profile.roles.includes('owner') || profile.roles.includes('admin')) && (
            <Link href="/admin" className="account-menu__item" onClick={() => setOpen(false)}>
              <Icon name="shield" />
              <span>{language === 'fa' ? 'پنل ادمین' : 'Admin panel'}</span>
            </Link>
          )}
          <div className="account-menu__divider" />
          <button
            type="button"
            className="account-menu__item account-menu__logout"
            disabled={busy}
            onClick={() => void logout()}
          >
            <Icon name="arrow-start" />
            <span>{language === 'fa' ? 'خروج از حساب' : 'Sign out'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
