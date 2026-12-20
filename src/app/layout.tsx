import type { CSSProperties } from 'react';
import { preload } from 'react-dom';
import type { Metadata, Viewport } from 'next';
import './globals.css';
import '@/components/ui/reveal/reveal.css';
import { DEFAULT_THEME, themeVariables } from '@/features/theme/themes';

const rootThemeStyle: CSSProperties & Record<`--${string}`, string> = themeVariables(DEFAULT_THEME);

export const metadata: Metadata = {
  title: 'Ali Voryn | Software Engineer',
  description: 'Portfolio of Ali Voryn — Backend Engineering, Web3, and decentralized technologies.',
  applicationName: 'Ali Voryn Portfolio',
  robots: { index: true, follow: true },
  openGraph: {
    title: 'Ali Voryn | Software Engineer',
    description: 'Portfolio of Ali Voryn — Backend Engineering, Web3, and decentralized technologies.',
    type: 'website',
    locale: 'fa_IR',
    alternateLocale: ['en_US']
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Ali Voryn | Software Engineer',
    description: 'Portfolio of Ali Voryn — Backend Engineering, Web3, and decentralized technologies.'
  }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: DEFAULT_THEME.background,
  colorScheme: 'dark'
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  preload('/fonts/Estedad-Variable.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  preload('/fonts/NotoKufiArabic-Variable.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });

  return (
    <html lang="fa" dir="rtl" data-theme={DEFAULT_THEME.id} style={rootThemeStyle}>
      <head>
        {/* Scroll reveal hides elements until its script shows them; without scripts nothing may stay hidden. */}
        <noscript><style>{'[data-reveal],[data-reveal-item]{opacity:1!important;pointer-events:auto!important}'}</style></noscript>
      </head>
      <body>{children}</body>
    </html>
  );
}
