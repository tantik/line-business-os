'use server';

import { requireTenantContext } from '@/lib/tenant/context';
import { createClient } from '@/lib/supabase/server';
import { requireActiveLocation, requireLocationChoice } from '@/lib/tenant/active-location.server';
import { totalStoreChoices, type MyLocation } from '@/lib/tenant/active-location';
import { getWeekPeriod } from '@/lib/workforce/period';
import { addIsoDays, localDateTimeToUtcIso } from '@/lib/workforce/timezone';
import type { TenantAccessResult } from '@/lib/tenant/types';
import { WEEKLY_REVIEW_PERMISSION, hasWeeklyReviewAccess } from './access';
import { getWeeklyReviewSummary, sumWeeklyReviewSummaries, type WeeklyReviewSummary } from './weekly-review';

/**
 * Owner Weekly Review server action (Cafe v2.2 WP3). Deliberately a
 * `'use server'` action rather than server-fetched page props (the pattern
 * every other dashboard popup uses): Prev/Next week navigation needs a fresh
 * read per week WITHOUT a full-page `router.refresh()`/reload, and this
 * codebase already has an established precedent for a read-only `'use
 * server'` action resolving its own tenant/location context
 * (`previewGetManagerTodaySignals`) rather than threading a page-level
 * `searchParams` week offset through the whole ~16-item Manager page data
 * batch the way `/manager?weekOffset=` does for the Schedule grid (that
 * pattern reruns the ENTIRE page's data batch per click -- see
 * `manager-dashboard-client.tsx`'s own Round 3 perf note -- overkill for a
 * popup that only needs its own five-domain summary).
 *
 * The store comes from the PAGE (`locationId`, DEBT-139 g): accepted only
 * when it is one of this request's active-store choices
 * (`requireLocationChoice`), so a second tab switched to another store can
 * never make this tab show that store under its own header.
 */

/** Sanity cap, not a business rule -- a Manager can look back at most one year. */
const MIN_WEEK_OFFSET = -52;
/** "forward up to and including the currently-in-progress week" (mission contract) -- never a future, not-yet-started week. */
const MAX_WEEK_OFFSET = 0;

export interface WeeklyReviewWeek {
  periodStart: string;
  periodEnd: string;
  weekOffset: number;
  /** True when this is the current, still-running business week -- the caller must present it as "in progress, not yet complete," never as a closed review. */
  isInProgress: boolean;
  summary: WeeklyReviewSummary;
  /** DEBT-139 L4: the caller manages two or more open stores -- the popup offers 「全店舗」. A UI hint only; the all-stores action re-checks every store. */
  allStoresAvailable: boolean;
}

export interface WeeklyReviewStoreTotal {
  locationId: string;
  locationName: string;
  /** Active staff (employee rows) at the store now; `null` when the count could not be read. */
  staffCount: number | null;
  summary: WeeklyReviewSummary;
}

export interface WeeklyReviewAllStoresWeek {
  periodStart: string;
  periodEnd: string;
  weekOffset: number;
  isInProgress: boolean;
  /** Sum over `stores`. */
  total: WeeklyReviewSummary;
  /** Every store included, main store first. */
  stores: WeeklyReviewStoreTotal[];
}

function clampWeekOffset(raw: number): number {
  return Math.max(MIN_WEEK_OFFSET, Math.min(MAX_WEEK_OFFSET, Math.trunc(raw) || 0));
}

function weekFor(location: Pick<MyLocation, 'timezone'>, weekOffset: number, nowIso: string) {
  const { periodStart, periodEnd } = getWeekPeriod(nowIso, location.timezone, weekOffset);
  const currentWeek = getWeekPeriod(nowIso, location.timezone, 0);
  return {
    periodStart,
    periodEnd,
    isInProgress: periodStart === currentWeek.periodStart,
    weekStartsAt: localDateTimeToUtcIso(periodStart, '00:00', location.timezone),
    weekEndsAtExclusive: localDateTimeToUtcIso(addIsoDays(periodEnd, 1), '00:00', location.timezone),
  };
}

async function readStoreWeek(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  location: MyLocation,
  weekOffset: number,
  nowIso: string,
) {
  const week = weekFor(location, weekOffset, nowIso);
  const summary = await getWeeklyReviewSummary(
    supabase,
    tenantId,
    location.locationId,
    week.periodStart,
    week.periodEnd,
    week.weekStartsAt,
    week.weekEndsAtExclusive,
  );
  return { week, summary };
}

