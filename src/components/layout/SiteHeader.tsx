'use client';

import Link from 'next/link';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { Icon } from '@/components/ui/icon/Icon';
import { HOME_SECTIONS } from '@/config/sections';
import { AccountMenu } from './AccountMenu';
import { useAuthUI } from '@/features/auth/auth-ui-context';
import { useLocale } from '@/hooks/use-locale';
import './nav-scribble.css';
import './header-actions.css';

/** The header links to every section below the opening header. */
const NAV_SECTIONS = HOME_SECTIONS.slice(1).filter(section => section.id !== 'testimonials' && section.id !== 'metacasts');

export function SiteHeader() {
  const { language } = useLocale();
  const { isSignedIn, markModalOpenedInApp } = useAuthUI();

  return (
    <header className="site-header">
      <nav className="nav-shell" aria-label={language === 'fa' ? 'منوی اصلی' : 'Main navigation'}>
        <div className="nav-brand">
          <BrandLogo href="/#home" />
          <button className="palette-button" id="openTheme" type="button" aria-label="انتخاب تم رنگی" aria-haspopup="dialog" aria-controls="themeDialog">
            <span className="palette-icon" aria-hidden="true"><i /><i /><i /></span>
          </button>
        </div>
        <button className="mobile-toggle" type="button" aria-label="باز کردن منو" aria-expanded="false" aria-controls="primary-links">
          <span /><span /><span />
        </button>
        <div className="nav-links" id="primary-links">
          {NAV_SECTIONS.map(section => (
            <Link key={section.id} href={`/#${section.id}`}>
              {section.label[language]}
            </Link>
          ))}
          {/* Stroke of the hover effect; the path is written by components/layout/scribble-loop.ts. */}
          <svg className="nav-scribble" aria-hidden="true" focusable="false">
            <g>
              <path className="nav-scribble__glow" />
              <path className="nav-scribble__line" />
            </g>
          </svg>
        </div>
        <div className="nav-actions">
          <button className="cart-button" type="button">
            <Icon name="cart" />
            <span className="visually-hidden">{language === 'en' ? 'Shopping cart' : 'سبد خرید'}</span>
          </button>
          {isSignedIn ? (
            <AccountMenu />
          ) : (
            <div className="auth-button">
              <Link className="auth-button__link auth-button__primary" href="/login" prefetch={true} onClick={markModalOpenedInApp}>
                {language === 'en' ? 'Log in' : 'ورود'}
              </Link>
              <i className="auth-button__divider" aria-hidden="true" />
              <Link className="auth-button__link auth-button__more" href="/register" prefetch={true} onClick={markModalOpenedInApp}>
                {language === 'en' ? 'Sign up' : 'ثبت نام'}
              </Link>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
