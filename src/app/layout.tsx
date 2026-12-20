import type { Metadata, Viewport } from 'next';
import './globals.css';
import '@/components/ui/reveal/reveal.css';
import { DEFAULT_THEME_ID, getTheme, themeVariables } from '@/features/theme/themes';

/** The default colour theme is painted on <html> on the server, so the first frame already has it. */
const DEFAULT_THEME = getTheme(DEFAULT_THEME_ID)!;

export const metadata: Metadata = {
  title: 'Ali Voryn | Software Engineer',
  description: 'Portfolio of Ali Voryn — Backend Engineering, Web3, and decentralized technologies.',
  applicationName: 'Ali Voryn Portfolio',
  robots: { index: true, follow: true }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: DEFAULT_THEME.background,
  colorScheme: 'dark'
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl" data-theme={DEFAULT_THEME.id} style={themeVariables(DEFAULT_THEME) as React.CSSProperties}>
      <head>
        {/* Scroll reveal hides elements until its script shows them; without scripts nothing may stay hidden. */}
        <noscript><style>{'[data-reveal],[data-reveal-item]{opacity:1!important;pointer-events:auto!important}'}</style></noscript>
      </head>
      <body>{children}</body>
    </html>
  );
}
