import { palette } from '@line-os/tokens';

/**
 * Two page themes for comparison (prototype). Only the page chrome changes:
 * product "screens" inside scenes always use the product palette, so the site
 * shows what the customer actually gets.
 *
 * Text/background pairs were checked for WCAG AA (4.5:1) before use.
 */
export type ThemeId = 'warm' | 'premium';

type ThemeVars = Record<string, string>;

const warm: ThemeVars = {
  '--bg': palette['warm-ivory-50'],
  '--bg-alt': palette['warm-ivory-100'],
  '--surface': palette.white,
  '--text': palette['brown-900'],
  '--muted': palette['brown-700'],
  '--line': palette['warm-sand-300'],
  '--accent': palette['green-500'],
  '--accent-strong': palette['green-700'],
  '--accent-soft': palette['green-a12'],
  // Japanese SMB convention: orange primary CTA. #B4501A on white = 5.1:1.
  '--cta': '#B4501A',
  '--cta-hover': '#9A4416',
  '--cta-text': palette.white,
  '--panel-a': '#EAF0E4',
  '--panel-b': '#F5E8D5',
  '--badge-soon-bg': palette['warm-ivory-200'],
  '--badge-soon-text': palette['brown-700'],
  '--shadow': '0 1px 2px rgba(54,43,31,.05), 0 16px 40px rgba(54,43,31,.08)',
};

const premium: ThemeVars = {
  '--bg': '#0F1419',
  '--bg-alt': '#151C23',
  '--surface': '#1B242D',
  '--text': '#F4EFE6',
  '--muted': '#B9B0A2',
  '--line': '#2C3640',
  // Champagne gold: 8.3:1 on --bg.
  '--accent': '#C9A96E',
  '--accent-strong': '#E2C892',
  '--accent-soft': 'rgba(201,169,110,.14)',
  '--cta': '#C9A96E',
  '--cta-hover': '#D8BC85',
  '--cta-text': '#14110C',
  '--panel-a': '#1F2A33',
  '--panel-b': '#232C27',
  '--badge-soon-bg': '#26303A',
  '--badge-soon-text': '#B9B0A2',
  '--shadow': '0 1px 2px rgba(0,0,0,.3), 0 24px 60px rgba(0,0,0,.35)',
};

function block(selector: string, vars: ThemeVars): string {
  return `${selector}{${Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(';')}}`;
}

/** Product palette for the mock screens inside scenes (never themed). */
const screen: ThemeVars = {
  '--screen-bg': palette['warm-ivory-50'],
  '--screen-surface': palette.white,
  '--screen-text': palette['brown-900'],
  '--screen-muted': palette['brown-700'],
  '--screen-line': palette['warm-sand-300'],
  '--screen-accent': palette['green-500'],
  '--screen-accent-soft': palette['green-a12'],
  '--screen-gold': palette['gold-500'],
  '--screen-gold-soft': palette['gold-a10'],
};

/** CSS text injected once in the root layout. */
// Founder 2026-12-24: premium is the default; warm stays as an alternative.
export const themeCss = [
  block(':root', { ...premium, ...screen }),
  block(':root[data-theme="warm"]', warm),
].join('\n');
