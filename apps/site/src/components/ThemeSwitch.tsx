'use client';

import { useEffect, useState } from 'react';
import type { ThemeId } from '@/content/themes';

/**
 * PROTOTYPE ONLY: lets the owner compare the two page themes. Premium is the
 * default (Founder 2026-12-24). Remove once the theme is final.
 * `?theme=warm` in the URL also works (for screenshots).
 */
export function ThemeSwitch() {
  const [theme, setTheme] = useState<ThemeId>('premium');

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('theme');
    if (fromUrl === 'premium' || fromUrl === 'warm') setTheme(fromUrl);
  }, []);

  useEffect(() => {
    if (theme === 'warm') document.documentElement.dataset.theme = 'warm';
    else delete document.documentElement.dataset.theme;
  }, [theme]);

  return (
    <div className="theme-switch" role="group" aria-label="デザイン案（試作）">
      <span>試作</span>
      {(['premium', 'warm'] as const).map((t) => (
        <button key={t} type="button" aria-pressed={theme === t} onClick={() => setTheme(t)}>
          {t === 'warm' ? 'あたたかい' : 'プレミアム'}
        </button>
      ))}
    </div>
  );
}
