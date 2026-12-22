'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { authGet, authPost } from '@/features/auth/auth-api';
import { validNewPassword } from '@/features/auth/validation';
import { AuthField } from '@/features/auth/components/AuthField';
import { showToast } from '@/components/ui/toast/toast';
import { useBackdropDismiss } from '@/hooks/use-backdrop-dismiss';
import { useLocale } from '@/hooks/use-locale';
import { DashboardIcon } from './dashboard-icons';

type Session = { id: string; current: boolean; userAgent: string | null; createdAt: string; lastRefreshAt: string; expiresAt: string };
function deviceName(agent: string | null, fa: boolean): string {
  if (!agent) return fa ? 'دستگاه نامشخص' : 'Unknown device';
  const browser = /Edg\//.test(agent) ? 'Edge' : /OPR\//.test(agent) ? 'Opera' : /SamsungBrowser\//.test(agent) ? 'Samsung Internet' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : (fa ? 'مرورگر نامشخص' : 'Unknown browser');
  const os = /Windows/i.test(agent) ? 'Windows' : /Android/i.test(agent) ? 'Android' : /iPhone|iPad/i.test(agent) ? 'iOS' : /Macintosh/i.test(agent) ? 'macOS' : /Linux/i.test(agent) ? 'Linux' : (fa ? 'سیستم‌عامل نامشخص' : 'Unknown OS');
  return `${browser} · ${os}`;
}
function formattedDate(value: string, language: string): string {
  const date = new Date(value); return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(language === 'fa' ? 'fa-IR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date) : '—';
}
export function DashboardSecurity() {
  const { language } = useLocale(); const fa = language === 'fa';
  const [sessions, setSessions] = useState<Session[] | null>(null), [hasPassword, setHasPassword] = useState<boolean | null>(null), [canSetPassword, setCanSetPassword] = useState(false);
  const [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [confirm, setConfirm] = useState<string | null>(null);
  const [oldPassword, setOldPassword] = useState(''), [password, setPassword] = useState(''), [repeat, setRepeat] = useState('');
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const load = useCallback(async () => {
    try {
      const [list, status] = await Promise.all([authGet<{ data: { sessions: Session[] } }>('security/sessions'), authGet<{ data: { hasPassword: boolean; canSetPassword: boolean } }>('security/password')]);
      setSessions(list.data.sessions); setHasPassword(status.data.hasPassword); setCanSetPassword(status.data.canSetPassword === true); setFailed(false);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);
  useEffect(() => {
    if (!confirm) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    cancelRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      if (openerRef.current?.isConnected) openerRef.current.focus();
    };
  }, [confirm]);
  const backdrop = useBackdropDismiss<HTMLDialogElement>(() => setConfirm(null), busy);
  function openConfirm(target: string, opener: HTMLButtonElement) { openerRef.current = opener; setConfirm(target); }
  async function revoke() {
    if (!confirm || busy) return; setBusy(true);
    try {
      await authPost('security/sessions/revoke', { sessionId: confirm === 'all' ? null : confirm });
      setConfirm(null); showToast({ fa: 'خروج از نشست انجام شد.', en: 'Session signed out.' }, 'success'); await load();
    } catch { showToast({ fa: 'خروج از نشست انجام نشد؛ دوباره تلاش کنید.', en: 'Could not sign out the session. Try again.' }, 'error'); }
    finally { setBusy(false); }
  }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || hasPassword === null || (hasPassword && !oldPassword) || (!hasPassword && !canSetPassword) || !validNewPassword(password) || password !== repeat) return; setBusy(true);
    const initial = !hasPassword;
    try {
      const work = () => initial
        ? authPost('security/password/initial', { newPassword: password, confirmPassword: repeat })
        : authPost('security/password', { currentPassword: oldPassword, newPassword: password });
      if (typeof navigator !== 'undefined' && navigator.locks) await navigator.locks.request('metalearn-auth-refresh', { mode: 'exclusive' }, work); else await work();
      setOldPassword(''); setPassword(''); setRepeat(''); setHasPassword(true); setCanSetPassword(false); showToast(initial ? { fa: 'رمز عبور ثبت شد و نشست‌های دیگر خارج شدند.', en: 'Password set and other sessions were signed out.' } : { fa: 'رمز عبور تغییر کرد و نشست‌های دیگر خارج شدند.', en: 'Password changed and other sessions were signed out.' }, 'success'); await load();
    } catch { showToast(initial ? { fa: 'ثبت رمز تأیید نشد؛ وضعیت حساب را بررسی و دوباره تلاش کن.', en: 'Password setup was not confirmed. Check your account and try again.' } : { fa: 'تغییر رمز انجام نشد؛ رمز فعلی و شرایط رمز جدید را بررسی کنید یا بعداً دوباره تلاش کنید.', en: 'Password change failed. Check your current password and the new password requirements, or try again later.' }, 'error'); if (initial) await load(); }
    finally { setBusy(false); }
  }
  return <>
    <section className="dashboard-profile-card dashboard-security" aria-labelledby="security-sessions-title">
      <div className="dashboard-security__header"><h1 id="security-sessions-title">{fa ? 'نشست‌های فعال' : 'Active sessions'}</h1>
        {sessions && sessions.some(s => !s.current) ? <button type="button" className="dashboard-security__action" disabled={busy} onClick={event => openConfirm('all', event.currentTarget)}>{fa ? 'خروج از بقیه' : 'Sign out others'}</button> : null}</div>
      <p className="dashboard-security__intro">{fa ? 'نشست‌های حسابت را بررسی کن؛ هر نشست ناشناس را خارج کن.' : 'Review your account sessions and sign out any you do not recognize.'}</p>
      {failed ? <div role="alert"><p>{fa ? 'دریافت اطلاعات امنیتی ممکن نشد.' : 'Could not load security details.'}</p><button type="button" className="auth-secondary" onClick={() => void load()}>{fa ? 'تلاش دوباره' : 'Try again'}</button></div> : null}
      {!failed && !sessions ? <p role="status">{fa ? 'در حال دریافت نشست‌ها…' : 'Loading sessions…'}</p> : null}
      <div className="dashboard-security__sessions">{sessions?.map(item => <article key={item.id} className={`dashboard-security__session${item.current ? ' is-current' : ''}`}>
        <span className="dashboard-security__icon"><DashboardIcon name="shield" /></span><div className="dashboard-security__details"><div className="dashboard-security__name"><strong dir="auto">{deviceName(item.userAgent, fa)}</strong>{item.current ? <span className="dashboard-security__badge">{fa ? 'همین نشست' : 'This session'}</span> : null}</div>
        <p>{fa ? 'آخرین نوسازی نشست: ' : 'Last session refresh: '}{formattedDate(item.lastRefreshAt, language)}</p>
        </div>
        {!item.current ? <button type="button" className="dashboard-security__action" disabled={busy} onClick={event => openConfirm(item.id, event.currentTarget)}>{fa ? 'خروج' : 'Sign out'}</button> : null}
      </article>)}</div>
      {confirm ? <dialog {...backdrop} ref={dialogRef} className="dashboard-security__confirm" role="alertdialog" aria-modal="true" aria-labelledby="security-confirm-title" onCancel={event => { event.preventDefault(); if (!busy) setConfirm(null); }}>
        <span className="dashboard-security__confirm-icon" aria-hidden="true"><DashboardIcon name="shield" /></span>
        <p id="security-confirm-title">{confirm === 'all' ? (fa ? 'از همه نشست‌های دیگر خارج شویم؟' : 'Sign out all other sessions?') : (fa ? 'از این نشست خارج شویم؟' : 'Sign out this session?')}</p>
        <div><button type="button" className="auth-secondary" ref={cancelRef} disabled={busy} onClick={() => setConfirm(null)}>{fa ? 'انصراف' : 'Cancel'}</button><button type="button" className="dash-button" disabled={busy} onClick={() => void revoke()}>{fa ? 'تأیید خروج' : 'Confirm sign out'}</button></div>
      </dialog> : null}
    </section>
    <section className="dashboard-profile-card dashboard-security" aria-labelledby="security-password-title">
      <h2 id="security-password-title">{hasPassword === false && canSetPassword ? (fa ? 'ساخت رمز عبور' : 'Set password') : (fa ? 'تغییر رمز عبور' : 'Change password')}</h2>
      {hasPassword === false && !canSetPassword ? <p className="dashboard-security__intro">{fa ? 'برای این حساب رمز عبوری ثبت نشده است.' : 'No password is set for this account.'}</p> : null}
      {hasPassword === true || (hasPassword === false && canSetPassword) ? <form className="auth-form dashboard-security__form" onSubmit={changePassword}>
        <p className="dashboard-security__intro">{hasPassword ? (fa ? 'با تغییر رمز، نشست‌های دیگر از حساب خارج می‌شوند.' : 'Changing your password signs out the other sessions.') : (fa ? 'برای حساب گوگلی خود رمز تعیین کن؛ نشست‌های دیگر خارج می‌شوند.' : 'Set a password for your Google account; other sessions will be signed out.')}</p>
        {!hasPassword ? <p className="dashboard-security__hint">{fa ? 'برای ورود با رمز، ایمیل یا شماره تأییدشده لازم است.' : 'A verified email or phone is required to sign in with a password.'}</p> : null}
        {hasPassword ? <AuthField id="security-current-password" name="current-password" type="password" icon="lock" showLabel label={fa ? 'رمز فعلی' : 'Current password'} value={oldPassword} onChange={setOldPassword} autoComplete="current-password" required disabled={busy} /> : null}
        <AuthField id="security-new-password" name="new-password" type="password" icon="lock" showLabel label={fa ? 'رمز جدید' : 'New password'} value={password} onChange={setPassword} autoComplete="new-password" required disabled={busy} />
        <p className="dashboard-security__hint">{fa ? '۱۵ تا ۱۲۸ نویسه، شامل حروف بزرگ و کوچک انگلیسی و عدد.' : '15–128 characters including uppercase, lowercase and a number.'}</p>
        <AuthField id="security-repeat-password" name="confirm-password" type="password" icon="lock" showLabel label={fa ? 'تکرار رمز' : 'Confirm password'} value={repeat} onChange={setRepeat} autoComplete="new-password" required disabled={busy} />
        <button className="dash-button" type="submit" disabled={busy || (hasPassword && !oldPassword) || !validNewPassword(password) || password !== repeat}>{hasPassword ? (fa ? 'تغییر رمز' : 'Change password') : (fa ? 'ثبت رمز' : 'Set password')}</button>
      </form> : null}
    </section>
  </>;
}
