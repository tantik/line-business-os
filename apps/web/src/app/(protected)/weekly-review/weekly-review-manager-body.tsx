'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import type { ReactNode } from 'react';
import type { Lang } from '@/lib/demo/cafe/i18n';
import { getWeeklyReviewAction, getWeeklyReviewAllStoresAction } from '@/lib/weekly-review/weekly-review-actions';
import { consumeWeeklyReviewPrefetch } from '@/lib/weekly-review/prefetch-cache';
import type { WeeklyReviewAllStoresWeek, WeeklyReviewStoreTotal, WeeklyReviewWeek } from '@/lib/weekly-review/weekly-review-actions';
import type { WeeklyReviewRecurringCategory, WeeklyReviewSummary } from '@/lib/weekly-review/weekly-review';
import { formatWeekRangeLabel } from '@/lib/weekly-review/week-label';
import { Button, EmptyState, InlineAlert, ListRow, MetadataText, SegmentedControl, SkeletonLines, StatusBadge } from '@line-os/ui';
import type { tWeeklyReview } from './weekly-review-i18n';

type TFn = (key: Parameters<typeof tWeeklyReview>[1]) => string;

const CATEGORY_LABEL_KEY: Record<string, Parameters<typeof tWeeklyReview>[1]> = {
  equipment: 'categoryEquipment',
  inventory: 'categoryInventory',
  cleaning: 'categoryCleaning',
  facility: 'categoryFacility',
  customer: 'categoryCustomer',
  operations: 'categoryOperations',
  other: 'categoryOther',
};

export interface WeeklyReviewDrillDownHandlers {
  onOpenShiftRequests: () => void;
  onOpenShiftExchanges: () => void;
  onOpenOperations: () => void;
  onOpenIssues: () => void;
  onOpenPurchases: () => void;
  onOpenInventoryShortage: () => void;
}

export interface WeeklyReviewManagerBodyProps extends WeeklyReviewDrillDownHandlers {
  t: TFn;
  lang: Lang;
  /** Re-fetch trigger -- bumping this (e.g. when the popup is (re)opened) forces a fresh read of the current week offset. */
  open: boolean;
  /** The store the page shows (DEBT-139 g) -- sent to the action, never taken from the cookie. */
  locationId: string;
}

/** Also used by the entry button's hover-prefetch (`prefetchWeeklyReview`) so it warms the exact week offset this popup opens to. */
export const DEFAULT_WEEK_OFFSET = -1;

type Scope = 'store' | 'all';

/** True when nothing in the week needs attention (QA4 F3: late / no-show / unscheduled are not quiet). */
function isQuiet(summary: WeeklyReviewSummary): boolean {
  return (
    (summary.operations === null ||
      (summary.operations.criticalMissedCount === 0 &&
        summary.operations.openExceptionsCount === 0 &&
        summary.operations.thresholdOutOfRangeCount === 0)) &&
    (summary.issues === null || (summary.issues.unresolvedIssuesCount === 0 && summary.issues.newIssuesCount === 0 && summary.issues.newHandoversCount === 0)) &&
    (summary.purchasing === null || (summary.purchasing.pendingPurchasesCount === 0 && summary.purchasing.shortageItemsCount === 0)) &&
    // QA4 F3: a week with late arrivals, possible no-shows or clock-ins without
    // a shift is not "quiet" -- it must show the Team numbers, not the empty state.
    (summary.workforce === null ||
      (summary.workforce.unresolvedShiftRequestsCount === 0 &&
        summary.workforce.lateCount === 0 &&
        summary.workforce.noShowCount === 0 &&
        summary.workforce.unscheduledClockInsCount === 0))
  );
}

/**
 * Owner Weekly Review Manager body (Cafe v2.2 WP3). Fetches its own data via
 * a `'use server'` action (`getWeeklyReviewAction`) rather than server page
 * props -- see that action's doc comment for why. Renders four read-only
 * sections (Team/Operations/Issues/Purchasing) plus a compact "Still open"
 * rollup, a dedicated quiet-week empty state, and Prev/Next week navigation
 * (no date picker, per the mission contract).
 *
 * DEBT-139 L4: a caller who manages two or more open stores also gets
 * 「この店舗 / 全店舗」. 「全店舗」 shows the same sections as totals (rows do
 * not open a module -- those popups are per store) plus a 「店舗別」 card.
 * Each result is kept with the key it was read for (store, week), so a
 * switch shows loading, never the previous store's or week's numbers.
 */
