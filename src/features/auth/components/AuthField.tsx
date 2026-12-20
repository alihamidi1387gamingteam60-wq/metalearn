'use client';

import { useState } from 'react';
import type { ChangeEvent, HTMLInputTypeAttribute } from 'react';
import { Icon } from '@/components/ui/icon/Icon';
import type { IconName } from '@/components/ui/icon/Icon';
import { AUTH_TEXT } from '@/features/auth/auth.i18n';
import { useLocale } from '@/hooks/use-locale';

export interface AuthFieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  icon: IconName;
  type?: HTMLInputTypeAttribute;
  required?: boolean;
  optional?: boolean;
  autoComplete?: string;
  inputMode?: 'text' | 'tel' | 'email' | 'numeric';
  dir?: 'rtl' | 'ltr';
  error?: string;
  disabled?: boolean;
  maxLength?: number;
}

/**
 * Shared auth input matching the reference design: rounded outline, start-side
 * line icon (right in Persian/RTL, left in English/LTR), and an optional end-side
 * password visibility toggle.
 */
export function AuthField({
  id,
  name,
  label,
  value,
  onChange,
  icon,
  type = 'text',
  required = false,
  optional = false,
  autoComplete,
  inputMode,
  dir,
  error,
  disabled = false,
  maxLength
}: AuthFieldProps) {
  const { language } = useLocale();
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  const resolvedType: HTMLInputTypeAttribute = isPassword && visible ? 'text' : type;
  const errorId = `${id}-error`;

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    onChange(event.target.value);
  }

  return (
    <div className={error ? 'auth-field auth-field--invalid' : 'auth-field'}>
      <label className="visually-hidden" htmlFor={id}>
        {label}
        {optional ? ` (${AUTH_TEXT.optional[language]})` : required ? ` (${AUTH_TEXT.required[language]})` : ''}
      </label>
      <div className="auth-field__control">
        <span className="auth-field__icon" aria-hidden="true">
          <Icon name={icon} />
        </span>
        <input
          id={id}
          name={name}
          className="auth-field__input"
          type={resolvedType}
          value={value}
          onChange={handleChange}
          placeholder={label}
          required={required}
          aria-required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          autoComplete={autoComplete}
          inputMode={inputMode}
          dir={dir}
          disabled={disabled}
          maxLength={maxLength}
        />
        {isPassword ? (
          <button
            className="auth-field__toggle"
            type="button"
            onClick={() => setVisible(previous => !previous)}
            aria-label={visible ? AUTH_TEXT.hidePassword[language] : AUTH_TEXT.showPassword[language]}
            aria-pressed={visible}
            disabled={disabled}
          >
            <Icon name={visible ? 'eye-off' : 'eye'} />
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="auth-field__error" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
