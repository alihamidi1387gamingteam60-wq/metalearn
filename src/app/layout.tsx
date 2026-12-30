import {ArticleCleanupMonitor} from '@/features/administration/articles/ArticleCleanupMonitor';
import '@/components/ui/reveal/reveal.css';
import type { CSSProperties, ReactNode } from 'react';
import { preload } from 'react-dom';
import type { Metadata, Viewport } from 'next';
import './globals.css';
import '@/features/auth/components/auth.css';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ThemeDialog } from '@/features/theme/ThemeDialog';
import { CourseSearchDialog } from '@/features/search/CourseSearchDialog';
import { AuthUIProvider } from '@/features/auth/auth-ui-context';
import { DEFAULT_THEME, themeVariables } from '@/features/theme/themes';
import { AppShellEffects } from '@/app/_components/AppShellEffects';
import { OfflineController } from '@/features/offline/OfflineController';
import { PodcastPlayerProvider } from '@/features/persistent-podcast/PodcastPlayer';
import { ToastViewport } from '@/components/ui/toast/ToastViewport';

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
    locale: 'fa_IR'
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

export default function RootLayout({
  children,
  modal
}: Readonly<{
  children: ReactNode;
  modal: ReactNode;
}>) {
  preload('/fonts/Estedad-Variable.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  preload('/fonts/NotoKufiArabic-Variable.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });

  return (
    <html lang="fa" dir="rtl" data-scroll-behavior="smooth" data-theme={DEFAULT_THEME.id} style={rootThemeStyle}>
      <head>
        <noscript><style>{'[data-reveal],[data-reveal-item]{opacity:1!important;pointer-events:auto!important}'}</style></noscript>
      </head>
      <body>
        <canvas id="asciiRain" aria-hidden="true" />
        <canvas id="cursorField" aria-hidden="true" />
        <PodcastPlayerProvider><AuthUIProvider>
          <SiteHeader />
          {children}
          {modal}
        </AuthUIProvider></PodcastPlayerProvider>
        <ToastViewport />
        <ArticleCleanupMonitor />
        <ThemeDialog />
        <CourseSearchDialog />
        <AppShellEffects />
        <OfflineController />
      </body>
    </html>
  );
}
