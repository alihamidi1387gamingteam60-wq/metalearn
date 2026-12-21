'use client';

import { useState } from 'react';
import { showToast } from '@/components/ui/toast/toast';
import { AccountAvatar } from '@/components/ui/avatar/AccountAvatar';
import { authPost, currentUser } from '@/features/auth/auth-api';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { ProfileEmailCard } from '@/features/auth/components/ProfileEmailCard';
import { useLocale } from '@/hooks/use-locale';
import { DashboardIcon } from './dashboard-icons';

function AvatarSelector() {
  const { language } = useLocale();
  const fa = language === 'fa';
  const { profile, setAuthenticatedUser, clearAuthenticatedUser } = useAuthUI();
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  async function save() {
    if (selected === null || busy) return;
    setBusy(true);
    try {
      await authPost('profile/avatar', { avatarId: selected });
      try {
        const user = await currentUser();
        if (!user) { clearAuthenticatedUser(); showToast(fa ? 'برای ادامه دوباره وارد شوید.' : 'Sign in again to continue.', 'info'); return; }
        setAuthenticatedUser(user);
        showToast(fa ? 'آواتار ذخیره شد.' : 'Avatar saved.', 'success');
      } catch {
        showToast(fa ? 'آواتار ذخیره شد؛ برای نمایش آن صفحه را دوباره بارگذاری کنید.' : 'Avatar saved; reload to see it.', 'info');
      }
    } catch {
      showToast(fa ? 'ذخیره آواتار انجام نشد؛ دوباره تلاش کنید.' : 'Could not save the avatar. Please try again.', 'error');
    } finally { setBusy(false); }
  }
  return (
    <section className="dashboard-profile-card" aria-labelledby="avatar-heading">
      <h1 id="avatar-heading" className="dashboard-avatar-heading">{fa ? 'انتخاب آواتار' : 'Choose an avatar'}</h1>
      <div className="dashboard-avatar-choices" role="radiogroup" aria-label={fa ? 'آواتارها' : 'Avatars'}>
        {Array.from({ length: 8 }, (_, index) => index + 1).map(id => (
          <label className="dashboard-avatar-choice" key={id}>
            <input type="radio" name="avatar" value={id} checked={(selected ?? profile.avatarId) === id} onChange={() => setSelected(id)} disabled={busy} aria-label={fa ? `آواتار ${id}` : `Avatar ${id}`} />
            <AccountAvatar avatarId={id} />
          </label>
        ))}
      </div>
      <div className="dashboard-avatar-actions">
        <button className="dash-button" type="button" onClick={() => void save()} disabled={busy || selected === null || selected === profile.avatarId}>
          {busy ? (fa ? 'در حال ذخیره…' : 'Saving…') : (fa ? 'ثبت آواتار' : 'Save avatar')}
        </button>
      </div>
    </section>
  );
}

export function DashboardProfile() {
  const { language } = useLocale();
  const fa = language === 'fa';
  return (
    <>
      <AvatarSelector />
      <section className="dashboard-profile-card dashboard-contact-card">
        <div className="dashboard-profile-card__heading">
          <div>
            <h2>{fa ? 'راه‌های ارتباطی' : 'Contact details'}</h2>
            <p>{fa ? 'شماره همراه و ایمیل ثبت‌شده در حساب خودت را بررسی کن.' : 'Review your account phone number and email address.'}</p>
          </div>
          <span className="dashboard-profile-card__icon"><DashboardIcon name="shield" /></span>
        </div>
        <ProfileEmailCard />
      </section>
    </>
  );
}
