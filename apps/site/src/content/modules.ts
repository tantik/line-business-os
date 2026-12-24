/**
 * Platform capabilities as the site presents them.
 *
 * A package (see `packages.ts`) is a list of these ids. The site never draws
 * per-industry art: every module has one icon and (later) one scene, and a
 * package page reuses them with its own copy and demo data.
 *
 * `status: 'available'` only for capabilities that exist in the product today
 * (core.package_modules: workforce, inventory, purchases, recipes, operations,
 * issues; multi-location = DEBT-139). Booking is planned (packages/booking).
 */
export type ModuleId =
  | 'shifts'
  | 'attendance'
  | 'inventory'
  | 'purchases'
  | 'recipes'
  | 'checks'
  | 'handover'
  | 'report'
  | 'locations'
  | 'booking';

export type SiteModule = {
  id: ModuleId;
  name: string;
  /** Optional compact label for small tiles. */
  shortName?: string;
  /** One line: the job the module takes off the owner's hands. */
  benefit: string;
  points: readonly [string, string, string];
  status: 'available' | 'soon';
};

export const modules: readonly SiteModule[] = [
  {
    id: 'shifts',
    name: 'シフト',
    benefit: '希望の回収から作成・公開まで、自動で。',
    points: ['スタッフはスマホから希望を提出', '「自動作成」でシフト表の下書きが完成', '公開すると全員のスマホに反映'],
    status: 'available',
  },
  {
    id: 'attendance',
    name: '勤怠',
    benefit: '出勤・退勤をスマホで記録。月の集計もそのまま。',
    points: ['スマホで打刻', 'シフトと実績を並べて確認', '月ごとの勤務時間を集計'],
    status: 'available',
  },
  {
    id: 'inventory',
    name: '在庫',
    benefit: '「気づいたら切れていた」をなくす。',
    points: ['残りが少ない品目が一目で分かる', '写真つきで品目を管理', '担当者が数を入力するだけ'],
    status: 'available',
  },
  {
    id: 'purchases',
    name: '発注・購入',
    benefit: '買うものリストを、みんなで共有。',
    points: ['足りない品目がリストに入る', '購入済み・入荷をワンタップで記録', 'レシートを写真で保存'],
    status: 'available',
  },
  {
    id: 'recipes',
    name: 'レシピ',
    benefit: '作り方とアレルゲンを、全員が同じ情報で。',
    points: ['写真と手順で共有', '特定原材料のアレルゲン表示', '新人でもすぐ確認できる'],
    status: 'available',
  },
  {
    id: 'checks',
    name: '衛生チェック',
    benefit: 'HACCPの記録を、紙からスマホへ。',
    points: ['温度・清掃をスマホで記録', '基準外の値はすぐに分かる', '記録はそのまま保存'],
    status: 'available',
  },
  {
    id: 'handover',
    name: 'トラブル・引き継ぎ',
    shortName: '引き継ぎ',
    benefit: '「言った・聞いてない」をなくす。',
    points: ['トラブルを写真つきで報告', '次のシフトへの引き継ぎを記録', '対応状況が一目で分かる'],
    status: 'available',
  },
  {
    id: 'report',
    name: '週次レポート',
    benefit: '現場にいなくても、今週の様子が分かる。',
    points: ['オーナー向けの週のまとめ', 'シフト・在庫・記録をひとつの画面に', '気になる点だけを確認'],
    status: 'available',
  },
  {
    id: 'locations',
    name: '複数店舗',
    benefit: '店舗ごとに管理して、全店舗をまとめて見る。',
    points: ['店長は自分の店舗だけを管理', 'オーナーは全店舗の合計を確認', '店舗の追加もかんたん'],
    status: 'available',
  },
  {
    id: 'booking',
    name: '予約',
    benefit: 'お客様の予約と、スタッフの予定をひとつに。',
    points: ['予約の受付', 'スタッフの予定と連動', 'リマインド通知'],
    status: 'soon',
  },
];

export function getModule(id: ModuleId): SiteModule {
  const found = modules.find((m) => m.id === id);
  if (!found) throw new Error(`Unknown module: ${id}`);
  return found;
}
