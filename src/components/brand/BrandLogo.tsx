import Link from 'next/link';
import { BrandMark } from './BrandMark';
import './brand.css';

type BrandLogoProps = {
  /** Where the logo links to. */
  href?: string;
  className?: string;
};

/**
 * Site logo: the monogram in a tile shaped like the other header buttons. It
 * sits at the start of its container, so it is on the right in Persian and on
 * the left in English without any extra rule.
 */
export function BrandLogo({ href = '/#home', className }: BrandLogoProps) {
  return (
    <Link className={className ? `brand ${className}` : 'brand'} href={href} aria-label="Ali Voryn">
      <span className="brand__tile">
        <BrandMark />
      </span>
    </Link>
  );
}
