import type { ModuleId } from './modules';

/**
 * Industry packages = compositions of platform modules (AGENTS.md "What this
 * is"). Adding an industry to the site = adding one entry here (+ its page).
 *
 * Prices: Founder-approved pricing v1 (2026-11-01), per location per month.
 * Tax display (税込/税抜) is still open — keep `taxNote` in sync when decided.
 */
export type PackageId = 'restaurant' | 'stock' | 'salon';

export type FeedItem = { from: string; text: string };

export type SitePackage = {
  id: PackageId;
  /** Short label for chips/tabs. */
  label: string;
  name: string;
  tagline: string;
  status: 'available' | 'soon';
  modules: readonly ModuleId[];
  /** Monthly price per location in JPY; null = not announced. */
  priceFrom: number | null;
  href: string | null;
  /** Notification-style feed shown on the hero phone for this package. */
  feed: readonly FeedItem[];
};

export const taxNote = '※ 価格表示（税込・税抜）は確定前の仮表示です';

export const packages: readonly SitePackage[] = [
  {
    id: 'restaurant',
    label: '飲食店',
    name: '飲食店パッケージ',
    tagline: 'カフェ・レストランの毎日の運営をひとつに。',
    status: 'available',
    modules: ['shifts', 'attendance', 'inventory', 'purchases', 'recipes', 'checks', 'handover', 'report', 'locations'],
    priceFrom: 9800,
    href: '/restaurant/',
    feed: [
      { from: 'シフト', text: '来月のシフト希望が3件届きました' },
      { from: '衛生チェック', text: '冷蔵庫 3.2℃ を記録しました' },
      { from: '在庫', text: '牛乳が残りわずかです' },
      { from: '引き継ぎ', text: '夜のシフトへの引き継ぎがあります' },
    ],
  },
  {
    id: 'stock',
    label: '在庫管理',
    name: '在庫管理パッケージ',
    tagline: 'シフトは不要、在庫と買い出しだけ管理したいお店に。',
    status: 'soon',
    modules: ['inventory', 'purchases', 'report', 'locations'],
    priceFrom: 2980,
    href: null,
    feed: [
      { from: '在庫', text: 'コーヒー豆が残りわずかです' },
      { from: '発注・購入', text: '買うものリストに2品目を追加しました' },
      { from: '発注・購入', text: 'レシートを保存しました' },
    ],
  },
  {
    id: 'salon',
    label: '美容サロン',
    name: 'サロンパッケージ',
    tagline: '予約とスタッフの予定を、ひとつの画面で。',
    status: 'soon',
    modules: ['booking', 'shifts', 'attendance', 'handover', 'report', 'locations'],
    priceFrom: null,
    href: null,
    feed: [
      { from: '予約', text: '14:00 カットの予約が入りました' },
      { from: 'シフト', text: '土曜日のシフトが公開されました' },
      { from: '引き継ぎ', text: 'お客様メモが更新されました' },
    ],
  },
];

export function getPackage(id: PackageId): SitePackage {
  const found = packages.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown package: ${id}`);
  return found;
}

export function formatYen(value: number): string {
  return `¥${value.toLocaleString('ja-JP')}`;
}
