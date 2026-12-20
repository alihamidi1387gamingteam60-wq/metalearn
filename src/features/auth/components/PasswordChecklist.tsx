'use client';

import { Icon } from '@/components/ui/icon/Icon';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import type { PasswordChecks } from '@/features/auth/validation';
import { useLocale } from '@/hooks/use-locale';

const RULE_KEYS: readonly (keyof PasswordChecks)[] = ['length', 'upper', 'lower', 'digit', 'match'];

export function PasswordChecklist({ checks }: { checks: PasswordChecks }) {
  const { language } = useLocale();

  return (
    <ul className="auth-rules" aria-live="polite">
      {RULE_KEYS.map(key => {
        const met = checks[key];
        return (
          <li key={key} className={met ? 'auth-rule auth-rule--met' : 'auth-rule'}>
            <span className="auth-rule__icon" aria-hidden="true">
              <Icon name={met ? 'check' : 'x'} />
            </span>
            <span>{AUTH_TEXT.passwordRules[key][language]}</span>
          </li>
        );
      })}
    </ul>
  );
}
