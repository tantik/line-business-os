'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import type { CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import type { WorkforceStaffManageEntry } from '@/lib/workforce/employees';
import type { WorkforceEmployeeLineLink } from '@/lib/workforce/employee-line-links';
import type { WorkforceEmployeeInvitation } from '@/lib/workforce/invitations';
import type { WorkforceShiftType } from '@/lib/workforce/shift-types';
import type { WorkforceShiftRequest, ShiftRequestDecision } from '@/lib/workforce/shift-requests';
import type { WorkforceShiftAssignment } from '@/lib/workforce/shift-assignments';
import type { WorkforceAttendance } from '@/lib/workforce/attendance';
import type { WorkforceShiftExchange } from '@/lib/workforce/shift-exchanges';
import type { WorkforceStaffMessage } from '@/lib/workforce/staff-messages';
import type { InventoryItemStatus } from '@/lib/inventory/items';
import type { PurchaseNeededItem } from '@/lib/purchases/items';
import type { PurchaseHistoryEntry } from '@/lib/purchases/history';
import type { PurchaseAwaitingDeliveryItem } from '@/lib/purchases/awaiting-delivery';
import type { OperationsTemplate, OperationsTemplateItem } from '@/lib/operations/templates';
import type { OperationsSchedule } from '@/lib/operations/schedules';
import type { OperationsExpectedTask } from '@/lib/operations/tasks';
import type { OperationsOpenException } from '@/lib/operations/exceptions';
import type { Issue } from '@/lib/issues/issues';
import type { WorkforceRecipeGroup } from '@/lib/workforce/recipes';
import type { RecipeTranslationField } from '@/lib/content/recipe-translation-workspace';
import { shiftTypeDisplayLabel, shiftTypesForWeekLegend } from '@/lib/workforce/shift-types';
import { setEmployeeActive } from '@/lib/workforce/staff-actions';
import { decideCorrectionRequest } from '@/lib/workforce/attendance-actions';
import { assignShiftExchangeReplacement, decideShiftExchange } from '@/lib/workforce/shift-exchange-actions';
import {
  archiveStaffMessageAction,
  markStaffMessageReadAction,
  submitManagerMessage,
} from '@/lib/workforce/staff-messages-actions';
import { addIsoDays, utcIsoToLocalDateTime } from '@/lib/workforce/timezone';
import { nextMonthPrefix } from '@/lib/workforce/shift-preference-reminder-email';
import { monthlyLabourCostSummary } from '@/lib/workforce/labour-cost';
import {
  buildManagerAttentionQueue,
  computeManagerAttention,
  countOpenIssuesForAttention,
  countOpenOperationsExceptionsForAttention,
  computePendingCorrectionCellKeys,
  computeUnavailableConflictCellKeys,
  computeUnavailableConflictRecords,
  computeDailyStaffingCoverage,
  computeClockInWithoutShift,
} from '@/lib/workforce/manager-attention';
import { attendancePresence, lateMinutesToday } from '@/lib/workforce/attendance-presence';
import { weekOffsetForWorkDate } from '@/lib/workforce/period';
import { LangProvider, useLang, type Lang } from '@/lib/demo/cafe/i18n';
import { InventoryItemNamesProvider, useInventoryItemName } from '@/lib/inventory/item-name-context';
import type { InventoryNameTranslations } from '@/lib/inventory/item-name-display';
import { useDocumentTitle } from '@/lib/ui/document-title';
import { createCoalescer, managerTopic, useLiveSignals } from '@/lib/realtime/live-signals';
import { POLL_SAFETY_INTERVAL_MS, useVisiblePolling } from '@/lib/ui/visible-polling';
import { weekdayLabel } from '@/lib/demo/cafe/format';
import {
  autoCreateAssignedWithoutPreferenceLine,
  autoCreateConfigErrorMessage,
  autoCreateCreatedMessage,
  autoCreatePreservedNote,
  autoCreateShortageLine,
  autoCreateUnplacedLine,
  dailyStaffingShortageExplanation,
  estimatedLabourCostMissingRate,
  exchangeDecisionMessage,
  presenceLateSuffix,
  presenceLeftLabel,
  presenceWorkingLabel,
  publishWeekConfirmBody,
  publishWeekDoneMessage,
  scheduleHeadingValue,
  staffSummaryLabel,
  tManagerDashboard,
  unplacedReasonLabel,
  unpublishedShiftsLabel,
} from './manager-dashboard-i18n';
import { publishSchedule, runAutoDistribution, undoAutoDistribution } from '@/lib/workforce/schedule-actions';
import type { RunAutoDistributionActionResult } from '@/lib/workforce/schedule-types';
import { AttentionPanel } from './attention-panel';
import { EntryPointsCard, type EntryPointsCardButton } from '../_ui/entry-points-card';
import { orderByModule } from '@/lib/tenant/module-nav';
import { resolveVocabulary, vocabularyWord, type VocabularyKey } from '@/lib/packages/vocabulary';
import { BrandBadge } from '../_ui/brand-badge';
import { AccountMenu, type LocationSwitchOption, type TenantSwitchOption } from '../_ui/account-menu';
import { ManageStaffPopup } from './manage-staff-popup';
import { InventoryPopup } from '../_ui/inventory-popup';
import { PurchasesPopup } from '../_ui/purchases-popup';
import { RecipesPopup } from '../_ui/recipes-popup';
import { OperationsManagerPopup } from '../_ui/operations-manager-popup';
import { IssuesManagerPopup } from '../_ui/issues-manager-popup';
import { WeeklyReviewManagerPopup } from '../_ui/weekly-review-manager-popup';
import { DEFAULT_WEEK_OFFSET } from '../weekly-review/weekly-review-manager-body';
import { prefetchWeeklyReview } from '@/lib/weekly-review/prefetch-cache';
import { ShiftCellEditorModal } from './shift-cell-editor';
import { StaffNameDetailPopup } from './staff-name-detail-popup';
import { CorrectionRequestsPopup } from './correction-requests-popup';
import { ShiftRequestsReviewPopup } from './shift-requests-review-popup';
import { ShiftExchangeRequestsPopup } from './shift-exchange-requests-popup';
import { StaffMessagesPopup } from './staff-messages-popup';
import { SettingsSection } from './settings-section';
import { StoresSection } from './stores-section';
import type { TenantStoreRow } from '@/lib/tenant/location-manage';
import { OwnerChecklistCard } from './owner-checklist-card';
import { deriveOwnerChecklist, type OwnerChecklistStepId } from './owner-checklist';
import type { AutoScheduleRun, WorkforceScheduleSettings } from '@/lib/workforce/schedule-settings';
import { ConfirmDialog, HelpIconButton, Modal } from '@/components/shared/design-kit';
import { markPopupTriggerClick } from '@/lib/ui/popup-timing';
import hoverStyles from '@/lib/ui/theme.module.css';
import dashboardStyles from './manager-dashboard.module.css';
import {
  alertDanger,
  buttonDisabled,
  buttonPrimary,
  buttonSecondary,
  colors,
  mutedText,
  tableCell,
  tableHeaderCell,
} from '@/lib/ui/theme';
import {
  CUSTOM_CHIP_TONE,
  primaryCard,
  shiftChipColors,
  shiftChipStyle,
  todayIsoInTimeZone,
} from '../_ui/workforce-theme';
import { describeWriteError } from './error-copy';

const alertSuccess = {
  border: `1px solid ${colors.success}`,
  background: colors.successMuted,
  color: colors.success,
  borderRadius: 8,
  padding: '8px 12px',
  fontSize: 14,
} as const;

/** WP-8: red "!" marker for the understaffed-day column header (the per-cell alert corner used a smaller variant of this shape until the Weekly Schedule redesign folded it directly into `cellAlertCornerStyle`). */
const dangerMarkerStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 18,
  height: 18,
  borderRadius: 999,
  background: colors.danger,
  color: '#fff',
  fontSize: 12,
  fontWeight: 700,
  lineHeight: 1,
  flexShrink: 0,
} as const;

const understaffedMarkerStyle = dangerMarkerStyle;
/** Compact header variant: fits the reserved slot above the weekday in a ~36px phone column. */
const understaffedHeaderMarkerStyle = { ...understaffedMarkerStyle, width: 14, height: 14, fontSize: 10 } as const;

/**
 * Weekly Schedule redesign follow-up (Founder Review, 2026-08-22 continued):
 * the grid previously used `table-layout: auto` with the shared `tableCell`/
 * `tableHeaderCell` tokens' own `borderBottom` only, so column widths and row
 * heights drifted with whatever text happened to be longest that week, and
 * there was no visible per-cell boundary at all. `table-layout: fixed` plus
 * an explicit `<colgroup>` locks every date column to the same width
 * regardless of content; a full `border` on every cell (not just
 * `borderBottom`) restores a real grid-line look -- easy to trace which row/
 * column a cell belongs to, matching the earlier preview reference
 * table -- while a small `borderSpacing` on the `<table>` (paired
 * with `borderCollapse: 'separate'`) still keeps a thin gap between cells
 * instead of them sharing one collapsed border.
 */
const scheduleTableHeaderCellStyle: CSSProperties = {
  ...tableHeaderCell,
  textAlign: 'left',
  verticalAlign: 'middle',
  border: `1px solid ${colors.border}`,
  padding: '4px 6px',
  background: colors.surfaceElevated,
};
const scheduleTableCellStyle: CSSProperties = { ...tableCell, border: `1px solid ${colors.border}`, padding: '3px' };
const scheduleTodayTint = { background: colors.accentMuted } as const;

/**
 * Weekly Schedule redesign (2026-08-22): the schedule grid cell is now a
 * single whole-cell `<button>` (native keyboard support for free -- Enter/
 * Space, real focus ring, no separate "Assign"/"Edit" button squeezed
 * inside), styled either as a shift chip (filled cell, `tone` from
 * `shiftChipColors`) or a quiet dashed "+" affordance (empty cell, `tone`
 * null). Two small always-decorative overlays (the alert corner and the
 * draft/published dot below) carry secondary state -- the button's own
 * `aria-label`/`title` (built in `renderScheduleCellContent`) is the single
 * source of truth for what a screen reader or a mouse-hover tooltip reports,
 * so those overlays stay `aria-hidden`.
 */
function scheduleCellButtonStyle(tone: { background: string; color: string } | null): CSSProperties {
  return {
    position: 'relative',
    width: '100%',
    height: 44,
    padding: '6px 10px',
    borderRadius: 8,
    border: tone ? '1px solid transparent' : `1px dashed ${colors.border}`,
    background: tone ? tone.background : 'transparent',
    color: tone ? tone.color : colors.textMuted,
    fontSize: 12.5,
    fontWeight: 600,
    lineHeight: 1.25,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  };
}

const cellAlertCornerStyle: CSSProperties = {
  position: 'absolute',
  top: 2,
  right: 2,
  width: 13,
  height: 13,
  borderRadius: '50%',
  color: '#fff',
  fontSize: 9.5,
  fontWeight: 700,
  lineHeight: '13px',
  textAlign: 'center',
};

