import type { ReactNode } from 'react';
import './icon.css';

export type IconName =
  | 'share'
  | 'clock'
  | 'cart'
  | 'gear'
  | 'palette'
  | 'user'
  | 'phone'
  | 'mail'
  | 'lock'
  | 'eye'
  | 'eye-off'
  | 'check'
  | 'x'
  | 'alert'
  | 'arrow-start'
  | 'shield';

const GEAR = 'M13.52 6.00L14.11 2.73L17.89 2.73L18.48 6.00A10.3 10.3 0 0 1 21.31 7.18L24.05 5.28L26.72 7.95L24.82 10.69A10.3 10.3 0 0 1 26.00 13.52L29.27 14.11L29.27 17.89L26.00 18.48A10.3 10.3 0 0 1 24.82 21.31L26.72 24.05L24.05 26.72L21.31 24.82A10.3 10.3 0 0 1 18.48 26.00L17.89 29.27L14.11 29.27L13.52 26.00A10.3 10.3 0 0 1 10.69 24.82L7.95 26.72L5.28 24.05L7.18 21.31A10.3 10.3 0 0 1 6.00 18.48L2.73 17.89L2.73 14.11L6.00 13.52A10.3 10.3 0 0 1 7.18 10.69L5.28 7.95L7.95 5.28L10.69 7.18A10.3 10.3 0 0 1 13.52 6.00Z';

/** To add an icon: one entry here (outlines on a 32×32 grid) and its name in `IconName`. */
const SHAPES: Record<Exclude<IconName, 'palette'>, ReactNode> = {
  gear: (
    <>
      <path d={GEAR} />
      <circle cx="16" cy="16" r="4.8" />
    </>
  ),
  share: <><circle cx="8" cy="16" r="2.7" /><circle cx="24" cy="8" r="2.7" /><circle cx="24" cy="24" r="2.7" /><path d="m10.5 14.8 11-5.6M10.5 17.2l11 5.6" /></>,
  clock: <><circle cx="16" cy="16" r="11" /><path d="M16 9.5V16l4.5 2.8" /></>,
  cart: (
    <>
      <path d="M2.6 5.2h2.7a1.4 1.4 0 0 1 1.36 1.07L7.4 9.2" />
      <path d="M7.4 9.2h19.9a1.2 1.2 0 0 1 1.17 1.48l-2.3 9.6a2.6 2.6 0 0 1-2.53 2H12.1a2.6 2.6 0 0 1-2.53-2L7.4 9.2Z" />
      <circle cx="12.8" cy="26.6" r="1.7" />
      <circle cx="22.6" cy="26.6" r="1.7" />
    </>
  ),
  user: (
    <>
      <circle cx="16" cy="10.8" r="5" />
      <path d="M6.5 26.2c0-5 4.25-8.4 9.5-8.4s9.5 3.4 9.5 8.4" />
    </>
  ),
  phone: (
    <path d="M10.8 5.8h2.9l1.8 5.2-2.2 2a15.2 15.2 0 0 0 5.7 5.7l2-2.2 5.2 1.8v2.9a2.8 2.8 0 0 1-3 2.8C13.6 23.4 8.6 18.4 8 8.8a2.8 2.8 0 0 1 2.8-3Z" />
  ),
  mail: (
    <>
      <circle cx="16" cy="16" r="4.6" />
      <path d="M20.6 16v1.8a3.2 3.2 0 0 0 6.4 0V16a11 11 0 1 0-4.4 8.8" />
    </>
  ),
  lock: (
    <>
      <rect x="7" y="14.2" width="18" height="12.6" rx="3.2" />
      <path d="M11 14.2v-3.4a5 5 0 0 1 10 0v3.4" />
    </>
  ),
  eye: (
    <>
      <path d="M3.6 16s4.8-7.4 12.4-7.4S28.4 16 28.4 16s-4.8 7.4-12.4 7.4S3.6 16 3.6 16Z" />
      <circle cx="16" cy="16" r="3.4" />
    </>
  ),
  'eye-off': (
    <>
      <path d="M12.9 9.1A13.6 13.6 0 0 1 16 8.6c7.6 0 12.4 7.4 12.4 7.4a20 20 0 0 1-4.1 4.8" />
      <path d="M19.3 22.8A13.2 13.2 0 0 1 16 23.4C8.4 23.4 3.6 16 3.6 16a21 21 0 0 1 5.1-5.4" />
      <path d="M13.6 13.6a3.4 3.4 0 0 0 4.8 4.8" />
      <path d="M5.2 5.2 26.8 26.8" />
    </>
  ),
  check: <path d="m7.2 16.5 6 6 11.6-12.6" />,
  x: <path d="M9 9 23 23M23 9 9 23" />,
  alert: (
    <>
      <circle cx="16" cy="16" r="11" />
      <path d="M16 10.6v7M16 21.8v.1" />
    </>
  ),
  'arrow-start': <path d="M25 16H7m0 0 6.5-6.5M7 16l6.5 6.5" />,
  shield: (
    <>
      <path d="M16 4.6 6.4 8.4v7.4c0 5.6 4.1 9.9 9.6 11.6 5.5-1.7 9.6-6 9.6-11.6V8.4L16 4.6Z" />
      <path d="m11.5 16.1 3.1 3.1 6-6.3" />
    </>
  )
};

export type IconProps = {
  name: IconName;
  className?: string;
};

/**
 * Plain line icon, in the style of the site's other icons. It takes the text
 * colour of its parent (`currentColor`) and is 1em in size — set `color` and
 * `font-size` on the control that holds it. Decorative (`aria-hidden`): name
 * that control instead.
 */
export function Icon({ name, className }: IconProps) {
  if (name === 'palette') return <span className={className ? `palette-icon ${className}` : 'palette-icon'} aria-hidden="true"><i /><i /><i /></span>;
  return (
    <svg className={className ? `ui-icon ${className}` : 'ui-icon'} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {SHAPES[name]}
    </svg>
  );
}
