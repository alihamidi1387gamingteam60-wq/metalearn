'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { showToast } from '@/components/ui/toast/toast';
import { AccountAvatar } from '@/components/ui/avatar/AccountAvatar';
import { authPost, currentUser, AuthApiError } from '@/features/auth/auth-api';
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
  const photoInput = useRef<HTMLInputElement>(null);
  async function save() {
    if (selected === null || busy) return;
    setBusy(true);
    try {
      await authPost('profile/avatar', { avatarId: selected });
      try {
        const user = await currentUser();
        if (!user) {
          clearAuthenticatedUser();
          showToast(
            fa ? 'برای ادامه دوباره وارد شوید.' : 'Sign in again to continue.',
            'info',
          );
          return;
        }
        setAuthenticatedUser(user);
        showToast(fa ? 'آواتار ذخیره شد.' : 'Avatar saved.', 'success');
      } catch {
        showToast(
          fa
            ? 'آواتار ذخیره شد؛ برای نمایش آن صفحه را دوباره بارگذاری کنید.'
            : 'Avatar saved; reload to see it.',
          'info',
        );
      }
    } catch {
      showToast(
        fa
          ? 'ذخیره آواتار انجام نشد؛ دوباره تلاش کنید.'
          : 'Could not save the avatar. Please try again.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }
  async function uploadPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast(
        fa
          ? 'فرمت عکس باید JPG، PNG یا WebP باشد.'
          : 'Choose a JPG, PNG or WebP image.',
        'error',
      );
      return;
    }
    if (file.size === 0 || file.size > 3 * 1024 * 1024) {
      showToast(
        fa
          ? 'حجم عکس باید بیشتر از صفر و حداکثر ۳ مگابایت باشد.'
          : 'Image must be non-empty and at most 3 MB.',
        'error',
      );
      return;
    }
    setBusy(true);
    const form = new FormData();
    form.append('photo', file);
    try {
      await authPost('profile/photo', form);
      setSelected(null);
      try {
        const user = await currentUser();
        if (!user) {
          clearAuthenticatedUser();
          showToast(
            fa ? 'برای ادامه دوباره وارد شوید.' : 'Sign in again to continue.',
            'info',
          );
          return;
        }
        setAuthenticatedUser(user);
        showToast(
          fa ? 'عکس پروفایل ذخیره شد.' : 'Profile photo saved.',
          'success',
        );
      } catch {
        showToast(
          fa
            ? 'عکس ذخیره شد؛ برای نمایش آن صفحه را دوباره بارگذاری کنید.'
            : 'Photo saved; reload to see it.',
          'info',
        );
      }
    } catch (error) {
      const status = error instanceof AuthApiError && error.stage === 'request' ? error.status : 0;
      const message =
        status === 413
          ? fa
            ? 'حجم عکس نباید بیشتر از ۳ مگابایت باشد.'
            : 'Image must be at most 3 MB.'
          : status === 400
            ? fa
              ? 'عکس معتبر نیست؛ JPG، PNG یا WebP با ابعاد مجاز انتخاب کنید.'
              : 'Invalid image; choose a JPG, PNG or WebP within the size limits.'
            : status === 429
              ? fa
                ? 'تعداد درخواست‌ها زیاد است؛ بعداً تلاش کنید.'
                : 'Too many uploads; try again later.'
              : fa
                ? 'ذخیره عکس انجام نشد؛ اتصال یا وضعیت سرور را بررسی و دوباره تلاش کنید.'
                : 'Could not save the photo; check your connection or server and retry.';
      showToast(message, 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="dashboard-profile-card"
      aria-labelledby="avatar-heading"
    >
      <div className="dashboard-photo-row">
        <span className="dashboard-avatar-large">
          <AccountAvatar
            avatarId={profile.avatarId}
            avatarPhotoKey={profile.avatarPhotoKey}
          />
        </span>
        <div>
          <h2>{fa ? 'تصویر پروفایل' : 'Profile picture'}</h2>
          <p>
            {fa
              ? 'JPG، PNG یا WebP؛ حداکثر ۳ مگابایت و ۲۰ مگاپیکسل، هر ضلع حداکثر ۸۰۰۰ پیکسل.'
              : 'JPG, PNG or WebP; up to 3 MB, 20 megapixels and 8000 pixels per side.'}
          </p>
          <input
            ref={photoInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="dashboard-photo-input"
            onChange={(event) => void uploadPhoto(event)}
            aria-label={fa ? 'انتخاب عکس پروفایل' : 'Choose profile photo'}
            disabled={busy}
          />
          <button
            className="dashboard-photo-button"
            type="button"
            disabled={busy}
            onClick={() => photoInput.current?.click()}
          >
            <DashboardIcon name="camera" />
            {busy
              ? fa
                ? 'در حال ذخیره…'
                : 'Saving…'
              : fa
                ? 'انتخاب عکس'
                : 'Choose photo'}
          </button>
        </div>
      </div>
      <h1 id="avatar-heading" className="dashboard-avatar-heading">
        {fa ? 'انتخاب آواتار' : 'Choose an avatar'}
      </h1>
      <div
        className="dashboard-avatar-choices"
        role="radiogroup"
        aria-label={fa ? 'آواتارها' : 'Avatars'}
      >
        {Array.from({ length: 8 }, (_, index) => index + 1).map((id) => (
          <label className="dashboard-avatar-choice" key={id}>
            <input
              type="radio"
              name="avatar"
              value={id}
              checked={(selected ?? profile.avatarId) === id}
              onChange={() => setSelected(id)}
              disabled={busy}
              aria-label={fa ? `آواتار ${id}` : `Avatar ${id}`}
            />
            <AccountAvatar avatarId={id} />
          </label>
        ))}
      </div>
      <div className="dashboard-avatar-actions">
        <button
          className="dash-button"
          type="button"
          onClick={() => void save()}
          disabled={busy || selected === null || selected === profile.avatarId}
        >
          {busy
            ? fa
              ? 'در حال ذخیره…'
              : 'Saving…'
            : fa
              ? 'ثبت آواتار'
              : 'Save avatar'}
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
            <p>
              {fa
                ? 'شماره همراه و ایمیل ثبت‌شده در حساب خودت را بررسی کن.'
                : 'Review your account phone number and email address.'}
            </p>
          </div>
          <span className="dashboard-profile-card__icon">
            <DashboardIcon name="shield" />
          </span>
        </div>
        <ProfileEmailCard />
      </section>
    </>
  );
}
