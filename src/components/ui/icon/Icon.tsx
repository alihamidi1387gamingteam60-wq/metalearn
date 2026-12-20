import type { ReactNode } from 'react';
import './icon.css';

export type IconName = 'cart' | 'gear';

const GEAR = 'M13.52 6.00L14.11 2.73L17.89 2.73L18.48 6.00A10.3 10.3 0 0 1 21.31 7.18L24.05 5.28L26.72 7.95L24.82 10.69A10.3 10.3 0 0 1 26.00 13.52L29.27 14.11L29.27 17.89L26.00 18.48A10.3 10.3 0 0 1 24.82 21.31L26.72 24.05L24.05 26.72L21.31 24.82A10.3 10.3 0 0 1 18.48 26.00L17.89 29.27L14.11 29.27L13.52 26.00A10.3 10.3 0 0 1 10.69 24.82L7.95 26.72L5.28 24.05L7.18 21.31A10.3 10.3 0 0 1 6.00 18.48L2.73 17.89L2.73 14.11L6.00 13.52A10.3 10.3 0 0 1 7.18 10.69L5.28 7.95L7.95 5.28L10.69 7.18A10.3 10.3 0 0 1 13.52 6.00Z';

/** To add an icon: one entry here (outlines on a 32×32 grid) and its name in `IconName`. */
const SHAPES: Record<IconName, ReactNode> = {
  gear: (
    <>
      <path d={GEAR} />
      <circle cx="16" cy="16" r="4.8" />
    </>
  ),
  cart: (
    <>
      <path d="M2.6 5.2h2.7a1.4 1.4 0 0 1 1.36 1.07L7.4 9.2" />
      <path d="M7.4 9.2h19.9a1.2 1.2 0 0 1 1.17 1.48l-2.3 9.6a2.6 2.6 0 0 1-2.53 2H12.1a2.6 2.6 0 0 1-2.53-2L7.4 9.2Z" />
      <circle cx="12.8" cy="26.6" r="1.7" />
      <circle cx="22.6" cy="26.6" r="1.7" />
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
  return (
    <svg className={className ? `ui-icon ${className}` : 'ui-icon'} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {SHAPES[name]}
    </svg>
  );
}