export interface ManagerDashboardClientProps {
  /** Live updates (0127): scopes the Realtime topic. */
  tenantId: string;
  tenantName: string;
  locationName: string;
  locationId: string;
  /** The caller's own decrypted name, for the header account menu -- `null` if the lookup failed (falls back to a generic label, never a placeholder name). */
  displayName: string | null;
  /** The caller's own position label, for the header account menu -- `null` if unset. */
  positionLabel: string | null;
  /** Every cafe the caller belongs to, for the account-menu switcher (F13); shown only with two or more. */
  tenantOptions: TenantSwitchOption[];
  /** The caller's active stores in this cafe (DEBT-139 L2), for the account-menu store switcher; shown only with two or more. */
  locationOptions: LocationSwitchOption[];
  timeZone: string;
  periodStart: string;
  periodEnd: string;
  weekOffset: number;
  staff: WorkforceStaffManageEntry[] | null;
  lineLinks: WorkforceEmployeeLineLink[] | null;
  shiftTypes: WorkforceShiftType[] | null;
  requests: WorkforceShiftRequest[] | null;
  assignments: WorkforceShiftAssignment[] | null;
  correctionRequests: WorkforceShiftRequest[] | null;
  /** Attendance rows within `attendanceRange` (plus rows referenced by correction requests) -- see `managerAttendanceLoadRange`. */
  attendance: WorkforceAttendance[] | null;
  /** The `work_date` window `attendance` was loaded for (scale fix, QA4); other months are fetched on demand. */
  attendanceRange: { fromDate: string; toDate: string };
  invitations: WorkforceEmployeeInvitation[] | null;
  shiftExchanges: WorkforceShiftExchange[] | null;
  exchangeAssignments: WorkforceShiftAssignment[] | null;
  /** Every non-deleted employee thread's messages, tenant-scoped (RLS narrows by the caller's manage-permission location) -- Staff<->Manager Mail module (0090). `null` when the read failed. */
  staffMessages: WorkforceStaffMessage[] | null;
  /** Whether the tenant's separate `inventory` top-level module (ADR 0010) is enabled -- gates only the Attention layer's inventory line; the real Inventory page/RLS remain the authorization boundary. */
  inventoryEnabled: boolean;
  /** Whether the `purchases` module (0131) is enabled -- gates only the Purchases entry point; RLS/RPCs remain the authorization boundary. */
  purchasesEnabled: boolean;
  /** Whether the `recipes` module (0131) is enabled -- gates only the Recipes entry point; RLS remains the authorization boundary. */
  recipesEnabled: boolean;
  /** Enabled modules in the tenant's package navigation order (0132) -- orders the entry-point row. */
  moduleOrder: readonly string[];
  /** The tenant's active package codes in package order (`api.my_tenant_packages`) -- selects the package vocabulary for module names (task P5). */
  packageCodes: readonly string[];
  /** Package config `allergens` (task P6), resolved server-side from `packageCodes`: allergen UI in the Inventory and Recipes popups. */
  allergensEnabled: boolean;
  /** Whether the tenant's separate `operations` top-level module (0099/0111) is enabled -- gates only this entry point's visibility; the real `/operations` page and its RLS remain the authorization boundary regardless. */
  operationsEnabled: boolean;
  /** This location's inventory item statuses, read-only, for the Attention layer's shortage count. `null` when the module is disabled or the read failed (never rendered as a zero-shortage attention item). Also the exact data the Inventory popup (WP A5a) renders -- no separate fetch. */
  inventoryItems: InventoryItemStatus[] | null;
  /** Signed photo URLs for `inventoryItems`, keyed by `itemId` (see `createInventoryMediaUrlMap`) -- threaded straight to the Inventory popup. */
  inventoryMediaUrlByItemId: Record<string, string>;
  /** Current item name translations (0153, server-built), provided to every popup that shows an item name. */
  inventoryNameTranslations: InventoryNameTranslations;
  /** This location's Purchases shopping list, read-only -- also the exact data the Purchases popup renders (no separate fetch). `null` when the module is disabled or the read failed. */
  purchasesItems: PurchaseNeededItem[] | null;
  /** Full Purchases action history (0120), read-only -- also the exact data the Purchases popup's History tab renders (no separate fetch). `null` when the module is disabled or the read failed. */
  purchaseHistory: PurchaseHistoryEntry[] | null;
  /** Open orders (0137, 「入荷待ち」) -- also the exact data the Purchases popup renders. `null` when the module is disabled or the read failed. */
  purchasesAwaiting: PurchaseAwaitingDeliveryItem[] | null;
  /** Operations popup's entire read surface (Cafe v2.2 WP1) -- also the exact data `OperationsManagerPopup` renders (no separate fetch). Each `null` when the module is disabled or the read failed. */
  operationsTemplates: OperationsTemplate[] | null;
  operationsItems: OperationsTemplateItem[] | null;
  /** Non-null only when the `operationsItems` read itself failed (as opposed to a legitimate empty list) -- see `page.tsx`'s `readErrorMessage`. */
  operationsItemsError: string | null;
  operationsSchedules: OperationsSchedule[] | null;
  /** Non-null only when the `operationsSchedules` read itself failed (as opposed to a legitimate empty list) -- see `page.tsx`'s `readErrorMessage`. */
  operationsSchedulesError: string | null;
  /** Today's expected Operations tasks at this Manager's own location, already filtered server-side -- see `page.tsx`. */
  operationsTodayTasks: OperationsExpectedTask[] | null;
  /** Currently-open Operations exceptions at this Manager's own location, already filtered server-side -- see `page.tsx`. */
  operationsOpenExceptions: OperationsOpenException[] | null;
  /** Whether the tenant's separate `issues` top-level module (0118) is enabled -- gates only this entry point's visibility; RLS on `issues.issues` remains the real authorization boundary regardless. */
  issuesEnabled: boolean;
  /** Open + acknowledged issues/handovers (`api.issues_open`) at this Manager's own location, already filtered server-side -- see `page.tsx`. Also this entry point's own count-badge source and (QA3, 2026-10-14) AttentionPanel's `issue` category. */
  issuesOpen: Issue[] | null;
  /** Full issue/handover history incl. resolved (`api.issues`) at this Manager's own location, already filtered server-side -- see `page.tsx`. Feeds the Issues popup's History view. */
  issuesAll: Issue[] | null;
  /** Whether the caller holds `core.weekly_review.view` (migration 0119) at this location -- gates only this entry point's visibility; the RPC re-checks the same permission regardless. */
  weeklyReviewEnabled: boolean;
  /** `?popup=` query param, parsed server-side (page.tsx) -- auto-opens the matching popup on first render (e.g. a bookmarked/redirected `/inventory`, `/recipes`, `/purchases`, `/operations`, `/issues`, or `/weekly-review` visit). */
  initialPopup: 'inventory' | 'recipes' | 'purchases' | 'operations' | 'issues' | 'weekly-review' | null;
  /** `?focusCell=employeeId:workDate` query param, parsed server-side (page.tsx) -- set by Attention's "View shift" action so a schedule conflict lands the Manager directly on the affected cell instead of making them search the whole displayed week. `null` on a normal visit. */
  initialFocusCell: { employeeId: string; workDate: string } | null;
  /** Recipe list data for the Recipes popup (WP A5b) -- same reads `/recipes/page.tsx` itself makes; recipe detail is fetched lazily, client-side, only once a specific recipe is opened. */
  recipeGroups: WorkforceRecipeGroup[] | null;
  recipeTitleFieldByRecipeId: Record<string, RecipeTranslationField>;
  recipeMediaUrlByRecipeId: Record<string, string>;
  recipeCanManage: boolean;
  /** 4B-4a (0138): caller holds core.role.manage (Owner/Admin), resolved server-side -- offers 店長にする / 店長から外す. The RPC re-checks. */
  canAppointManagers: boolean;
  /** 4B-4b (0140): caller holds the tenant_owner role, resolved server-side (`isTenantOwner`) -- offers 管理者にする / 管理者から外す. The RPC re-checks. */
  canAppointAdmins: boolean;
  /** The caller's own employee row id (null when they have none) -- their own row never offers a role change. */
  selfStaffId: string | null;
  /** DEBT-139 L3: open stores of this workspace the caller sees -- two or more offer the Manager scope choice and the move dialog. */
  activeLocationCount: number;
  /** DEBT-139 L3: caller holds core.location.manage tenant-wide (Owner / Admin), resolved server-side -- the 「店舗」 section and 「別の店舗へ移動」. The RPCs re-check. */
  canManageLocations: boolean;
  /** The workspace's stores (open + archived, main store first) -- only when `canManageLocations`, else empty. */
  storeGroups: { active: TenantStoreRow[]; archived: TenantStoreRow[] };
  /** Per-weekday staffing requirements + max monthly hours (WP A8's Settings section). `null` when no row has been saved yet -- the section renders its own defaults in that case. */
  scheduleSettings: WorkforceScheduleSettings | null;
  /** Latest scheduled auto-create run-log rows for this location (DEBT-074) -- `null` if the read failed. */
  autoScheduleRuns: AutoScheduleRun[] | null;
}

function weekDates(periodStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addIsoDays(periodStart, i));
}

/**
 * Round 3 (2026-08-22) week-navigation performance: matches `page.tsx`'s own
 * `MAX_WEEK_OFFSET` sanity cap. Plain Prev/This week/Next clicks used to be
 * `<Link href="/manager?weekOffset=...">` -- a full server navigation that
 * re-ran this page's entire ~16-item data batch (staff, shift types,
 * requests, attendance, invitations, exchanges, inventory, recipes,
 * settings) even though only the assignments actually change per week. The
 * earlier preview reference surface already proved the fix:
 * preload a bounded assignment window once, then treat week navigation as a
 * pure client-side filter (`activeWeekOffset` state + `window.history.
 * replaceState`, never `router.push`/`router.refresh()`). This page already
 * fetches exactly that window server-side for the shift-exchange panel
 * (`exchangeAssignments`, -8..+8 weeks) -- reused here as the schedule
 * grid's own window instead of adding a second fetch.
 */
const MIN_WEEK_OFFSET = -8;
const MAX_WEEK_OFFSET = 8;

/**
 * Mission 8 Quality Sweep fix (F11): previously always rendered the English
 * `Mon/Tue/Wed...` abbreviation regardless of `lang` -- live-confirmed on
 * `preview.oruwa.jp` under the Japanese UI. Now routes through the shared
 * `weekdayLabel` helper the Staff dashboard's own schedule grid
 * (`ShiftTable`) already uses correctly.
 */
function formatWeekday(isoDate: string, lang: Lang): string {
  // `weekdayLabel` resolves the weekday via the Date's LOCAL `.getDay()`
  // (see `weekdayIndexMonFirst`, `@/lib/demo/cafe/format.ts`) -- construct a
  // local-midnight Date (no `Z` suffix), matching the exact convention the
  // Staff dashboard's own `ShiftTable` already uses correctly. An
  // independent review of this fix's first draft caught that the old `Z`
  // (UTC) suffix carried over from this function's previous
  // English-only implementation silently mismatched `weekdayLabel`'s local-
  // time expectation, producing a wrong weekday for any browser session
  // west of UTC.
  return weekdayLabel(new Date(`${isoDate}T00:00:00`), lang);
}

/**
 * Outer wrapper: mounts the shared `LangProvider` (`@/lib/demo/cafe/i18n`,
 * the same JA/EN mechanism the canonical Staff dashboard already uses)
 * around the whole Manager page body -- Cafe v2.1 Mission 2's first adoption
 * of it on this page (previously English-only, no lang mechanism at all).
 * Split out because a component cannot call `useLang()` above its own
 * `LangProvider` ancestor.
 */
export function ManagerDashboardClient({ inventoryNameTranslations, ...props }: ManagerDashboardClientProps) {
  return (
    <LangProvider>
      <InventoryItemNamesProvider translations={inventoryNameTranslations}>
        <ManagerDashboardBody {...props} />
      </InventoryItemNamesProvider>
    </LangProvider>
  );
}

