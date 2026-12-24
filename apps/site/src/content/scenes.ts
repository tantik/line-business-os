import type { ShiftSceneData } from '@/components/scenes/ShiftScene';

/**
 * Demo data per package for the shared scenes. Names are fictional.
 * `generic` is used on the platform home page.
 */
const plan = [
  ['早', '早', '', '早', '早', '', ''],
  ['遅', '', '遅', '遅', '', '遅', '遅'],
  ['', '早', '早', '', '遅', '早', ''],
  ['早', '遅', '', '', '早', '遅', '早'],
  ['', '', '遅', '早', '遅', '', '遅'],
] as const;

export const shiftScenes = {
  generic: {
    title: '来月のシフト',
    staff: [{ name: '佐藤' }, { name: '鈴木' }, { name: '高橋' }, { name: '田中' }, { name: '伊藤' }],
    plan,
    requestToast: 'シフト希望が5人分そろいました',
    publishToast: 'シフトを公開しました。全員のスマホに反映',
  },
  restaurant: {
    title: '来月のシフト',
    staff: [
      { name: '佐藤', role: 'ホール' },
      { name: '鈴木', role: 'キッチン' },
      { name: '高橋', role: 'ホール' },
      { name: '田中', role: 'キッチン' },
      { name: '伊藤', role: 'ホール' },
    ],
    plan,
    requestToast: 'ホール・キッチンの希望がそろいました',
    publishToast: 'シフトを公開しました。全員のスマホに反映',
  },
} satisfies Record<string, ShiftSceneData>;