export async function getWeeklyReviewAction(
  locationIdRaw: string,
  weekOffsetRaw: number,
): Promise<TenantAccessResult<WeeklyReviewWeek>> {
  if (typeof locationIdRaw !== 'string' || locationIdRaw.length === 0) {
    return { status: 'unexpected_error', message: 'Invalid input.' };
  }
  const contextResult = await requireTenantContext();
  if (contextResult.status !== 'success') return contextResult;
  const { activeTenant } = contextResult.data;
  const supabase = await createClient();

  const choice = await requireLocationChoice(activeTenant.tenantId, activeTenant.locationId, locationIdRaw);
  if (choice.status !== 'success') return choice;
  const location = choice.data;

  const hasAccess = await hasWeeklyReviewAccess(supabase, activeTenant.tenantId, location.locationId);
  if (!hasAccess) return { status: 'unauthorized', message: 'Not permitted to view the Weekly Review.' };

  // same request-scoped (cached) answer requireLocationChoice used -- no extra round trip
  const active = await requireActiveLocation(activeTenant.tenantId, activeTenant.locationId);
  const allStoresAvailable = active.status === 'success' && totalStoreChoices(active.data.choices).length >= 2;

  const weekOffset = clampWeekOffset(weekOffsetRaw);
  const { week, summary } = await readStoreWeek(supabase, activeTenant.tenantId, location, weekOffset, new Date().toISOString());
  if (summary.status !== 'success') return summary;

  return {
    status: 'success',
    data: {
      periodStart: week.periodStart,
      periodEnd: week.periodEnd,
      weekOffset,
      isInProgress: week.isInProgress,
      summary: summary.data,
      allStoresAvailable,
    },
  };
}

/** `core.weekly_review.view` at one store: `true` / `false`, or `null` when the check itself failed. */
async function checkWeeklyReviewPermission(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  locationId: string,
): Promise<boolean | null> {
  try {
    const { data, error } = await supabase
      .schema('api')
      .rpc('has_permission', { p_tenant_id: tenantId, p_permission: WEEKLY_REVIEW_PERMISSION, p_location_id: locationId });
    if (error || typeof data !== 'boolean') return null;
    return data;
  } catch {
    return null;
  }
}

/** Active staff per store in ONE directory read (no PII; RLS decides which rows the caller sees). */
async function countActiveStaffByStore(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  locationIds: string[],
): Promise<Map<string, number> | null> {
  try {
    const { data, error } = await supabase
      .schema('api')
      .from('workforce_staff_directory')
      .select('location_id')
      .eq('tenant_id', tenantId)
      .eq('is_active', true)
      .in('location_id', locationIds)
      .limit(5000);
    if (error) return null;
    const counts = new Map<string, number>(locationIds.map((id) => [id, 0]));
    for (const row of (data ?? []) as Array<{ location_id: string | null }>) {
      if (row.location_id && counts.has(row.location_id)) counts.set(row.location_id, (counts.get(row.location_id) ?? 0) + 1);
    }
    return counts;
  } catch {
    return null;
  }
}

/**
 * DEBT-139 L4 「全店舗」: the same week for every open store the caller
 * manages (`totalStoreChoices`), each read through the per-store RPC (which
 * re-checks `core.weekly_review.view` at that store; RLS is the boundary),
 * then added up. A store without the permission is left out, never guessed;
 * any read failure fails the whole total (no silently partial sum).
 */
export async function getWeeklyReviewAllStoresAction(
  weekOffsetRaw: number,
): Promise<TenantAccessResult<WeeklyReviewAllStoresWeek>> {
  const contextResult = await requireTenantContext();
  if (contextResult.status !== 'success') return contextResult;
  const { activeTenant } = contextResult.data;
  const tenantId = activeTenant.tenantId;
  const supabase = await createClient();

  const active = await requireActiveLocation(tenantId, activeTenant.locationId);
  if (active.status !== 'success') return active;
  const candidates = totalStoreChoices(active.data.choices);

  // three-way: a failed check fails the total (never a silently smaller sum); only a real "no" leaves a store out
  const allowed = await Promise.all(candidates.map((l) => checkWeeklyReviewPermission(supabase, tenantId, l.locationId)));
  if (allowed.some((a) => a === null)) return { status: 'unexpected_error', message: 'Unable to check access right now.' };
  const stores = candidates.filter((_, i) => allowed[i] === true);
  if (stores.length === 0) return { status: 'unauthorized', message: 'Not permitted to view the Weekly Review.' };

  const weekOffset = clampWeekOffset(weekOffsetRaw);
  const nowIso = new Date().toISOString();
  const [reads, staffCounts] = await Promise.all([
    Promise.all(stores.map((l) => readStoreWeek(supabase, tenantId, l, weekOffset, nowIso))),
    countActiveStaffByStore(
      supabase,
      tenantId,
      stores.map((l) => l.locationId),
    ),
  ]);

  const perStore: WeeklyReviewStoreTotal[] = [];
  for (const [i, store] of stores.entries()) {
    const read = reads[i];
    if (!read) return { status: 'unexpected_error', message: 'Missing store read.' };
    if (read.summary.status !== 'success') return read.summary;
    perStore.push({
      locationId: store.locationId,
      locationName: store.locationName,
      // workforce module off -> the directory is empty by design, so "unknown", never a false 0
      staffCount: staffCounts && read.summary.data.workforce !== null ? (staffCounts.get(store.locationId) ?? 0) : null,
      summary: read.summary.data,
    });
  }
  const total = sumWeeklyReviewSummaries(perStore.map((s) => s.summary));
  // the label is the main store's week (stores of one client share a timezone in practice)
  const mainWeek = reads[0]?.week;
  if (!total || !mainWeek) return { status: 'unexpected_error', message: 'No stores to total.' };
  return {
    status: 'success',
    data: {
      periodStart: mainWeek.periodStart,
      periodEnd: mainWeek.periodEnd,
      weekOffset,
      isInProgress: mainWeek.isInProgress,
      total,
      stores: perStore,
    },
  };
}