function ManagerDashboardBody({
  tenantId,
  tenantName,
  locationName,
  locationId,
  displayName,
  positionLabel,
  tenantOptions,
  locationOptions,
  timeZone,
  periodStart,
  periodEnd,
  weekOffset,
  staff,
  lineLinks,
  shiftTypes,
  requests,
  assignments,
  correctionRequests,
  attendance,
  attendanceRange,
  invitations,
  shiftExchanges,
  exchangeAssignments,
  staffMessages,
  inventoryEnabled,
  purchasesEnabled,
  recipesEnabled,
  moduleOrder,
  packageCodes,
  allergensEnabled,
  operationsEnabled,
  inventoryItems,
  inventoryMediaUrlByItemId,
  purchasesItems,
  purchaseHistory,
  purchasesAwaiting,
  operationsTemplates,
  operationsItems,
  operationsItemsError,
  operationsSchedules,
  operationsSchedulesError,
  operationsTodayTasks,
  operationsOpenExceptions,
  issuesEnabled,
  issuesOpen,
  issuesAll,
  weeklyReviewEnabled,
  initialPopup,
  initialFocusCell,
  recipeGroups,
  recipeTitleFieldByRecipeId,
  recipeMediaUrlByRecipeId,
  recipeCanManage,
  canAppointManagers,
  canAppointAdmins,
  selfStaffId,
  activeLocationCount,
  canManageLocations,
  storeGroups,
  scheduleSettings,
  autoScheduleRuns,
}: Omit<ManagerDashboardClientProps, 'inventoryNameTranslations'>) {
  const router = useRouter();
  const allStores = useMemo(() => [...storeGroups.active, ...storeGroups.archived], [storeGroups]);
  const inventoryItemName = useInventoryItemName();
  const { lang } = useLang();
  const t = (key: Parameters<typeof tManagerDashboard>[1]) => tManagerDashboard(lang, key);
  // Module names come from the package vocabulary (Cafe words by default).
  const vocabulary = useMemo(() => resolveVocabulary(packageCodes), [packageCodes]);
  const word = (key: VocabularyKey) => vocabularyWord(vocabulary, lang, key);
  // QA3 (2026-10-15): tab title follows the JA/EN toggle (server metadata is the JA default).
  useDocumentTitle(lang === 'en' ? 'Manager' : 'マネージャー');

  // Live updates by push (0127): a Staff request, mail, issue, clock-in,
  // Operations exception or stock count -- or another Manager / the cloud
  // auto-schedule runner -- sends a signal on the tenant's :manager topic and
  // the dashboard re-reads its server data once (coalesced: 2 s after the
  // last signal, at most every 10 s). Before this the Manager saw Staff
  // changes only after a manual reload. The 15 min timer is a safety net.
  const livePageRefresh = useMemo(() => createCoalescer(() => router.refresh(), { debounceMs: 2000, minGapMs: 10_000 }), [router]);
  useEffect(() => () => livePageRefresh.cancel(), [livePageRefresh]);
  useLiveSignals({
    topics: [managerTopic(tenantId)],
    locationId,
    onSignal: (area) => {
      if (area !== 'recipes') livePageRefresh.trigger();
    },
    onResync: () => livePageRefresh.trigger(),
  });
  useVisiblePolling(async () => router.refresh(), { intervalMs: POLL_SAFETY_INTERVAL_MS });
  const [isPending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);
  const [activeResult, setActiveResult] = useState<{ staffId: string; tone: 'success' | 'error'; message: string } | null>(null);
  // Add/Edit-staff state, focus-restore ref-maps, and their Escape handling
  // now live inside `ManageStaffPopup` (WP A4) -- this button just opens the
  // popup; `useRestoreFocusOnClose` (via the design-kit `Modal` it wraps)
  // handles returning focus here on every close path.
  const [staffPopupOpen, setStaffPopupOpen] = useState(false);
  const [purchasesPopupOpen, setPurchasesPopupOpen] = useState(initialPopup === 'purchases');
  const [inventoryPopupOpen, setInventoryPopupOpen] = useState(initialPopup === 'inventory');
  const [operationsPopupOpen, setOperationsPopupOpen] = useState(initialPopup === 'operations');
  const [issuesPopupOpen, setIssuesPopupOpen] = useState(initialPopup === 'issues');
  const [weeklyReviewPopupOpen, setWeeklyReviewPopupOpen] = useState(initialPopup === 'weekly-review');
  // Which Inventory tab the popup should open on -- 'all' from every normal
  // entry point, 'shortage' ("Need reorder") when opened from the Needs
  // attention panel's "Inventory shortage" item, so the manager lands
  // directly on the tab that answers what they clicked, instead of always
  // opening on "All" and requiring an extra manual click.
  const [inventoryPopupInitialFilter, setInventoryPopupInitialFilter] = useState<'all' | 'shortage'>('all');
  // Items currently marked "bought" in Purchases -- fed into the Inventory
  // popup below as a reminder icon (see the identical derivation on the
  // Staff dashboard). Reuses `purchasesItems` (already fetched for the
  // Manager's own Purchases popup), no second query.
  const inventoryBoughtItemIds = useMemo(
    () => (purchasesItems ?? []).filter((i) => i.purchaseStatus === 'bought').map((i) => i.itemId),
    [purchasesItems],
  );
  const [recipesPopupOpen, setRecipesPopupOpen] = useState(initialPopup === 'recipes');
  // WP-11: Correction/Exchange requests moved from always-visible sections into popups, triggered from AttentionPanel's cards.
  const [correctionsPopupOpen, setCorrectionsPopupOpen] = useState(false);
  const [exchangesPopupOpen, setExchangesPopupOpen] = useState(false);
  const [staffMessagesPopupOpen, setStaffMessagesPopupOpen] = useState(false);
  // Shift-requests review popup (v2.1 UI-only, Settings entry point).
  const [shiftRequestsPopupOpen, setShiftRequestsPopupOpen] = useState(false);
  // WP A6: the cell editor is now a design-kit `Modal` (`ShiftCellEditorModal`),
  // which handles its own focus-restore/Escape internally -- no more
  // ref-map/requestAnimationFrame bookkeeping here.
  const [editingCell, setEditingCell] = useState<{ staffId: string; date: string } | null>(null);
  const [staffDetailId, setStaffDetailId] = useState<string | null>(null);
  const [staffDetailKey, setStaffDetailKey] = useState<string | null>(null);
  const [confirmDeactivateStaffId, setConfirmDeactivateStaffId] = useState<string | null>(null);
  const [scheduleHelpOpen, setScheduleHelpOpen] = useState(false);
  // Manual "auto-create schedule" (restored 2026-09-03). The client sends
  // only { locationId, periodStart, periodEnd } for the week being viewed;
  // the server owns the staffing windows / headcount / hours cap.
  const [autoCreateConfirmOpen, setAutoCreateConfirmOpen] = useState(false);
  const [publishWeekConfirmOpen, setPublishWeekConfirmOpen] = useState(false);
  const [publishWeekError, setPublishWeekError] = useState<string | null>(null);
  const [autoCreateResult, setAutoCreateResult] = useState<RunAutoDistributionActionResult | null>(null);
  const [lastAutoCreateResult, setLastAutoCreateResult] = useState<
    { created: number; shortages: number; unplaced: number; missingPreferences: number } | null
  >(null);
  const [autoCreateUndoing, setAutoCreateUndoing] = useState(false);

  const [activeWeekOffset, setActiveWeekOffset] = useState(weekOffset);
  // Seeded once from the already-fetched -8..+8 week `exchangeAssignments`
  // window (falls back to the narrower current-week `assignments` only if
  // that window failed to load) -- see `MIN_WEEK_OFFSET`'s doc comment.
  // `localAssignments` below still filters this down to the displayed
  // week's `dates`, so every existing consumer's behavior is unchanged;
  // only where the data comes from (preloaded window vs. per-week fetch)
  // is different.
  const [scheduleWindowAssignments, setScheduleWindowAssignments] = useState<WorkforceShiftAssignment[]>(
    exchangeAssignments ?? assignments ?? [],
  );
  // Every create/update/remove-shift action below still calls `router.refresh()`
  // to get correct server-verified data after a write (unchanged) -- this
  // keeps the client-held window in sync with that fresh data. Pure Prev/
  // Next/This-week navigation never touches this effect (it only reacts to
  // the `exchangeAssignments`/`assignments` props actually changing, which a
  // plain client-side week switch does not do).
  useEffect(() => {
    setScheduleWindowAssignments(exchangeAssignments ?? assignments ?? []);
  }, [exchangeAssignments, assignments]);
  const activePeriodStart = useMemo(
    () => addIsoDays(periodStart, (activeWeekOffset - weekOffset) * 7),
    [periodStart, activeWeekOffset, weekOffset],
  );
  const activePeriodEnd = useMemo(
    () => addIsoDays(periodEnd, (activeWeekOffset - weekOffset) * 7),
    [periodEnd, activeWeekOffset, weekOffset],
  );
  const dates = useMemo(() => weekDates(activePeriodStart), [activePeriodStart]);
  const todayIso = useMemo(() => todayIsoInTimeZone(timeZone), [timeZone]);

  function weekHref(targetOffset: number) {
    return targetOffset === 0 ? '/manager' : `/manager?weekOffset=${targetOffset}`;
  }

  function navigateToWeek(targetOffset: number) {
    if (targetOffset === activeWeekOffset || targetOffset < MIN_WEEK_OFFSET || targetOffset > MAX_WEEK_OFFSET) return;
    // Pure client-side date-range filter over the already-preloaded window --
    // no Server Action call, no `router.push`/`router.refresh()` (which would
    // re-run this whole page's data batch and reset scroll).
    setActiveWeekOffset(targetOffset);
    window.history.replaceState(null, '', weekHref(targetOffset));
  }

  const shiftTypeById = useMemo(
    () => new Map((shiftTypes ?? []).map((st) => [st.shiftTypeId, st])),
    [shiftTypes],
  );
  // WP A8: passed to shiftChipColors so active shift types never collide on
  // the same chip tone (position-based, not hash-based).
  const activeShiftTypeIds = useMemo(() => (shiftTypes ?? []).filter((st) => st.isActive).map((st) => st.shiftTypeId), [shiftTypes]);
  const staffById = useMemo(() => new Map((staff ?? []).map((s) => [s.staffId, s])), [staff]);
  const isLineLinkedByEmployeeId = useMemo(
    () => new Map((lineLinks ?? []).filter((l) => l.isActive).map((l) => [l.employeeId, true])),
    [lineLinks],
  );
  // At most one PENDING row per employee (DB-enforced, 0064); when none is
  // pending, show the most recently updated row (e.g. a past revoke) so
  // Revoke/Resend history stays visible instead of silently vanishing.
  const latestInvitationByEmployeeId = useMemo(() => {
    const map = new Map<string, WorkforceEmployeeInvitation>();
    for (const inv of invitations ?? []) {
      const existing = map.get(inv.employeeId);
      if (!existing || inv.status === 'pending' || (existing.status !== 'pending' && inv.updatedAt > existing.updatedAt)) {
        map.set(inv.employeeId, inv);
      }
    }
    return map;
  }, [invitations]);
  const attendanceById = useMemo(
    () => new Map((attendance ?? []).map((a) => [a.attendanceId, a])),
    [attendance],
  );
  // The Inventory popup's "counted by" label needs the same decrypted
  // staffId -> name map the Staff section already has as `staff` -- no
  // separate fetch, just reshaped here.
  const staffNameById = useMemo(
    () => Object.fromEntries((staff ?? []).map((s) => [s.staffId, s.name])),
    [staff],
  );

  const pendingCorrections = useMemo(
    () => (correctionRequests ?? []).filter((r) => r.status === 'pending'),
    [correctionRequests],
  );
  // WP-11: unsliced -- CorrectionRequestsPopup itself caps to the most-recent
  // 10 by default and offers an "Archive" toggle to see the rest, instead of
  // this component silently discarding anything past 10.
  const decidedCorrections = useMemo(
    () => (correctionRequests ?? []).filter((r) => r.status !== 'pending').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [correctionRequests],
  );

  // Staff<->Manager Mail (0090): staff-authored, unread, non-archived/deleted
  // messages across every thread -- folded into AttentionPanel's Level-1
  // total at that component's own render site (Mail is deliberately not a
  // `ManagerAttentionCategory`, see attention-panel.tsx's own doc comment).
  const unreadMailCount = useMemo(
    () => (staffMessages ?? []).filter((m) => m.senderRole === 'staff' && !m.isRead && !m.archivedAt && !m.deletedAt).length,
    [staffMessages],
  );

  // Issues & Handover (Cafe v2.2 WP2, Slice B): this entry point's OWN count
  // badge -- the number of open (not-yet-acknowledged) issues needing
  // action, i.e. `kind='issue' && severity='important' && status='open'`.
  // QA3 (2026-10-14): open issues now also feed AttentionPanel's `issue`
  // category; its action-required count uses this exact same rule
  // (`classifyIssueForAttention`), so the badge and the panel never disagree.
  const issuesNeedingActionCount = useMemo(
    () => (issuesOpen ?? []).filter((issue) => issue.kind === 'issue' && issue.severity === 'important' && issue.status === 'open').length,
    [issuesOpen],
  );

  // 'open' (no candidate yet, or a plain change/cancel request) and
  // 'accepted' (a colleague has taken an exchange, awaiting Manager
  // decision) are the two states a Manager can act on -- mirrors
  // `PreviewShiftExchangeManagerPanel`'s `relevant` filter.
  const pendingExchanges = useMemo(
    () => (shiftExchanges ?? []).filter((e) => e.status === 'open' || e.status === 'accepted'),
    [shiftExchanges],
  );
  // WP-11: unsliced -- ShiftExchangeRequestsPopup itself caps to the
  // most-recent 10 by default and offers an "Archive" toggle for the rest.
  const decidedExchanges = useMemo(
    () =>
      (shiftExchanges ?? [])
        .filter((e) => e.status === 'approved' || e.status === 'rejected' || e.status === 'cancelled')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [shiftExchanges],
  );
  const exchangeAssignmentById = useMemo(
    () => new Map((exchangeAssignments ?? []).map((a) => [a.assignmentId, a])),
    [exchangeAssignments],
  );

  // Server-computed per-item shortage status (`api.inventory_item_status`),
  // same derivation the Inventory dashboard's own count badge already uses
  // -- not a new business rule, just read here too. `null` (not 0) when the
  // module is disabled or the read failed, so the Attention layer omits the
  // line entirely instead of falsely claiming "0 items need restocking".
  // `inventoryItems` now includes deactivated items too (`includeInactive:
  // true`, so the Inventory popup's "Deactivated" tab has something to show)
  // -- `i.isActive` here keeps a deactivated-but-understocked item out of
  // this count and the queue below it, same as the Inventory popup's own
  // Need-reorder/OK tabs already require.
  const inventoryShortageCount = useMemo(
    () => (inventoryEnabled && inventoryItems ? inventoryItems.filter((i) => i.isActive && i.status === 'shortage').length : null),
    [inventoryEnabled, inventoryItems],
  );

  const localAssignments = useMemo(
    () =>
      scheduleWindowAssignments
        // Drop rows with no assignee: `undoAutoDistribution` and the pre-run
        // proposal-replace both null `employee_id` (never DELETE -- no grant
        // in this slice), and a manual unassign keeps a published audit row
        // the same way. Such rows are invisible in the grid (cells key by
        // employee) but were still being counted in `dailyStaffingCoverage`
        // and the week legend -- an orphaned row could hide a real shortage
        // "!" marker. Filter them out once, here, at the single source.
        .filter((a) => a.employeeId !== null)
        .map((a) => {
          const start = utcIsoToLocalDateTime(a.startsAt, timeZone);
          const end = utcIsoToLocalDateTime(a.endsAt, timeZone);
          return { assignment: a, workDate: start.workDate, startsAtLocal: start.localTime, endsAtLocal: end.localTime };
        })
        .filter((a) => dates.includes(a.workDate)),
    [scheduleWindowAssignments, dates, timeZone],
  );

  // QA3 (2026-10-15): a deactivated staff member leaves the Weekly Schedule
  // grid, except in a week where they still have a shift (history stays visible).
  const scheduleStaff = useMemo(() => {
    if (staff === null) return null;
    const assignedIds = new Set(localAssignments.map((a) => a.assignment.employeeId));
    return staff.filter((s) => s.isActive || assignedIds.has(s.staffId));
  }, [staff, localAssignments]);

  // Drafts (auto-created, `published = false`) in the displayed week. The grid
  // deliberately draws drafts and published shifts the same (Founder Review
  // Round 2), so this count is the Manager's only signal that staff cannot
  // see part of the week yet -- shown next to the Publish action.
  const unpublishedThisWeekCount = useMemo(
    () => localAssignments.filter((a) => !a.assignment.published && a.assignment.locationId === locationId).length,
    [localAssignments, locationId],
  );

  // Cafe v2.1 QA audit P2-10: employee/date pairs with both a submitted
  // Unavailable preference and a currently assigned (draft or published)
  // shift -- previously publishable with no warning at all.
  const unavailableConflictCellKeys = useMemo(
    () => computeUnavailableConflictCellKeys(requests ?? [], localAssignments.map((a) => ({ employeeId: a.assignment.employeeId, workDate: a.workDate }))),
    [requests, localAssignments],
  );

  const unavailableConflictRecords = useMemo(
    () => computeUnavailableConflictRecords(requests ?? [], localAssignments.map((a) => ({ employeeId: a.assignment.employeeId, workDate: a.workDate }))),
    [requests, localAssignments],
  );

  // WP A6: legend row above the schedule grid -- every active shift type
  // plus any type this displayed week still references even if it has since
  // been deactivated.
  const weekLegendTypes = useMemo(
    () =>
      shiftTypesForWeekLegend(
        (shiftTypes ?? []).filter((st) => st.isActive),
        localAssignments.filter((a) => dates.includes(a.workDate)).map((a) => ({ shiftTypeId: a.assignment.shiftTypeId })),
        shiftTypeById,
      ),
    [shiftTypes, localAssignments, dates, shiftTypeById],
  );

  // Round 3 (2026-08-22): distinct custom (no-shiftTypeId) time ranges
  // actually assigned this week, so a manager who typed a one-off time still
  // gets a legend entry for it -- sorted by start time for a stable reading
  // order.
  const weekCustomTimeRanges = useMemo(() => {
    const seen = new Map<string, { startsAtLocal: string; endsAtLocal: string }>();
    for (const a of localAssignments) {
      if (!dates.includes(a.workDate) || a.assignment.shiftTypeId) continue;
      const key = `${a.startsAtLocal}-${a.endsAtLocal}`;
      if (!seen.has(key)) seen.set(key, { startsAtLocal: a.startsAtLocal, endsAtLocal: a.endsAtLocal });
    }
    return Array.from(seen.values()).sort((x, y) => x.startsAtLocal.localeCompare(y.startsAtLocal));
  }, [localAssignments, dates]);

  // Shift preferences Settings-card summary, derived from data already loaded
  // (requests/staff) -- no new fetch. Counts NEXT month: that is the month
  // the Staff "submit next month's shift preference" modal submits for
  // (2026-10-06 recovery -- this used to count the current month, so the
  // card and popup never showed what staff were actually submitting).
  const shiftRequestsMonthPrefix = nextMonthPrefix(todayIso);
  const shiftRequestsSummary = useMemo(() => {
    if (staff === null || requests === null) return null;
    const activeStaffIds = staff.filter((s) => s.isActive).map((s) => s.staffId);
    const submittedIds = new Set(
      requests.filter((r) => r.workDate.startsWith(shiftRequestsMonthPrefix)).map((r) => r.employeeId),
    );
    const submitted = activeStaffIds.filter((id) => submittedIds.has(id)).length;
    const total = activeStaffIds.length;
    return { submitted, total, missing: total - submitted };
  }, [staff, requests, shiftRequestsMonthPrefix]);

  // Round 3 (2026-08-22): "Estimated labour cost" box below the grid,
  // matching the earlier preview reference table exactly --
  // current-month worked hours (from `attendance`, not the displayed week's
  // scheduled shifts) times each staff member's hourly wage, summed. An
  // operational estimate for the Manager, not a payroll run.
  const estimatedLabourCost = useMemo(
    () => monthlyLabourCostSummary(staff ?? [], attendance ?? [], todayIso.slice(0, 7)),
    [staff, attendance, todayIso],
  );

  // WP-8: understaffed-day "!" marker (column header) -- dates in the
  // displayed week whose assigned headcount is below the Settings-configured
  // required headcount for that weekday. Pure frontend, reuses data already
  // loaded (scheduleSettings, localAssignments) -- no new fetch.
  //
  // Founder Review Round 2 (2026-08-22): carries the actual
  // required/scheduled/missing numbers now (not just a boolean), so the day
  // header can explain the shortage instead of showing an unexplained "!".
  const dailyStaffingCoverage = useMemo(
    () =>
      computeDailyStaffingCoverage(
        dates,
        scheduleSettings?.requiredHeadcountByWeekday ?? null,
        localAssignments.filter((a) => dates.includes(a.workDate)).map((a) => a.workDate),
      ),
    [dates, scheduleSettings, localAssignments],
  );
  const staffingCoverageByDate = useMemo(
    () => new Map(dailyStaffingCoverage.map((c) => [c.workDate, c])),
    [dailyStaffingCoverage],
  );

  // WP-8: per-cell "!" marker for a PAST day with a pending correction
  // request awaiting Manager review -- same `pendingCorrections` data the
  // Attention layer and the always-visible corrections section already use.
  const pendingCorrectionCellKeys = useMemo(
    () => computePendingCorrectionCellKeys(pendingCorrections, todayIso),
    [pendingCorrections, todayIso],
  );

  // Round 3 (2026-08-22): the actual request object behind each flagged
  // cell, so the Shift Cell Editor can render its own Approve/Reject block
  // instead of a plain notice -- same `workDate < todayIso` condition
  // `computePendingCorrectionCellKeys` already applies (a correction only
  // ever targets a past date).
  const pendingCorrectionByCellKey = useMemo(() => {
    const map = new Map<string, WorkforceShiftRequest>();
    for (const r of pendingCorrections) {
      if (r.workDate < todayIso) map.set(cellKey(r.employeeId, r.workDate), r);
    }
    return map;
  }, [pendingCorrections, todayIso]);

  // QA3 (2026-10-14): open Issues and open Operations exceptions now feed
  // the Attention panel too (a Staff 「重要」 report previously moved only the
  // Issues entry-point badge, never 「要確認」). `null` when the module is off
  // or its read failed -- the category is then omitted, never shown as zero.
  const attentionOpenExceptions = useMemo(
    () => (operationsEnabled && operationsOpenExceptions ? operationsOpenExceptions : null),
    [operationsEnabled, operationsOpenExceptions],
  );
  const attentionOpenIssues = useMemo(() => (issuesEnabled && issuesOpen ? issuesOpen : null), [issuesEnabled, issuesOpen]);

  // QA4 F11-C 「シフト外の出勤」: today's clock-ins (and still-open ones of the
  // last few days) with no shift that day. Checked against the whole
  // preloaded -8..+8 week shift window, not just the displayed week, so
  // paging the grid never changes the result. No new fetch. If that window
  // failed to load, the rule is skipped rather than guessing from a single
  // week (which would flag every clock-in outside it).
  const clockInsWithoutShift = useMemo(
    () =>
      exchangeAssignments === null
        ? []
        : computeClockInWithoutShift(
            attendance ?? [],
            exchangeAssignments.map((a) => ({
              employeeId: a.employeeId,
              startWorkDate: utcIsoToLocalDateTime(a.startsAt, timeZone).workDate,
              endWorkDate: utcIsoToLocalDateTime(a.endsAt, timeZone).workDate,
            })),
            todayIso,
          ),
    [attendance, exchangeAssignments, timeZone, todayIso],
  );

  const attentionItems = useMemo(
    () =>
      computeManagerAttention({
        pendingCorrectionCount: pendingCorrections.length,
        pendingExchangeCount: pendingExchanges.length,
        openIssueCounts: countOpenIssuesForAttention(
          attentionOpenIssues,
          new Set((attentionOpenExceptions ?? []).map((e) => e.exceptionId)),
        ),
        openOperationsExceptionCounts: countOpenOperationsExceptionsForAttention(attentionOpenExceptions),
        unavailableConflictCount: unavailableConflictCellKeys.size,
        clockInWithoutShiftCount: clockInsWithoutShift.length,
        inventoryShortageCount,
      }),
    [pendingCorrections.length, pendingExchanges.length, attentionOpenIssues, attentionOpenExceptions, unavailableConflictCellKeys, clockInsWithoutShift, inventoryShortageCount],
  );

  // Level-3 concrete "who/what/when" queue behind the Level-1/2 counts above
  // (Manager Attention UX Reconciliation, 2026-08-21) -- built from the same
  // `pendingCorrections`/`pendingExchanges`/conflict/inventory data the
  // counts already derive from, no new fetch or business rule.
  const attentionQueueItems = useMemo(
    () =>
      buildManagerAttentionQueue({
        pendingCorrections: pendingCorrections.map((r) => ({ requestId: r.requestId, employeeId: r.employeeId, workDate: r.workDate })),
        pendingExchanges: pendingExchanges.map((e) => {
          const shift = exchangeAssignmentById.get(e.shiftId);
          return {
            exchangeId: e.exchangeId,
            employeeId: e.requesterEmployeeId,
            workDate: shift ? utcIsoToLocalDateTime(shift.startsAt, timeZone).workDate : null,
            // Mirrors ShiftExchangeRequestsPopup's own `canApprove`: an
            // 'exchange' request has nothing to approve into until a
            // colleague has accepted it.
            canApprove: e.requestKind !== 'exchange' || Boolean(e.replacementEmployeeId),
            requestKind: e.requestKind,
          };
        }),
        openIssues: attentionOpenIssues ?? [],
        openOperationsExceptions: attentionOpenExceptions ?? [],
        unavailableConflicts: unavailableConflictRecords,
        clockInsWithoutShift,
        inventoryShortageItems:
          inventoryEnabled && inventoryItems
            ? inventoryItems
                .filter((i) => i.isActive && i.status === 'shortage')
                .map((i) => ({ itemId: i.itemId, name: inventoryItemName(i.itemId, i.name), actualQuantity: i.actualQuantity, requiredQuantity: i.requiredQuantity }))
            : [],
      }),
    [pendingCorrections, pendingExchanges, exchangeAssignmentById, timeZone, attentionOpenIssues, attentionOpenExceptions, unavailableConflictRecords, clockInsWithoutShift, inventoryEnabled, inventoryItems, inventoryItemName],
  );

  // Attention "View shift" deep-link: once the correct week's data has
  // loaded (this only ever fires after a navigation `initialFocusCell`
  // itself triggered, or on first mount from a bookmarked URL), open the
  // same cell editor a manual click would and scroll the schedule into
  // view. `consumedFocusCellRef` prevents re-opening the editor on a later
  // unrelated re-render (e.g. after `router.refresh()` from an unrelated
  // action) once this exact target has already been handled.
  const consumedFocusCellRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialFocusCell) return;
    const key = `${initialFocusCell.employeeId}:${initialFocusCell.workDate}`;
    if (consumedFocusCellRef.current === key) return;
    if (!dates.includes(initialFocusCell.workDate)) return;
    consumedFocusCellRef.current = key;
    setEditingCell({ staffId: initialFocusCell.employeeId, date: initialFocusCell.workDate });
    document.getElementById('weekly-schedule')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [initialFocusCell, dates]);

  // Attention "View shift" action (unavailable_conflict queue items): if the
  // conflict's date is outside the Manager's currently displayed week,
  // switch weeks first -- Round 3 (2026-08-22): this is now the same
  // client-side `navigateToWeek` plain Prev/Next uses (the target week's
  // assignments are already in the preloaded window), not a `router.push`
  // full navigation.
  function handleViewShift(employeeId: string, workDate: string) {
    if (!dates.includes(workDate)) {
      navigateToWeek(weekOffsetForWorkDate(todayIso, workDate));
    }
    setEditingCell({ staffId: employeeId, date: workDate });
    document.getElementById('weekly-schedule')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // 4B-4b Owner checklist 「はじめにやること」: Owner only (the server-resolved
  // tenant_owner flag, `canAppointAdmins`). Not for an Admin (4C live QA
  // 2026-10-25): an Admin is usually an employee row itself, so "every staff
  // row except self" showed 0 / 3 where the Owner saw 2 / 3 for the same store.
  // Derived purely from props this page already has -- no new read. `null`
  // when the roster read failed (nothing trustworthy to show).
  const ownerChecklist = useMemo(
    () =>
      canAppointAdmins && staff !== null
        ? deriveOwnerChecklist({ staff, selfStaffId, assignments: exchangeAssignments ?? assignments })
        : null,
    [canAppointAdmins, staff, selfStaffId, exchangeAssignments, assignments],
  );

  function handleOwnerChecklistAction(step: OwnerChecklistStepId) {
    if (step === 'first_shift') {
      document.getElementById('weekly-schedule')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // Keyboard/screen-reader users land on the schedule too, not just the viewport.
      document.getElementById('weekly-schedule-heading')?.focus({ preventScroll: true });
      return;
    }
    markPopupTriggerClick('manage-staff');
    setStaffPopupOpen(true);
  }

  // After 「閉じる」 the focused button is gone: continue from the page's main
  // landmark (page.tsx gives it tabIndex=-1) instead of dropping focus to <body>.
  function handleOwnerChecklistClosed() {
    document.getElementById('manager-main')?.focus({ preventScroll: true });
  }

  function assignmentFor(staffId: string, date: string) {
    return localAssignments.find((a) => a.assignment.employeeId === staffId && a.workDate === date);
  }

  function cellKey(staffId: string, date: string) {
    return `${staffId}:${date}`;
  }

  // Shared by the table (>=768px, staff x date grid) and the day-grouped
  // card list (<768px, one card per date) so the assign/edit logic for a
  // single staff/date cell only exists once.
  //
  // Weekly Schedule redesign (2026-08-22): the whole cell is now one
  // `<button>` -- a shift chip (filled) or a quiet "+" (empty), click/tap/
  // Enter/Space anywhere on it opens `ShiftCellEditorModal`. This replaces
  // the previous stacked badges + separate "Assign"/"Edit" button, and
  // (published shifts) the previous "Published -- read-only" dead end --
  // published shifts are click-to-edit too now, gated by the editor's own
  // controlled-edit confirmation (`shift-cell-editor.tsx`), not hidden here.
  function renderScheduleCellContent(s: WorkforceStaffManageEntry, date: string) {
    const key = cellKey(s.staffId, date);
    const entry = assignmentFor(s.staffId, date);
    const isPast = date < todayIso;

    if (!entry) {
      if (!s.isActive) return <span style={mutedText}>-</span>;
      // Founder Review Round 2 (2026-08-22), section 6: a past empty cell is
      // not an ordinary "assign a future shift" affordance -- default
      // presentation is a quiet "-", not "+", so it doesn't read as "you
      // still need to fill this in" the way a genuinely open future/today
      // slot does. It's still the same click target (opens the same editor,
      // which shows its own "Correcting past schedule" notice) -- a
      // secondary, discoverable, keyboard/touch-accessible action, not a
      // hidden one.
      const ariaPrefix = isPast ? t('correctPastScheduleAriaLabelPrefix') : t('assignCellAriaLabelPrefix');
      const ariaLabel = `${ariaPrefix} — ${s.name} — ${date}`;
      return (
        <button
          type="button"
          className={hoverStyles.scheduleCellButton}
          style={scheduleCellButtonStyle(null)}
          disabled={isPending}
          aria-label={ariaLabel}
          title={ariaLabel}
          onClick={() => setEditingCell({ staffId: s.staffId, date })}
        >
          <span aria-hidden="true">{isPast ? '—' : '+'}</span>
        </button>
      );
    }

    // A custom shift with no resolvable shift type still has a real time on
    // the assignment itself -- show that instead of a generic "Custom",
    // which was also the site of the raw internal `CUSTOM_<timestamp>` code
    // leaking into the UI (this label must always go through
    // `shiftTypeDisplayLabel`, never `shiftType.code`, when a type does
    // resolve -- see that function's own doc comment).
    const shiftType = entry.assignment.shiftTypeId ? shiftTypeById.get(entry.assignment.shiftTypeId) : undefined;
    const timeRange = `${entry.startsAtLocal}-${entry.endsAtLocal}`;
    // Section 14: name AND time, not name alone -- a Manager scanning the
    // grid must not have to cross-reference the legend just to see when a
    // shift runs. A true custom shift (no resolvable type) has no separate
    // name to add -- its "label" already *is* the time range.
    const label = shiftType ? shiftTypeDisplayLabel(shiftType) : timeRange;
    const cellText = shiftType ? `${label} · ${timeRange}` : label;
    const tone = shiftChipColors(entry.assignment.shiftTypeId, activeShiftTypeIds);
    const hasCorrectionAlert = pendingCorrectionCellKeys.has(key);
    const hasConflictAlert = !hasCorrectionAlert && unavailableConflictCellKeys.has(key);

    // Founder Review Round 2 (2026-08-22), section 1/13: Draft/Published is
    // no longer part of this cell's identity at all -- no status dot, no
    // badge. Shift type (color + name + time) is the only identity a cell
    // carries; a conflict/correction is a small, secondary corner mark,
    // never the whole cell.
    // QA3 (2026-10-14): the visual cell deliberately carries no Draft badge,
    // but a screen-reader user must still learn the shift is not yet visible
    // to Staff. Accessible name only -- click/visual stay identical.
    const draftAriaSuffix = entry.assignment.published ? '' : t('draftCellAriaSuffix');
    const ariaParts = [t('editCellAriaLabelPrefix'), s.name, date, `${cellText}${draftAriaSuffix}`];
    if (hasCorrectionAlert) ariaParts.push(t('pendingCorrectionCellAriaLabel'));
    else if (hasConflictAlert) ariaParts.push(t('attentionConflictSummary'));
    const ariaLabel = ariaParts.join(' — ');

    return (
      <button
        type="button"
        className={hoverStyles.scheduleCellButton}
        style={scheduleCellButtonStyle(tone)}
        disabled={isPending}
        aria-label={ariaLabel}
        title={ariaLabel}
        onClick={() => setEditingCell({ staffId: s.staffId, date })}
      >
        <span aria-hidden="true" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{cellText}</span>
        {hasCorrectionAlert || hasConflictAlert ? (
          <span aria-hidden="true" style={{ ...cellAlertCornerStyle, background: hasCorrectionAlert ? colors.danger : colors.warning }}>
            !
          </span>
        ) : null}
      </button>
    );
  }

  // QA4 F11-A: today's presence under the today-column cell, with or without
  // a shift. Working = filled green dot + 「出勤中 09:58〜」; left = hollow grey
  // ring + 「退勤 17:02」 (shape differs too, never colour alone). The text is
  // visually hidden on phones but stays the accessible name (CSS module).
  // Live: a clock-in/out sends an `attendance` Realtime signal to the
  // manager topic, which already refreshes this page -- no polling added.
  function renderPresenceMarker(staffId: string) {
    const presence = attendancePresence(attendance ?? [], staffId, todayIso, timeZone);
    if (!presence) return null;
    const working = presence.state === 'working';
    // QA4 F12: lateness by the Weekly Review rule (0136), from the preloaded
    // shift window -- no new read. Shown as text, plus the time on phones in
    // the warning colour (never colour alone: the label says 遅刻).
    const lateMinutes = exchangeAssignments ? lateMinutesToday(attendance ?? [], exchangeAssignments, staffId, todayIso, timeZone) : null;
    const label =
      (working ? presenceWorkingLabel[lang](presence.sinceLocal) : presenceLeftLabel[lang](presence.atLocal)) +
      (lateMinutes !== null ? presenceLateSuffix[lang](lateMinutes) : '');
    return (
      <div className={dashboardStyles.presenceMarker} title={label} style={{ color: working ? colors.success : colors.textMuted }}>
        <span
          aria-hidden="true"
          style={{
            width: 8,
            height: 8,
            flexShrink: 0,
            borderRadius: 999,
            boxSizing: 'border-box',
            background: working ? colors.success : 'transparent',
            border: `2px solid ${working ? colors.success : colors.textMuted}`,
          }}
        />
        <span className={dashboardStyles.presenceText}>{label}</span>
        <span aria-hidden="true" className={dashboardStyles.presenceShort} style={lateMinutes !== null ? { color: colors.warningText } : undefined}>
          {working ? presence.sinceLocal : presence.atLocal}
        </span>
      </div>
    );
  }

  function handleSetActive(staffId: string, nextActive: boolean) {
    if (!nextActive) {
      setConfirmDeactivateStaffId(staffId);
      return;
    }
    performSetActive(staffId, true);
  }

  function performSetActive(staffId: string, nextActive: boolean) {
    setBanner(null);
    setActiveResult(null);
    setPendingAction(`active-${staffId}`);
    startTransition(async () => {
      const formData = new FormData();
      formData.set('staffId', staffId);
      if (nextActive) formData.set('isActive', 'true');
      const result = await setEmployeeActive(formData);
      // The page banner sits behind the open staff popup (4C live QA
      // 2026-10-25), so the popup also gets the outcome for this row.
      const outcome =
        result.status === 'success'
          ? { tone: 'success' as const, message: nextActive ? t('staffActivated') : t('staffDeactivated') }
          : { tone: 'error' as const, message: describeWriteError(result, lang) };
      setBanner(outcome);
      setActiveResult({ staffId, ...outcome });
      if (result.status === 'success') {
        router.refresh();
      }
      setPendingAction(null);
    });
  }

  function handleAutoCreate() {
    setBanner(null);
    setAutoCreateResult(null);
    setPendingAction('auto-create');
    startTransition(async () => {
      const result = await runAutoDistribution({
        locationId,
        periodStart: activePeriodStart,
        periodEnd: activePeriodEnd,
      });
      if (result.status === 'success') {
        const data = result.data;
        setAutoCreateResult(data);
        setLastAutoCreateResult({
          created: data.draftCount,
          shortages: data.shortages.length,
          unplaced: data.unplaced.length,
          missingPreferences: data.nonSubmitters.length,
        });
        router.refresh();
      } else if (result.status === 'invalid_config') {
        setBanner({ tone: 'error', message: autoCreateConfigErrorMessage[lang](result.reason) });
      } else {
        setBanner({ tone: 'error', message: describeWriteError(result, lang) });
      }
      setPendingAction(null);
    });
  }

  /**
   * Publish every draft in the displayed week (2026-10-07 Founder Acceptance
   * full QA: the Publish action promised by the automation help text had been
   * lost when it moved out of the grid header, so auto-created drafts could
   * only reach staff one cell-save at a time). Uses the existing
   * `publishSchedule` action: location- and period-scoped server-side, RLS
   * `wf_shifts_manage` (`workforce.shift.write`).
   */
  function handlePublishWeek() {
    setBanner(null);
    setPublishWeekError(null);
    setPendingAction('publish-week');
    startTransition(async () => {
      const formData = new FormData();
      formData.set('locationId', locationId);
      formData.set('periodStart', activePeriodStart);
      formData.set('periodEnd', activePeriodEnd);
      const result = await publishSchedule(formData);
      if (result.status === 'success') {
        setAutoCreateResult(null);
        setBanner({ tone: 'success', message: publishWeekDoneMessage[lang](result.data.published) });
        router.refresh();
      } else {
        // Shown next to the Publish button (Settings and the auto-create
        // result modal): the page banner sits under the result modal and off
        // screen on a phone, so a failure there looked like nothing happened.
        setPublishWeekError(describeWriteError(result, lang));
      }
      setPendingAction(null);
    });
  }

  function handleUndoAutoCreate(assignmentIds: string[]) {
    setAutoCreateUndoing(true);
    startTransition(async () => {
      const result = await undoAutoDistribution({ assignmentIds });
      if (result.status === 'success') {
        setAutoCreateResult(null);
        setLastAutoCreateResult(null);
        setBanner({ tone: 'success', message: t('autoCreateUndone') });
        router.refresh();
      } else {
        setBanner({ tone: 'error', message: describeWriteError(result, lang) });
      }
      setAutoCreateUndoing(false);
    });
  }

  function handleDecideCorrection(requestId: string, decision: ShiftRequestDecision) {
    setBanner(null);
    setPendingAction(`decide-${requestId}`);
    startTransition(async () => {
      const formData = new FormData();
      formData.set('requestId', requestId);
      formData.set('decision', decision);
      const result = await decideCorrectionRequest(formData);
      if (result.status === 'success') {
        setBanner({ tone: 'success', message: decision === 'approved' ? t('correctionApproved') : t('correctionRejected') });
        router.refresh();
      } else {
        setBanner({ tone: 'error', message: describeWriteError(result, lang) });
      }
      setPendingAction(null);
    });
  }

  function handleDecideExchange(exchangeId: string, decision: 'approved' | 'rejected') {
    setBanner(null);
    setPendingAction(`decide-exchange-${exchangeId}`);
    // Captured before the refresh replaces `shiftExchanges` (QA4 F10: banner names the request kind).
    const requestKind = (shiftExchanges ?? []).find((e) => e.exchangeId === exchangeId)?.requestKind ?? null;
    startTransition(async () => {
      const formData = new FormData();
      formData.set('exchangeId', exchangeId);
      formData.set('decision', decision);
      const result = await decideShiftExchange(formData);
      if (result.status === 'success') {
        setBanner({ tone: 'success', message: exchangeDecisionMessage[lang](requestKind, decision) });
        router.refresh();
      } else {
        setBanner({ tone: 'error', message: describeWriteError(result, lang) });
      }
      setPendingAction(null);
    });
  }

  function handleAssignReplacement(exchangeId: string, replacementEmployeeId: string) {
    setBanner(null);
    setPendingAction(`assign-replacement-${exchangeId}`);
    startTransition(async () => {
      const formData = new FormData();
      formData.set('exchangeId', exchangeId);
      formData.set('replacementEmployeeId', replacementEmployeeId);
      const result = await assignShiftExchangeReplacement(formData);
      if (result.status === 'success') {
        setBanner({ tone: 'success', message: t('replacementAssigned') });
        router.refresh();
      } else {
        setBanner({ tone: 'error', message: describeWriteError(result, lang) });
      }
      setPendingAction(null);
    });
  }

  // Staff<->Manager Mail (0090): mark-read/archive/delete are quiet, no
  // page-level banner (mark-read in particular can fire several times in a
  // row when a thread with multiple unread messages is opened -- see
  // `StaffMessagesPopup`'s own opening effect) -- same `startTransition`/
  // `pendingAction`/`router.refresh()` shape as `handleDecideCorrection`
  // otherwise.
  function handleMarkMessageRead(messageId: string) {
    setPendingAction(`mark-read-message-${messageId}`);
    startTransition(async () => {
      const formData = new FormData();
      formData.set('messageId', messageId);
      await markStaffMessageReadAction(formData);
      router.refresh();
      setPendingAction(null);
    });
  }

  function handleArchiveMessage(messageId: string) {
    setPendingAction(`archive-message-${messageId}`);
    startTransition(async () => {
      const formData = new FormData();
      formData.set('messageId', messageId);
      await archiveStaffMessageAction(formData);
      router.refresh();
      setPendingAction(null);
    });
  }

  function handleSendManagerMessage(employeeId: string, body: string) {
    setBanner(null);
    setPendingAction(`send-message-${employeeId}`);
    startTransition(async () => {
      const formData = new FormData();
      formData.set('employeeId', employeeId);
      formData.set('body', body);
      const result = await submitManagerMessage(formData);
      if (result.status !== 'success') {
        setBanner({ tone: 'error', message: describeWriteError(result, lang) });
      }
      router.refresh();
      setPendingAction(null);
    });
  }

  return (
    <>
      <header
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 10,
          paddingBottom: 14,
          borderBottom: `1px solid ${colors.border}`,
        }}
      >
        {/* Matches the Staff header redesign (Founder mockup, 2026-08-24): tenant + location replace the personalized page
            title, and the caller's own identity moves to the account menu on the right. `minWidth: 0` + `overflowWrap:
            anywhere` let a long tenant/location name wrap within this block instead of pushing the account menu down. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: '1 1 auto' }}>
          <BrandBadge label={tenantName} />
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: colors.textPrimary, overflowWrap: 'anywhere' }}>{tenantName}</h1>
            <p style={{ margin: '2px 0 0', fontSize: 13, overflowWrap: 'anywhere', ...mutedText }}>{locationName}</p>
          </div>
        </div>
        <AccountMenu
          displayName={displayName ?? t('pageTitle')}
          positionLabel={positionLabel ?? t('notSetLabel')}
          signOutLabel={t('signOut')}
          tenantOptions={tenantOptions}
          activeTenantId={tenantId}
          locationOptions={locationOptions}
          activeLocationId={locationId}
        />
      </header>

      {ownerChecklist ? (
        <OwnerChecklistCard tenantId={tenantId} state={ownerChecklist} onAction={handleOwnerChecklistAction} onClosed={handleOwnerChecklistClosed} lang={lang} />
      ) : null}

      <EntryPointsCard
        heading={t('entryPointsHeading')}
        subtitle={staff === null ? t('staffUnavailable') : staff.length === 0 ? t('staffEmpty') : staffSummaryLabel[lang](staff.filter((s) => s.isActive).length, staff.length)}
        buttons={orderByModule<EntryPointsCardButton>([
          ...(recipesEnabled
            ? [
                {
                  key: 'recipes',
                  module: 'recipes',
                  label: word('module.recipes'),
                  onClick: () => {
                    markPopupTriggerClick('recipes');
                    setRecipesPopupOpen(true);
                  },
                },
              ]
            : []),
          ...(inventoryEnabled
            ? [
                {
                  key: 'inventory',
                  module: 'inventory',
                  label: word('module.inventory'),
                  onClick: () => {
                    markPopupTriggerClick('inventory');
                    setInventoryPopupInitialFilter('all');
                    setInventoryPopupOpen(true);
                  },
                },
              ]
            : []),
          ...(staff !== null
            ? [
                {
                  key: 'manage-staff',
                  module: 'workforce',
                  label: t('manageStaff'),
                  onClick: () => {
                    markPopupTriggerClick('manage-staff');
                    setStaffPopupOpen(true);
                  },
                },
              ]
            : []),
          ...(purchasesEnabled
            ? [
                {
                  key: 'purchases',
                  module: 'purchases',
                  label: word('module.purchases'),
                  onClick: () => {
                    markPopupTriggerClick('purchases');
                    setPurchasesPopupOpen(true);
                  },
                },
              ]
            : []),
          ...(operationsEnabled
            ? [
                {
                  key: 'operations',
                  module: 'operations',
                  label: word('module.operations'),
                  onClick: () => {
                    markPopupTriggerClick('operations');
                    setOperationsPopupOpen(true);
                  },
                },
              ]
            : []),
          ...(issuesEnabled
            ? [
                {
                  key: 'issues',
                  module: 'issues',
                  label: word('module.issues'),
                  onClick: () => {
                    markPopupTriggerClick('issues');
                    setIssuesPopupOpen(true);
                  },
                  badgeCount: issuesNeedingActionCount,
                  badgeTone: 'critical' as const,
                },
              ]
            : []),
          ...(weeklyReviewEnabled
            ? [
                {
                  key: 'weekly-review',
                  label: t('navWeeklyReview'),
                  onClick: () => {
                    markPopupTriggerClick('weekly-review');
                    setWeeklyReviewPopupOpen(true);
                  },
                  onHover: () => prefetchWeeklyReview(locationId, DEFAULT_WEEK_OFFSET),
                },
              ]
            : []),
        ], moduleOrder)}
      />

      <AttentionPanel
        items={attentionItems}
        queueItems={attentionQueueItems}
        lang={lang}
        timeZone={timeZone}
        staffNameById={staffNameById}
        onOpenCorrections={() => {
          markPopupTriggerClick('correction-requests');
          setCorrectionsPopupOpen(true);
        }}
        onOpenExchanges={() => {
          markPopupTriggerClick('shift-exchange-requests');
          setExchangesPopupOpen(true);
        }}
        onOpenInventory={() => {
          markPopupTriggerClick('inventory');
          setInventoryPopupInitialFilter('shortage');
          setInventoryPopupOpen(true);
        }}
        onOpenIssues={() => {
          markPopupTriggerClick('issues');
          setIssuesPopupOpen(true);
        }}
        onOpenOperations={() => {
          markPopupTriggerClick('operations');
          setOperationsPopupOpen(true);
        }}
        onViewShift={handleViewShift}
        unreadMailCount={unreadMailCount}
        onOpenMail={() => {
          markPopupTriggerClick('staff-messages');
          setStaffMessagesPopupOpen(true);
        }}
      />

      {banner ? (
        <div style={{ ...(banner.tone === 'error' ? alertDanger : alertSuccess), marginTop: 16 }}>
          <div>{banner.message}</div>
        </div>
      ) : null}

      <ManageStaffPopup
        open={staffPopupOpen}
        onClose={() => setStaffPopupOpen(false)}
        locationId={locationId}
        staff={staff}
        isLineLinkedByEmployeeId={isLineLinkedByEmployeeId}
        latestInvitationByEmployeeId={latestInvitationByEmployeeId}
        isPending={isPending}
        pendingAction={pendingAction}
        onSetActive={handleSetActive}
        activeResult={activeResult}
        onChange={() => router.refresh()}
        canAppointManagers={canAppointManagers}
        canAppointAdmins={canAppointAdmins}
        selfStaffId={selfStaffId}
        activeLocationCount={activeLocationCount}
        canManageLocations={canManageLocations}
        stores={allStores}
        lang={lang}
      />

      <ConfirmDialog
        open={confirmDeactivateStaffId !== null}
        title={t('confirmDeactivate')}
        confirmLabel={t('deactivate')}
        cancelLabel={t('cancel')}
        pending={isPending}
        danger
        onCancel={() => setConfirmDeactivateStaffId(null)}
        onConfirm={() => {
          const staffId = confirmDeactivateStaffId;
          setConfirmDeactivateStaffId(null);
          if (staffId) performSetActive(staffId, false);
        }}
      >
        {confirmDeactivateStaffId ? staffById.get(confirmDeactivateStaffId)?.name ?? '' : ''}
      </ConfirmDialog>

      <InventoryPopup
        open={inventoryPopupOpen}
        onClose={() => setInventoryPopupOpen(false)}
        initialStatusFilter={inventoryPopupInitialFilter}
        tenantName={tenantName}
        locationName={locationName}
        locationId={locationId}
        locationTimezone={timeZone}
        items={inventoryItems}
        mediaUrlByItemId={inventoryMediaUrlByItemId}
        staffNameById={staffNameById}
        canManage
        allergensEnabled={allergensEnabled}
        boughtItemIds={inventoryBoughtItemIds}
      />

      <PurchasesPopup
        open={purchasesPopupOpen}
        onClose={() => setPurchasesPopupOpen(false)}
        tenantName={tenantName}
        locationName={locationName}
        locationId={locationId}
        locationTimezone={timeZone}
        items={purchasesItems}
        staffNameById={staffNameById}
        history={purchaseHistory}
        awaiting={purchasesAwaiting}
      />

      <RecipesPopup
        open={recipesPopupOpen}
        onClose={() => setRecipesPopupOpen(false)}
        tenantName={tenantName}
        groups={recipeGroups}
        titleFieldByRecipeId={recipeTitleFieldByRecipeId}
        mediaUrlByRecipeId={recipeMediaUrlByRecipeId}
        canManage={recipeCanManage}
        allergensEnabled={allergensEnabled}
        locationId={locationId}
        onChange={() => router.refresh()}
      />

      <OperationsManagerPopup
        open={operationsPopupOpen}
        onClose={() => setOperationsPopupOpen(false)}
        tenantName={tenantName}
        locationName={locationName}
        locationId={locationId}
        templates={operationsTemplates}
        items={operationsItems}
        itemsError={operationsItemsError}
        schedules={operationsSchedules}
        schedulesError={operationsSchedulesError}
        todayTasks={operationsTodayTasks}
        openExceptions={operationsOpenExceptions}
      />

      <IssuesManagerPopup
        open={issuesPopupOpen}
        onClose={() => setIssuesPopupOpen(false)}
        locationId={locationId}
        issuesOpen={issuesOpen}
        issuesAll={issuesAll}
        onChange={() => router.refresh()}
      />

      <WeeklyReviewManagerPopup
        locationId={locationId}
        open={weeklyReviewPopupOpen}
        onClose={() => setWeeklyReviewPopupOpen(false)}
        onOpenShiftRequests={() => {
          setWeeklyReviewPopupOpen(false);
          setShiftRequestsPopupOpen(true);
        }}
        onOpenShiftExchanges={() => {
          setWeeklyReviewPopupOpen(false);
          setExchangesPopupOpen(true);
        }}
        onOpenOperations={() => {
          setWeeklyReviewPopupOpen(false);
          setOperationsPopupOpen(true);
        }}
        onOpenIssues={() => {
          setWeeklyReviewPopupOpen(false);
          setIssuesPopupOpen(true);
        }}
        onOpenPurchases={() => {
          setWeeklyReviewPopupOpen(false);
          setPurchasesPopupOpen(true);
        }}
        onOpenInventoryShortage={() => {
          setWeeklyReviewPopupOpen(false);
          setInventoryPopupInitialFilter('shortage');
          setInventoryPopupOpen(true);
        }}
      />

      <section id="weekly-schedule" style={primaryCard}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 id="weekly-schedule-heading" tabIndex={-1} style={{ margin: 0, fontSize: 16 }}>{scheduleHeadingValue[lang](activePeriodStart, activePeriodEnd)}</h2>
            <HelpIconButton ariaLabel={t('scheduleHelpAriaLabel')} onClick={() => setScheduleHelpOpen(true)} />
          </div>
          {/* Founder Review Round 2 (2026-08-22), section 21: compact icon
              navigator instead of three full-width text buttons -- the
              visible date range already lives in the heading above
              (`scheduleHeadingValue`), so these only need to convey
              prev/next/today, not repeat it. Real words stay in
              `aria-label`/`title` for screen readers and mouse-hover.
              Round 3 (2026-08-22): plain `<button onClick>` instead of
              `<Link href>` -- these are now a pure client-side week switch
              (`navigateToWeek`), never a real navigation. */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className={hoverStyles.buttonSecondary}
              style={{ ...buttonSecondary, minWidth: 36, padding: '8px 12px', textAlign: 'center' }}
              aria-label={t('prevWeek')}
              title={t('prevWeek')}
              onClick={() => navigateToWeek(activeWeekOffset - 1)}
            >
              ‹
            </button>
            <button
              type="button"
              style={{ ...(activeWeekOffset === 0 ? buttonDisabled : buttonSecondary), padding: '8px 14px' }}
              className={activeWeekOffset === 0 ? undefined : hoverStyles.buttonSecondary}
              aria-disabled={activeWeekOffset === 0}
              disabled={activeWeekOffset === 0}
              onClick={() => navigateToWeek(0)}
            >
              {t('thisWeek')}
            </button>
            <button
              type="button"
              className={hoverStyles.buttonSecondary}
              style={{ ...buttonSecondary, minWidth: 36, padding: '8px 12px', textAlign: 'center' }}
              aria-label={t('nextWeek')}
              title={t('nextWeek')}
              onClick={() => navigateToWeek(activeWeekOffset + 1)}
            >
              ›
            </button>
          </div>
        </div>

        {/* Founder Review Round 2 (2026-08-22): Draft/Published, Run auto-
            create, and Publish schedule are no longer everyday grid-header
            actions -- Manager UX doesn't manage publication state at all
            now (every manual save is visible to staff immediately, see
            `schedule-actions.ts`); the bulk/automatic tooling (Run now,
            Publish, the scheduled-automation preview) moved into the
            Settings section below, alongside its own future "day of the
            month" configuration -- Founder direction, same session. This
            card is click-a-cell-to-edit only now. */}

        {scheduleStaff === null || scheduleStaff.length === 0 ? (
          <p style={{ margin: '12px 0 0', ...mutedText }}>{t('addStaffToSeeSchedule')}</p>
        ) : (
          <>
          {/* Founder direction (2026-08-24): the Weekly Schedule grid stays a
              real table at every viewport, never the shared
              tableView/cardView desktop-table/mobile-card split every other
              wide table in this app uses -- a per-day card here would hide
              the whole week's shape and force much more scrolling than the
              compact, horizontally-scrollable table already gives on a
              narrow screen (fixed `<colgroup>` widths plus this cell text's
              own `overflow: hidden; textOverflow: ellipsis` already shrink
              gracefully -- no separate mobile layout needed). */}
          <div className={dashboardStyles.scheduleTableWrap}>
            <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'separate', borderSpacing: '3px 3px', fontSize: 13 }}>
              <colgroup>
                <col style={{ width: '16%' }} />
                {dates.map((date) => (
                  <col key={date} style={{ width: `${84 / 7}%` }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th style={{ ...scheduleTableHeaderCellStyle, textAlign: 'center', borderTopLeftRadius: 8 }}>{t('colStaff')}</th>
                  {dates.map((date, dateIndex) => {
                    const coverage = staffingCoverageByDate.get(date);
                    const shortageLabel = coverage && coverage.missing > 0 ? dailyStaffingShortageExplanation[lang](coverage.required, coverage.scheduled, coverage.missing) : null;
                    const isToday = date === todayIso;
                    const isLastCol = dateIndex === dates.length - 1;
                    return (
                      <th
                        key={date}
                        style={{
                          ...scheduleTableHeaderCellStyle,
                          textAlign: 'center',
                          ...(isToday ? scheduleTodayTint : {}),
                          ...(isLastCol ? { borderTopRightRadius: 8 } : {}),
                        }}
                      >
                        {/* Round 3 follow-up (2026-08-23): the shortage
                            marker is an absolutely-positioned overlay
                            (top-right of the cell) instead of a flex
                            sibling, so it can no longer push the day/date
                            text sideways in the columns that happen to have
                            one -- every column's text sits at the same
                            position regardless of whether its own marker is
                            present. */}
                        {/* QA3 (2026-10-17): on a 375px phone the overlay covered the
                            weekday glyph (columns are ~36px wide). Every column now
                            reserves the same small slot above the weekday, so the
                            marker never overlaps text and all columns still align. */}
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                          <span style={{ height: 14, display: 'flex', alignItems: 'center' }}>
                            {shortageLabel ? (
                              <span role="img" aria-label={shortageLabel} title={shortageLabel} style={understaffedHeaderMarkerStyle}>
                                !
                              </span>
                            ) : null}
                          </span>
                          <span>
                            {formatWeekday(date, lang)}
                            <br />
                            {date.slice(8)}
                          </span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {scheduleStaff.map((s, staffIndex) => {
                  const isLastRow = staffIndex === scheduleStaff.length - 1;
                  return (
                    <tr key={s.staffId}>
                      <td style={{ ...scheduleTableCellStyle, ...(isLastRow ? { borderBottomLeftRadius: 8 } : {}) }}>
                        <button
                          type="button"
                          className={hoverStyles.staffNameCell}
                          style={{ width: '100%', height: '100%', minHeight: 44, border: 0, cursor: 'pointer', padding: '6px 4px', font: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', borderRadius: 6 }}
                          onClick={() => {
                            setStaffDetailId(s.staffId);
                            setStaffDetailKey(s.staffId);
                          }}
                        >
                          {s.name}
                        </button>
                      </td>
                      {dates.map((date, dateIndex) => {
                        const isToday = date === todayIso;
                        const isLastCol = dateIndex === dates.length - 1;
                        return (
                          <td
                            key={date}
                            style={{
                              ...scheduleTableCellStyle,
                              ...(isToday ? scheduleTodayTint : {}),
                              ...(isLastRow && isLastCol ? { borderBottomRightRadius: 8 } : {}),
                            }}
                          >
                            {renderScheduleCellContent(s, date)}
                            {isToday ? renderPresenceMarker(s.staffId) : null}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {weekLegendTypes.length > 0 || weekCustomTimeRanges.length > 0 ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
              {weekLegendTypes.map((st) => (
                <span key={st.shiftTypeId} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span style={shiftChipStyle(shiftChipColors(st.shiftTypeId, activeShiftTypeIds))}>{shiftTypeDisplayLabel(st)}</span>
                  <span style={{ ...mutedText, fontSize: 12 }}>{st.startsAtLocal}-{st.endsAtLocal}</span>
                </span>
              ))}
              {weekCustomTimeRanges.map((range) => (
                <span key={`custom:${range.startsAtLocal}-${range.endsAtLocal}`} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span style={shiftChipStyle(CUSTOM_CHIP_TONE)}>{t('shiftTypeCustom')}</span>
                  <span style={{ ...mutedText, fontSize: 12 }}>{range.startsAtLocal}-{range.endsAtLocal}</span>
                </span>
              ))}
            </div>
          ) : null}

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, marginTop: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px 12px', borderRadius: 9, background: colors.surfaceElevated }}>
              <span style={{ fontSize: 12.5, ...mutedText }}>{t('estimatedLabourCostLabel')}</span>
              <strong style={{ fontSize: 18 }}>
                {estimatedLabourCost.totalYen === null ? '—' : `¥${estimatedLabourCost.totalYen.toLocaleString('ja-JP')}`}
              </strong>
            </div>
            {estimatedLabourCost.missingRateCount > 0 ? (
              <span style={{ fontSize: 12, textAlign: 'right', ...mutedText }}>{estimatedLabourCostMissingRate[lang](estimatedLabourCost.missingRateCount)}</span>
            ) : null}
          </div>
          </>
        )}
      </section>

      <Modal open={scheduleHelpOpen} onClose={() => setScheduleHelpOpen(false)} title={t('scheduleHelpTitle')} closeLabel={t('cancel')} width="min(480px, 94vw)">
        <div style={{ whiteSpace: 'pre-line' }}>{t('scheduleHelpBody')}</div>
      </Modal>

      <StaffNameDetailPopup
        // Remount per staff member (month selection + on-demand cache reset),
        // keyed on the last OPENED id so closing does not remount: the Modal
        // must see open=false to return focus to the name button (FA-05).
        key={staffDetailKey ?? 'none'}
        open={staffDetailId !== null}
        onClose={() => setStaffDetailId(null)}
        staffEntry={staffDetailId ? (staffById.get(staffDetailId) ?? null) : null}
        attendance={attendance ?? []}
        attendanceRange={attendanceRange}
        currentMonthPrefix={todayIso.slice(0, 7)}
        locationId={locationId}
        lang={lang}
      />

      <ShiftCellEditorModal
        key={editingCell ? cellKey(editingCell.staffId, editingCell.date) : 'none'}
        open={editingCell !== null}
        onClose={() => setEditingCell(null)}
        title={editingCell ? `${staffById.get(editingCell.staffId)?.name ?? ''} - ${editingCell.date}` : ''}
        locationId={locationId}
        workDate={editingCell?.date ?? ''}
        todayIso={todayIso}
        existing={
          editingCell
            ? (() => {
                const entry = assignmentFor(editingCell.staffId, editingCell.date);
                return entry ? { assignment: entry.assignment, startsAtLocal: entry.startsAtLocal, endsAtLocal: entry.endsAtLocal } : undefined;
              })()
            : undefined
        }
        rowStaffId={editingCell?.staffId ?? ''}
        staff={staff ?? []}
        shiftTypes={shiftTypes ?? []}
        problemNotice={
          editingCell
            ? (() => {
                const key = cellKey(editingCell.staffId, editingCell.date);
                // Round 3 (2026-08-22): a pending correction is now handled
                // by the Modal's own dedicated Approve/Reject block (see
                // `correctionRequest` below), not this plain-text notice.
                if (pendingCorrectionCellKeys.has(key)) return undefined;
                if (unavailableConflictCellKeys.has(key)) return t('attentionConflictSummary');
                return undefined;
              })()
            : undefined
        }
        correctionRequest={editingCell ? (pendingCorrectionByCellKey.get(cellKey(editingCell.staffId, editingCell.date)) ?? null) : null}
        onCorrectionDecided={() => router.refresh()}
        onSuccess={(kind) => {
          setEditingCell(null);
          if (kind === 'removed') setBanner({ tone: 'success', message: t('shiftUnassigned') });
          router.refresh();
        }}
      />

      <SettingsSection
        locationId={locationId}
        settings={scheduleSettings}
        shiftTypes={shiftTypes}
        onShiftTypesChanged={() => router.refresh()}
        onRequirementsChanged={() => router.refresh()}
        shiftRequestsSummary={shiftRequestsSummary}
        onOpenShiftRequests={() => setShiftRequestsPopupOpen(true)}
        onAutoCreate={() => setAutoCreateConfirmOpen(true)}
        autoCreatePending={isPending && pendingAction === 'auto-create'}
        autoCreateUnavailable={activePeriodEnd < todayIso}
        lastAutoCreateResult={lastAutoCreateResult}
        unpublishedThisWeekCount={unpublishedThisWeekCount}
        onPublishWeek={() => setPublishWeekConfirmOpen(true)}
        publishWeekPending={isPending && pendingAction === 'publish-week'}
        publishWeekError={publishWeekError}
        autoScheduleRuns={autoScheduleRuns}
        timeZone={timeZone}
        todayIso={todayIso}
        lang={lang}
      />

      {canManageLocations ? (
        <StoresSection
          activeStores={storeGroups.active}
          archivedStores={storeGroups.archived}
          currentLocationId={locationId}
          onChange={() => router.refresh()}
          lang={lang}
        />
      ) : null}

      <ConfirmDialog
        open={publishWeekConfirmOpen}
        title={t('publishWeekConfirmTitle')}
        confirmLabel={t('publishWeekButton')}
        cancelLabel={t('cancel')}
        pending={isPending && pendingAction === 'publish-week'}
        onCancel={() => setPublishWeekConfirmOpen(false)}
        onConfirm={() => {
          setPublishWeekConfirmOpen(false);
          handlePublishWeek();
        }}
      >
        <p style={{ margin: 0 }}>{scheduleHeadingValue[lang](activePeriodStart, activePeriodEnd)}</p>
        <p style={{ margin: '8px 0 0' }}>{publishWeekConfirmBody[lang](unpublishedThisWeekCount)}</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={autoCreateConfirmOpen}
        title={t('autoCreateConfirmTitle')}
        confirmLabel={t('automationManualCreateButton')}
        cancelLabel={t('cancel')}
        pending={isPending && pendingAction === 'auto-create'}
        onCancel={() => setAutoCreateConfirmOpen(false)}
        onConfirm={() => {
          setAutoCreateConfirmOpen(false);
          handleAutoCreate();
        }}
      >
        {/* Past dates are never regenerated -- show the Manager the REAL
            target range this run will actually touch (today, if part of the
            displayed week is already past), not just the displayed week,
            so they never have to work out the server's clamp themselves.
            The server re-clamps authoritatively regardless (schedule-actions.ts). */}
        <p style={{ margin: 0 }}>
          {scheduleHeadingValue[lang](
            activePeriodStart < todayIso ? todayIso : activePeriodStart,
            activePeriodEnd,
          )}
        </p>
        {activePeriodStart < todayIso && activePeriodEnd >= todayIso ? (
          <p style={{ margin: '4px 0 0', fontSize: 13, ...mutedText }}>{t('autoCreatePastDaysExcludedNote')}</p>
        ) : null}
        <p style={{ margin: '8px 0 0' }}>{t('autoCreateConfirmBody')}</p>
      </ConfirmDialog>

      <Modal
        open={autoCreateResult !== null}
        onClose={() => setAutoCreateResult(null)}
        title={t('autoCreateResultTitle')}
        closeLabel={t('cancel')}
        width="min(520px, 94vw)"
      >
        {autoCreateResult ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ margin: 0, ...mutedText, fontSize: 13 }}>
              {scheduleHeadingValue[lang](autoCreateResult.effectivePeriodStart, autoCreateResult.effectivePeriodEnd)}
            </p>
            <p style={{ margin: 0, fontWeight: 600 }}>{autoCreateCreatedMessage[lang](autoCreateResult.draftCount)}</p>

            {autoCreateResult.shortages.length === 0 && autoCreateResult.unplaced.length === 0 ? (
              <p style={{ margin: 0, ...mutedText }}>{t('autoCreateNoIssues')}</p>
            ) : null}

            {autoCreateResult.shortages.length > 0 ? (
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{t('autoCreateShortagesHeading')}</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                  {autoCreateResult.shortages.map((s) => {
                    const shiftType = shiftTypeById.get(s.shiftTypeId);
                    const shiftTypeLabel = shiftType ? shiftTypeDisplayLabel(shiftType) : t('unknownShiftTypeLabel');
                    return (
                      <li key={`${s.workDate}-${s.shiftTypeId}`}>
                        {autoCreateShortageLine[lang](s.workDate, shiftTypeLabel, s.shortage)}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            {autoCreateResult.unplaced.length > 0 ? (
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{t('autoCreateUnplacedHeading')}</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                  {autoCreateResult.unplaced.map((u, i) => (
                    <li key={`${u.employeeId}-${u.workDate}-${i}`}>
                      {autoCreateUnplacedLine[lang](
                        staffById.get(u.employeeId)?.name ?? t('unknownStaffLabel'),
                        u.workDate,
                        unplacedReasonLabel[lang](u.reason),
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {autoCreateResult.nonSubmitters.length > 0 ? (
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{t('autoCreateNonSubmittersHeading')}</div>
                <p style={{ margin: 0, fontSize: 13 }}>
                  {autoCreateResult.nonSubmitters
                    .map((n) => staffById.get(n.employeeId)?.name ?? t('unknownStaffLabel'))
                    .join('、')}
                </p>
              </div>
            ) : null}

            {autoCreateResult.assignedWithoutPreference.length > 0 ? (
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{t('autoCreateAssignedWithoutPreferenceHeading')}</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                  {autoCreateResult.assignedWithoutPreference.map((a, i) => {
                    const shiftType = shiftTypeById.get(a.shiftTypeId);
                    const shiftTypeLabel = shiftType ? shiftTypeDisplayLabel(shiftType) : t('unknownShiftTypeLabel');
                    return (
                      <li key={`${a.employeeId}-${a.workDate}-${i}`}>
                        {autoCreateAssignedWithoutPreferenceLine[lang](
                          staffById.get(a.employeeId)?.name ?? t('unknownStaffLabel'),
                          a.workDate,
                          shiftTypeLabel,
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            <p style={{ margin: 0, fontSize: 13, ...mutedText }}>{autoCreatePreservedNote[lang](autoCreateResult.preservedCount)}</p>

            {unpublishedThisWeekCount > 0 ? (
              <div>
                <p style={{ margin: '0 0 8px', fontSize: 13, fontWeight: 600 }}>{unpublishedShiftsLabel[lang](unpublishedThisWeekCount)}</p>
                <button
                  type="button"
                  className={hoverStyles.buttonPrimary}
                  style={isPending ? buttonDisabled : buttonPrimary}
                  disabled={isPending}
                  onClick={() => setPublishWeekConfirmOpen(true)}
                >
                  {isPending && pendingAction === 'publish-week' ? t('publishingWeek') : t('publishWeekButton')}
                </button>
                {publishWeekError ? (
                  <p role="alert" style={{ ...alertDanger, margin: '8px 0 0' }}>
                    {publishWeekError}
                  </p>
                ) : null}
              </div>
            ) : null}

            {autoCreateResult.createdAssignmentIds.length > 0 ? (
              <button
                type="button"
                className={hoverStyles.buttonSecondary}
                style={autoCreateUndoing ? buttonDisabled : buttonSecondary}
                disabled={autoCreateUndoing}
                onClick={() => handleUndoAutoCreate(autoCreateResult.createdAssignmentIds)}
              >
                {autoCreateUndoing ? t('autoCreateUndoing') : t('autoCreateUndoButton')}
              </button>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <ShiftRequestsReviewPopup
        open={shiftRequestsPopupOpen}
        onClose={() => setShiftRequestsPopupOpen(false)}
        requests={requests}
        staff={staff ?? []}
        shiftTypes={shiftTypes}
        activeShiftTypeIds={activeShiftTypeIds}
        todayIso={todayIso}
        lang={lang}
      />

      <CorrectionRequestsPopup
        open={correctionsPopupOpen}
        onClose={() => setCorrectionsPopupOpen(false)}
        pendingCorrections={pendingCorrections}
        decidedCorrections={decidedCorrections}
        staffById={staffById}
        attendanceById={attendanceById}
        timeZone={timeZone}
        isPending={isPending}
        pendingAction={pendingAction}
        onDecide={handleDecideCorrection}
        lang={lang}
      />

      <StaffMessagesPopup
        open={staffMessagesPopupOpen}
        onClose={() => setStaffMessagesPopupOpen(false)}
        messages={staffMessages}
        staffById={staffById}
        timeZone={timeZone}
        isPending={isPending}
        pendingAction={pendingAction}
        onMarkRead={handleMarkMessageRead}
        onArchive={handleArchiveMessage}
        onSend={handleSendManagerMessage}
        lang={lang}
      />

      <ShiftExchangeRequestsPopup
        open={exchangesPopupOpen}
        onClose={() => setExchangesPopupOpen(false)}
        pendingExchanges={pendingExchanges}
        decidedExchanges={decidedExchanges}
        staffById={staffById}
        staff={staff ?? []}
        exchangeAssignmentById={exchangeAssignmentById}
        // The -8..+8 week window, not just the viewed week: a request's shift is
        // often in another week, and conflicts there must still be flagged
        // (QA3 2026-10-14: every candidate showed 対応可能 for a November shift).
        allAssignments={exchangeAssignments ?? assignments}
        resultBanner={banner}
        preferences={requests}
        shiftTypes={shiftTypes}
        timeZone={timeZone}
        isPending={isPending}
        pendingAction={pendingAction}
        onDecide={handleDecideExchange}
        onAssignReplacement={handleAssignReplacement}
        lang={lang}
      />
    </>
  );
}
