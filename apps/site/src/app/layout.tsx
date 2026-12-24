import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/noto-sans-jp';
import './globals.css';
import { brand } from '@/content/brand';
import { themeCss } from '@/content/themes';
import { SiteFooter, SiteHeader, StickyCta } from '@/components/SiteChrome';
import { ThemeSwitch } from '@/components/ThemeSwitch';

export const metadata: Metadata = {
  title: `${brand.name} | 現場の仕事を、ひとつに。`,
  description: 'シフト、勤怠、在庫、衛生チェック、引き継ぎ。業種ごとのパッケージで、チームの毎日をひとつのアプリに。',
  // Prototype: keep it out of search engines until the brand is cleared.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          本文へ移動
        </a>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
        <StickyCta />
        <ThemeSwitch />
      </body>
    </html>
  );
}
