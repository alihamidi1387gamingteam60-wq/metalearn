'use client';

import { useState, type FormEvent } from 'react';
import { showToast } from '@/components/ui/toast/toast';
import { authPost, currentUser, AuthApiError } from '@/features/auth/auth-api';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { ProfileEmailCard } from '@/features/auth/components/ProfileEmailCard';
import { useLocale } from '@/hooks/use-locale';
import { DashboardIcon } from './dashboard-icons';

function NameEditor({ initialName }: { initialName: string }) {
  const { language } = useLocale();
  const fa = language === 'fa';
  const { setAuthenticatedUser, clearAuthenticatedUser } = useAuthUI();
  const [name, setName] = useState(initialName),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const length = Array.from(name.trim()).length;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || length < 6 || length > 120) {
      setError(fa ? 'نام باید بین ۶ تا ۱۲۰ نویسه باشد.' : 'Name must be 6 to 120 characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await authPost('profile/update', { displayName: name.trim() });
      try {
        const user = await currentUser();
        if (user) setAuthenticatedUser(user);
        else {
          clearAuthenticatedUser();
          showToast(
            fa ? 'نام ذخیره شد؛ برای ادامه دوباره وارد شوید.' : 'Name saved; sign in again to continue.',
            'info',
          );
          return;
        }
      } catch {
        showToast(
          fa
            ? 'نام ذخیره شد؛ برای نمایش آخرین اطلاعات دوباره بارگذاری کنید.'
            : 'Name saved; reload to see the latest information.',
          'info',
        );
        return;
      }
      showToast(fa ? 'نام شما ذخیره شد.' : 'Your name has been saved.', 'success');
    } catch (failure) {
      const message =
        failure instanceof AuthApiError && failure.status === 401
          ? fa
            ? 'نشست معتبر نیست؛ دوباره وارد شوید.'
            : 'Your session is invalid; please sign in again.'
          : failure instanceof AuthApiError && failure.status === 400
            ? fa
              ? 'نام واردشده معتبر نیست.'
              : 'The display name is invalid.'
            : fa
              ? 'ذخیره نام انجام نشد؛ دوباره تلاش کنید.'
              : 'Could not save your name. Please try again.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="dashboard-name-form" onSubmit={save}>
      <label htmlFor="dashboard-display-name">{fa ? 'نام نمایشی' : 'Display name'}</label>
      <div className="dashboard-name-form__row">
        <input
          id="dashboard-display-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError('');
          }}
          maxLength={240}
          autoComplete="name"
          aria-describedby="dashboard-name-help"
          disabled={busy}
        />
        <button className="dash-button" type="submit" disabled={busy || name.trim() === initialName}>
          {busy ? (fa ? 'در حال ذخیره…' : 'Saving…') : fa ? 'ذخیره تغییرات' : 'Save changes'}
        </button>
      </div>
      <small id="dashboard-name-help">
        {fa
          ? 'نامی که در حساب کاربری‌ات نمایش داده می‌شود؛ بین ۶ تا ۱۲۰ نویسه.'
          : 'The name shown on your account, between 6 and 120 characters.'}
      </small>
      {error && (
        <p className="dashboard-field-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

export function DashboardProfile() {
  const { profile } = useAuthUI();
  const { language } = useLocale();
  const fa = language === 'fa';
  return (
    <>
      <div className="dashboard-heading">
        <div>
          <span className="dashboard-eyebrow">
            <i /> {fa ? 'تنظیمات حساب' : 'ACCOUNT SETTINGS'}
          </span>
          <h1>{fa ? 'پروفایل من' : 'My profile'}</h1>
          <p>
            {fa
              ? 'اطلاعات حساب و راه‌های ارتباطی‌ات را از اینجا مدیریت کن.'
              : 'Manage your account and contact details here.'}
          </p>
        </div>
        <span className="dashboard-heading__index">
          PROFILE <b>/ 02</b>
        </span>
      </div>
      <section className="dashboard-profile-card">
        <div className="dashboard-profile-card__heading">
          <div>
            <span className="dashboard-section__eyebrow">
              PERSONAL DETAILS <b>— 01</b>
            </span>
            <h2>{fa ? 'اطلاعات شخصی' : 'Personal details'}</h2>
            <p>{fa ? 'جزئیاتی که مربوط به حساب تو هستند.' : 'Details associated with your account.'}</p>
          </div>
          <span className="dashboard-profile-card__icon">
            <DashboardIcon name="user" />
          </span>
        </div>
        <div className="dashboard-avatar-row">
          <span className="dashboard-avatar-large">
            <DashboardIcon name="user" />
          </span>
          <div>
            <h3>{fa ? 'تصویر پروفایل' : 'Profile picture'}</h3>
            <p>
              {fa
                ? 'امکان افزودن تصویر در مرحله بعدی آماده می‌شود.'
                : 'Profile images will be available in a future update.'}
            </p>
            <button className="dashboard-avatar-button" type="button" disabled>
              <DashboardIcon name="camera" />
              {fa ? 'تغییر تصویر · به‌زودی' : 'Change picture · coming soon'}
            </button>
          </div>
        </div>
        <NameEditor key={profile.fullName} initialName={profile.fullName} />
      </section>
      <section className="dashboard-profile-card dashboard-contact-card">
        <div className="dashboard-profile-card__heading">
          <div>
            <span className="dashboard-section__eyebrow">
              CONTACT & SECURITY <b>— 02</b>
            </span>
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
        <p className="dashboard-contact-note">
          {fa
            ? 'توجه: وضعیت شماره همراه در محیط فعلی به معنی اثبات واقعی مالکیت آن نیست.'
            : 'Note: the phone status in this environment does not prove ownership.'}
        </p>
      </section>
    </>
  );
}
