import type { ModuleId } from '@/content/modules';

/**
 * One stroke icon family for every module (24px grid, 1.75 stroke), so new
 * modules stay visually consistent. Decorative: callers render the label.
 */
const paths: Record<ModuleId, string> = {
  shifts: 'M4 6h16v14H4zM4 10h16M9 6V3M15 6V3M8 14h3M13 14h3M8 17h3',
  attendance: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l3 2M9 2h6',
  inventory: 'M3 8l9-5 9 5v10l-9 5-9-5zM3 8l9 5 9-5M12 13v10',
  purchases: 'M4 4h2l2.4 11h9.6l2-8H7M10 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  recipes: 'M6 3h10a2 2 0 0 1 2 2v16H8a2 2 0 0 1-2-2zM6 19a2 2 0 0 1 2-2h10M10 7h4M10 11h4',
  checks: 'M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6zM9 12l2 2 4-4',
  handover: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  report: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  locations: 'M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10zM12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  booking: 'M4 6h16v14H4zM4 10h16M9 6V3M15 6V3M12 13v4M10 15h4',
};

export function ModuleIcon({ id, size = 24 }: { id: ModuleId; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={paths[id]} />
    </svg>
  );
}
