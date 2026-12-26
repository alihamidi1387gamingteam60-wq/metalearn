'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { showToast } from '@/components/ui/toast/toast';
import { AccountAvatar } from '@/components/ui/avatar/AccountAvatar';
import { authPost, currentUser, AuthApiError } from '@/features/auth/auth-api';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { isValidFullName } from '@/features/auth/validation';
import { ProfileEmailCard } from '@/features/auth/components/ProfileEmailCard';
import { useLocale } from '@/hooks/use-locale';
import { DashboardIcon } from './dashboard-icons';

function AvatarSelector() {
  const { language } = useLocale();
  const fa = language === 'fa';
  const { profile, setAuthenticatedUser, clearAuthenticatedUser } = useAuthUI();
  const [selected, setSelected] = useState<number | null>(null);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const name = nameDraft ?? profile.fullName;
  const nameChanged = name.trim() !== profile.fullName;
  const avatarChanged = selected !== null && (selected !== profile.avatarId || Boolean(profile.avatarPhotoKey));
  const nameValid = isValidFullName(name) && !/[\u0000-\u001f\u007f]/u.test(name) && name.length <= 240;
  const [busy, setBusy] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  async function save() {
    if (busy || (!nameChanged && !avatarChanged) || (nameChanged && !nameValid)) return;
    setBusy(true);
    try {
      const changes = { ...(nameChanged ? { displayName: name.trim() } : {}), ...(avatarChanged ? { avatarId: selected } : {}) };
      await authPost('profile/settings', changes);
      try {
        const user = await currentUser();
        if (!user) {
          clearAuthenticatedUser();
          showToast({ fa: 'برای ادامه دوباره وارد شوید.', en: 'Sign in again to continue.' }, 'info');
          return;
        }
        setAuthenticatedUser(user);
        setSelected(null);
        setNameDraft(null);
        showToast({ fa: 'تغییرات ذخیره شد.', en: 'Changes saved.' }, 'success');
      } catch {
        showToast({ fa: 'تغییرات ذخیره شد؛ برای نمایش آن صفحه را دوباره بارگذاری کنید.', en: 'Changes saved; reload to see them.' }, 'info');
      }
    } catch {
      showToast({ fa: 'ثبت تغییرات انجام نشد؛ دوباره تلاش کنید.', en: 'Could not save changes. Please try again.' }, 'error');
    } finally {
      setBusy(false);
    }
  }
  async function uploadPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast({ fa: 'فرمت عکس باید JPG، PNG یا WebP باشد.', en: 'Choose a JPG, PNG or WebP image.' },
        'error',
      );
      return;
    }
    if (file.size === 0 || file.size > 3 * 1024 * 1024) {
      showToast({ fa: 'حجم عکس باید بیشتر از صفر و حداکثر ۳ مگابایت باشد.', en: 'Image must be non-empty and at most 3 MB.' },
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
          showToast({ fa: 'برای ادامه دوباره وارد شوید.', en: 'Sign in again to continue.' },
            'info',
          );
          return;
        }
        setAuthenticatedUser(user);
        showToast({ fa: 'عکس پروفایل ذخیره شد.', en: 'Profile photo saved.' },
          'success',
        );
      } catch {
        showToast({ fa: 'عکس ذخیره شد؛ برای نمایش آن صفحه را دوباره بارگذاری کنید.', en: 'Photo saved; reload to see it.' },
          'info',
        );
      }
    } catch (error) {
      const status = error instanceof AuthApiError && error.stage === 'request' ? error.status : 0;
      const message = status === 413
        ? { fa: 'حجم عکس نباید بیشتر از ۳ مگابایت باشد.', en: 'Image must be at most 3 MB.' }
        : status === 400
          ? { fa: 'عکس معتبر نیست؛ JPG، PNG یا WebP با ابعاد مجاز انتخاب کنید.', en: 'Invalid image; choose a JPG, PNG or WebP within the size limits.' }
          : error instanceof AuthApiError && error.code === 'BUSY'
            ? { fa: 'ظرفیت پردازش عکس موقتاً پر است؛ کمی بعد دوباره تلاش کنید.', en: 'Photo processing capacity is temporarily full. Please try again later.' }
          : status === 429
            ? { fa: 'تعداد درخواست‌ها زیاد است؛ بعداً تلاش کنید.', en: 'Too many uploads; try again later.' }
            : { fa: 'ذخیره عکس انجام نشد؛ اتصال یا وضعیت سرور را بررسی و دوباره تلاش کنید.', en: 'Could not save the photo; check your connection or server and retry.' };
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
            loading="eager"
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
            <AccountAvatar avatarId={id} loading="eager" />
          </label>
        ))}
      </div>
      <div className="dashboard-profile-name">
        <label htmlFor="profile-display-name">{fa ? 'نام و نام خانوادگی' : 'Full name'}</label>
        <input id="profile-display-name" value={name} onChange={event => setNameDraft(event.target.value)} maxLength={240} disabled={busy} aria-invalid={nameChanged && !nameValid} aria-describedby={nameChanged && !nameValid ? 'profile-name-error' : undefined} />
        {nameChanged && !nameValid ? <p id="profile-name-error" role="alert">{fa ? 'نام باید بین ۶ تا ۱۲۰ نویسه و بدون نویسه کنترلی باشد.' : 'Name must be 6–120 characters without control characters.'}</p> : null}
      </div>
      <div className="dashboard-avatar-actions">
        <button
          className="dash-button"
          type="button"
          onClick={() => void save()}
          disabled={busy || (!nameChanged && !avatarChanged) || (nameChanged && !nameValid)}
        >
          {busy
            ? fa
              ? 'در حال ذخیره…'
              : 'Saving…'
            : fa
              ? 'ثبت تغییرات'
              : 'Save changes'}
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
            <h2>{fa ? 'اطلاعات حساب' : 'Account details'}</h2>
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
        <ProfileEmailCard showNavigation={false} />
      </section>
    </>
  );
}
