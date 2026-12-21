'use client';

import { useLocale } from '@/hooks/use-locale';
import type { Localized } from '@/hooks/use-locale';
import './section-title.css';

export type SectionTitleText = {
  /** First word(s): set in the theme colour, with the travelling underline. */
  lead: Localized;
  /** The rest of the title, in the text colour. Omit for a one-word title. */
  rest?: Localized;
};

export type SectionTitleProps = SectionTitleText & {
  /** Heading level. */
  as?: 'h1' | 'h2' | 'h3';
  /** Scroll-reveal direction (see ui/reveal); omit for a title that is always visible. */
  reveal?: 'start' | 'end' | 'fade';
  className?: string;
};

/**
 * Title of a section: the first word takes the colour of the active theme and
 * a line shoots under it from its first letter to its last, leaves, and comes
 * back every three seconds. React renders the current language.
 *
 *   --section-title-accent   colour of the first word and its line (default var(--accent))
 *   --section-title-period   length of one cycle (default 3s)
 */
export function SectionTitle({ lead, rest, as: Heading = 'h2', reveal, className }: SectionTitleProps) {
  const { language } = useLocale();
  return (
    <Heading className={className ? `section-title ${className}` : 'section-title'} data-reveal={reveal}>
      <span className="section-title__lead">
        <span>{lead[language]}</span>
        <i className="section-title__trail" aria-hidden="true" />
      </span>
      {rest ? <>{' '}<span className="section-title__rest">{rest[language]}</span></> : null}
    </Heading>
  );
}