export function WeeklyReviewManagerBody({
  t,
  lang,
  open,
  locationId,
  onOpenShiftRequests,
  onOpenShiftExchanges,
  onOpenOperations,
  onOpenIssues,
  onOpenPurchases,
  onOpenInventoryShortage,
}: WeeklyReviewManagerBodyProps) {
  const [weekOffset, setWeekOffset] = useState(DEFAULT_WEEK_OFFSET);
  const [scope, setScope] = useState<Scope>('store');
  const [storeWeek, setStoreWeek] = useState<{ key: string; data: WeeklyReviewWeek } | null>(null);
  const [allWeek, setAllWeek] = useState<{ key: string; data: WeeklyReviewAllStoresWeek } | null>(null);
  const [allStoresAvailable, setAllStoresAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [isPending, startTransition] = useTransition();
  // only the latest request may write state: a slow answer of a previous scope / week is dropped
  const requestRef = useRef(0);

  const storeKey = `${locationId}|${weekOffset}`;
  const allKey = `all|${weekOffset}`;

  useEffect(() => {
    if (!open) return;
    const requestId = ++requestRef.current;
    setError(null);
    startTransition(async () => {
      if (scope === 'all') {
        const result = await getWeeklyReviewAllStoresAction(weekOffset);
        if (requestId !== requestRef.current) return;
        if (result.status === 'success') setAllWeek({ key: allKey, data: result.data });
        else setError(t('unavailable'));
        return;
      }
      // Reuses a hover-started request from the entry button (see
      // `prefetchWeeklyReview`) when one is still in flight; otherwise a
      // plain fresh fetch, same as before.
      const result = await (consumeWeeklyReviewPrefetch(locationId, weekOffset) ?? getWeeklyReviewAction(locationId, weekOffset));
      if (requestId !== requestRef.current) return;
      if (result.status === 'success') {
        setStoreWeek({ key: storeKey, data: result.data });
        setAllStoresAvailable(result.data.allStoresAvailable);
      } else {
        setError(t('unavailable'));
      }
    });
  }, [open, weekOffset, scope, locationId, retryKey]);

  if (!open) return null;

  const storeData = storeWeek?.key === storeKey ? storeWeek.data : null;
  const allData = allWeek?.key === allKey ? allWeek.data : null;
  const week = scope === 'all' ? allData : storeData;
  const summary = scope === 'all' ? (allData?.total ?? null) : (storeData?.summary ?? null);
  // all-stores rows are totals: they do not open a (per-store) module popup
  const drill: Partial<WeeklyReviewDrillDownHandlers> =
    scope === 'all'
      ? {}
      : { onOpenShiftRequests, onOpenShiftExchanges, onOpenOperations, onOpenIssues, onOpenPurchases, onOpenInventoryShortage };

  return (
    <div className="flex flex-col gap-4">
      {allStoresAvailable || scope === 'all' ? (
        <SegmentedControl
          value={scope}
          onValueChange={(value) => setScope(value === 'all' ? 'all' : 'store')}
          aria-label={t('scopeLabel')}
          options={[
            { value: 'store', label: t('scopeThisStore') },
            { value: 'all', label: t('scopeAllStores') },
          ]}
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setWeekOffset((o) => o - 1)} disabled={isPending}>
            {'‹'} {t('prevWeek')}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setWeekOffset((o) => Math.min(0, o + 1))} disabled={isPending || weekOffset >= 0}>
            {t('nextWeek')} {'›'}
          </Button>
        </div>
        {week ? (
          <div className="flex items-center gap-2">
            <strong className="text-base font-medium text-text-primary">{formatWeekRangeLabel(lang, week.periodStart, week.periodEnd)}</strong>
            {week.isInProgress ? <StatusBadge tone="neutral" showIcon={false}>{t('inProgressBadge')}</StatusBadge> : null}
          </div>
        ) : null}
      </div>

      {scope === 'all' && allData ? (
        <MetadataText>
          {t(allData.stores.length === 1 ? 'allStoresNoteOne' : 'allStoresNote').replace('{count}', String(allData.stores.length))}
        </MetadataText>
      ) : null}

      {error ? (
        <InlineAlert
          tone="critical"
          action={
            <Button variant="secondary" size="sm" onClick={() => setRetryKey((k) => k + 1)}>
              {t('retry')}
            </Button>
          }
        >
          {error}
        </InlineAlert>
      ) : !summary ? (
        <SkeletonLines lines={4} label={t('popupTitle')} />
      ) : (
        <div className="flex flex-col gap-4">
          {isQuiet(summary) ? (
            <EmptyState title={t('quietWeekTitle')} description={t('quietWeekDescription')} />
          ) : (
            <>
              <TeamSection t={t} summary={summary} onOpenShiftRequests={drill.onOpenShiftRequests} onOpenShiftExchanges={drill.onOpenShiftExchanges} />
              <OperationsSection t={t} summary={summary} onOpenOperations={drill.onOpenOperations} />
              <IssuesSection t={t} summary={summary} onOpenIssues={drill.onOpenIssues} />
              <PurchasingSection
                t={t}
                summary={summary}
                onOpenPurchases={drill.onOpenPurchases}
                onOpenInventoryShortage={drill.onOpenInventoryShortage}
              />
              <StillOpenSection
                t={t}
                summary={summary}
                onOpenOperations={drill.onOpenOperations}
                onOpenIssues={drill.onOpenIssues}
                onOpenPurchases={drill.onOpenPurchases}
              />
            </>
          )}
          {scope === 'all' && allData ? <ByStoreSection t={t} stores={allData.stores} /> : null}
        </div>
      )}
    </div>
  );
}

/** DEBT-139 L4: one compact block per store -- people now, and the week's key numbers. */
function ByStoreSection({ t, stores }: { t: TFn; stores: WeeklyReviewStoreTotal[] }) {
  return (
    <SectionCard title={t('sectionByStore')} notAvailable={false} notAvailableLabel="">
      <div className="flex flex-col gap-3">
        {stores.map((store) => {
          const wf = store.summary.workforce;
          const issues = store.summary.issues;
          const purchasing = store.summary.purchasing;
          return (
            <div key={store.locationId} className="flex min-w-0 flex-col gap-1.5">
              <h4 className="m-0 truncate text-sm font-semibold text-text-primary" title={store.locationName}>
                {store.locationName}
              </h4>
              <MetricRow
                label={t('byStoreStaff')}
                count={store.staffCount ?? 0}
                value={store.staffCount === null ? t('byStoreUnknown') : t('byStoreStaffValue').replace('{count}', String(store.staffCount))}
              />
              {wf ? (
                <>
                  <MetricRow label={t('labelAttendance')} count={wf.attendanceCount} value={t('valueTimes').replace('{count}', String(wf.attendanceCount))} />
                  <MetricRow
                    label={t('labelLateArrivals')}
                    count={wf.lateCount}
                    value={t('valueLate').replace('{count}', String(wf.lateCount)).replace('{minutes}', String(wf.lateMinutesTotal))}
                  />
                </>
              ) : null}
              {issues ? <MetricRow label={t('labelUnresolvedIssues')} count={issues.unresolvedIssuesCount} /> : null}
              {purchasing ? <MetricRow label={t('labelPendingPurchases')} count={purchasing.pendingPurchasesCount} /> : null}
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}

interface SectionProps {
  t: TFn;
  summary: WeeklyReviewSummary;
}

function SectionCard({
  title,
  children,
  notAvailable,
  notAvailableLabel,
}: {
  title: string;
  children: ReactNode;
  notAvailable: boolean;
  notAvailableLabel: string;
}) {
  return (
    <div className="rounded-md border border-border bg-surface p-3 shadow-card">
      <h3 className="m-0 mb-2 text-sm font-semibold text-text-primary">{title}</h3>
      {notAvailable ? <MetadataText>{notAvailableLabel}</MetadataText> : children}
    </div>
  );
}

/**
 * One label+count row, optionally clickable through to the owning module's
 * real popup (drill-down). Built on `ListRow`'s real `title`/`status`/
 * `onOpen` contract -- not a generic children container.
 *
 * `title` is passed as a plain string, NOT wrapped in `MetadataText`:
 * `ListRow` renders `title` inside a `<p className="truncate">`, but
 * `MetadataText` is an `inline-flex` span -- `text-overflow: ellipsis` does
 * not apply through an `inline-flex` child, so a long label silently hard-cut
 * with no "…" at narrow (375px) width instead of truncating cleanly. Plain
 * text lets the ancestor's `truncate` work as designed.
 */
function MetricRow({ label, count, value, onOpen }: { label: string; count: number; value?: string; onOpen?: () => void }) {
  // `value` (optional) is a pre-formatted display string such as 「2回（計 16分）」;
  // without it the bare count is shown, as before. Zero is always shown, never hidden.
  return <ListRow title={label} status={<strong className="text-base font-medium text-text-primary">{value ?? count}</strong>} onOpen={onOpen} />;
}

function TeamSection({
  t,
  summary,
  onOpenShiftRequests,
  onOpenShiftExchanges,
}: SectionProps & Partial<Pick<WeeklyReviewDrillDownHandlers, 'onOpenShiftRequests' | 'onOpenShiftExchanges'>>) {
  const wf = summary.workforce;
  return (
    <SectionCard title={t('sectionTeam')} notAvailable={wf === null} notAvailableLabel={t('notAvailableModuleOff')}>
      {wf ? (
        <div className="flex flex-col gap-1.5">
          <MetricRow label={t('labelShiftAssignments')} count={wf.shiftAssignmentsCount} />
          <MetricRow label={t('labelShiftExchanges')} count={wf.shiftExchangesCount} onOpen={onOpenShiftExchanges} />
          <MetricRow label={t('labelUnresolvedShiftRequests')} count={wf.unresolvedShiftRequestsCount} onOpen={onOpenShiftRequests} />
          <MetricRow
            label={t('labelAttendance')}
            count={wf.attendanceCount}
            value={t('valueTimes').replace('{count}', String(wf.attendanceCount))}
          />
          <MetricRow
            label={t('labelLateArrivals')}
            count={wf.lateCount}
            value={t('valueLate').replace('{count}', String(wf.lateCount)).replace('{minutes}', String(wf.lateMinutesTotal))}
          />
          <MetricRow label={t('labelNoShows')} count={wf.noShowCount} value={t('valueItems').replace('{count}', String(wf.noShowCount))} />
          <MetricRow
            label={t('labelUnscheduledClockIns')}
            count={wf.unscheduledClockInsCount}
            value={t('valueTimes').replace('{count}', String(wf.unscheduledClockInsCount))}
          />
        </div>
      ) : null}
    </SectionCard>
  );
}

function OperationsSection({ t, summary, onOpenOperations }: SectionProps & Partial<Pick<WeeklyReviewDrillDownHandlers, 'onOpenOperations'>>) {
  const ops = summary.operations;
  return (
    <SectionCard title={t('sectionOperations')} notAvailable={ops === null} notAvailableLabel={t('notAvailableModuleOff')}>
      {ops ? (
        <div className="flex flex-col gap-1.5">
          <MetricRow label={t('labelCompletedChecks')} count={ops.completedCount} />
          <MetricRow label={t('labelCriticalMissed')} count={ops.criticalMissedCount} onOpen={onOpenOperations} />
          <MetricRow label={t('labelOpenExceptions')} count={ops.openExceptionsCount} onOpen={onOpenOperations} />
          <MetricRow
            label={t('labelThresholdOutOfRange')}
            count={ops.thresholdOutOfRangeCount}
            value={t('valueThreshold')
              .replace('{count}', String(ops.thresholdOutOfRangeCount))
              .replace('{open}', String(ops.thresholdOutOfRangeOpenCount))}
            onOpen={onOpenOperations}
          />
        </div>
      ) : null}
    </SectionCard>
  );
}

function IssuesSection({ t, summary, onOpenIssues }: SectionProps & Partial<Pick<WeeklyReviewDrillDownHandlers, 'onOpenIssues'>>) {
  const issues = summary.issues;
  return (
    <SectionCard title={t('sectionIssues')} notAvailable={issues === null} notAvailableLabel={t('notAvailableModuleOff')}>
      {issues ? (
        <div className="flex flex-col gap-1.5">
          <MetricRow label={t('labelNewIssues')} count={issues.newIssuesCount} onOpen={onOpenIssues} />
          <MetricRow label={t('labelNewHandovers')} count={issues.newHandoversCount} onOpen={onOpenIssues} />
          <MetricRow label={t('labelUnresolvedIssues')} count={issues.unresolvedIssuesCount} onOpen={onOpenIssues} />
          <MetricRow label={t('labelUnresolvedImportantIssues')} count={issues.unresolvedImportantIssuesCount} onOpen={onOpenIssues} />
          {issues.recurringCategories.map((entry: WeeklyReviewRecurringCategory) => (
            <p key={entry.category} className="m-0 text-sm text-text-muted">
              {t('recurringCategoryLine')
                .replace('{count}', String(entry.count))
                .replace('{category}', t(CATEGORY_LABEL_KEY[entry.category] ?? 'categoryOther'))}
            </p>
          ))}
        </div>
      ) : null}
    </SectionCard>
  );
}

function PurchasingSection({
  t,
  summary,
  onOpenPurchases,
  onOpenInventoryShortage,
}: SectionProps & Partial<Pick<WeeklyReviewDrillDownHandlers, 'onOpenPurchases' | 'onOpenInventoryShortage'>>) {
  const purchasing = summary.purchasing;
  return (
    <SectionCard title={t('sectionPurchasing')} notAvailable={purchasing === null} notAvailableLabel={t('notAvailableModuleOff')}>
      {purchasing ? (
        <div className="flex flex-col gap-1.5">
          <MetricRow label={t('labelShortageItems')} count={purchasing.shortageItemsCount} onOpen={onOpenInventoryShortage} />
          <MetricRow label={t('labelPendingPurchases')} count={purchasing.pendingPurchasesCount} onOpen={onOpenPurchases} />
        </div>
      ) : null}
    </SectionCard>
  );
}

/**
 * Compact rollup of currently-unresolved items across Operations exceptions
 * + unresolved Issues + pending purchases -- deliberately NOT reading from
 * `AttentionPanel` or duplicating its component/counts (mission contract);
 * this reuses the SAME already-fetched `summary` counts computed above, just
 * presented together.
 */
function StillOpenSection({
  t,
  summary,
  onOpenOperations,
  onOpenIssues,
  onOpenPurchases,
}: SectionProps & Partial<Pick<WeeklyReviewDrillDownHandlers, 'onOpenOperations' | 'onOpenIssues' | 'onOpenPurchases'>>) {
  const rows: { key: string; label: string; count: number; onOpen?: () => void }[] = [];
  if (summary.operations && summary.operations.openExceptionsCount > 0) {
    rows.push({ key: 'ops', label: t('labelOpenExceptions'), count: summary.operations.openExceptionsCount, onOpen: onOpenOperations });
  }
  if (summary.issues && summary.issues.unresolvedIssuesCount > 0) {
    rows.push({ key: 'issues', label: t('labelUnresolvedIssues'), count: summary.issues.unresolvedIssuesCount, onOpen: onOpenIssues });
  }
  if (summary.purchasing && summary.purchasing.pendingPurchasesCount > 0) {
    rows.push({ key: 'purchases', label: t('labelPendingPurchases'), count: summary.purchasing.pendingPurchasesCount, onOpen: onOpenPurchases });
  }

  return (
    <SectionCard title={t('sectionStillOpen')} notAvailable={false} notAvailableLabel="">
      {rows.length === 0 ? (
        <MetadataText>{t('stillOpenNone')}</MetadataText>
      ) : (
        <div className="flex flex-col gap-1.5">
          {rows.map((row) => (
            <MetricRow key={row.key} label={row.label} count={row.count} onOpen={row.onOpen} />
          ))}
        </div>
      )}
    </SectionCard>
  );
}
