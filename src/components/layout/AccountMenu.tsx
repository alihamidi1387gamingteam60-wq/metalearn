'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon/Icon';
import { showToast } from '@/components/ui/toast/toast';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';

export function AccountMenu() {
  const { profile, signOut } = useAuthUI();
  const { language } = useLocale();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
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
      await signOut();
      setOpen(false);
      showToast(language === 'fa' ? 'از حساب خارج شدید.' : 'Signed out.', 'success');
      if (pathname.startsWith('/dashboard')) router.push('/');
    } catch {
      showToast(
        language === 'fa' ? 'خروج انجام نشد؛ دوباره تلاش کنید.' : 'Sign-out failed. Please try again.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="account-menu" ref={wrapper}>
      <button
        ref={button}
        type="button"
        className="auth-button auth-button--link account-menu__trigger"
        aria-expanded={open}
        aria-controls="account-menu-panel"
        onClick={() => setOpen(!open)}
      >
        <Icon name="user" />
        <span>{language === 'fa' ? 'حساب کاربری' : 'Account'}</span>
        <span className="account-menu__chevron" aria-hidden="true">
          ⌄
        </span>
      </button>
      {open && (
        <div className="account-menu__panel" id="account-menu-panel">
          <div className="account-menu__identity">
            <span className="account-menu__avatar">
              <Icon name="user" />
            </span>
            <div>
              <strong>{profile.fullName}</strong>
              <small>{language === 'fa' ? 'حساب متالرن' : 'MetaLearn account'}</small>
            </div>
          </div>
          <Link href="/dashboard" className="account-menu__item" onClick={() => setOpen(false)}>
            <Icon name="user" />
            <span>{language === 'fa' ? 'پنل پایه' : 'My dashboard'}</span>
            <span className="account-menu__arrow" aria-hidden="true">
              ←
            </span>
          </Link>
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
