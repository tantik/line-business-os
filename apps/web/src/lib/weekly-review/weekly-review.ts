import type { SupabaseClient } from '@supabase/supabase-js';
import type { TenantAccessResult } from '@/lib/tenant/types';
import { mapWeeklyReviewReadError } from './pg-error';

/**
 * Owner Weekly Review read-model client (Cafe v2.2 WP3). Calls
 * `api.weekly_review_summary` (0119, `SECURITY INVOKER`) -- a single JSON
 * aggregation RPC, not a table read, so there is no `api.from(...)` call
 * here, only `api.rpc(...)`. Mirrors `@/lib/issues/issues.ts`'s exact
 * shape/conventions (typed row mapping, a dedicated `pg-error.ts`).
 *
 * Every domain section is `null` (not a zero-filled object) when that
 * domain's module is OFF for the tenant -- see the migration's own
 * "missing != 0" note. Callers must render that distinctly from a real
 * all-zero section (a genuinely quiet week).
 */

export interface WeeklyReviewWorkforceSection {
  shiftAssignmentsCount: number;
  shiftExchangesCount: number;
  /** Still-pending shift requests as of now -- NOT scoped to this week (may predate it). */
  unresolvedShiftRequestsCount: number;
  /** Worked days in the week: distinct (employee, work_date) attendance rows with a clock-in (0136). */
  attendanceCount: number;
  /** Worked days whose earliest clock-in is >= 1 minute after that day's first published shift start. */
  lateCount: number;
  /** Sum of floor((clock-in - shift start) / 1 min) over the late days. */
  lateMinutesTotal: number;
  /** Published shifts already ended (as of now) with no clock-in that employee/day -- a POSSIBLE no-show (approved leave not subtracted). */
  noShowCount: number;
  /** Worked days with no published shift for that employee that day. */
  unscheduledClockInsCount: number;
}

export interface WeeklyReviewOperationsSection {
  completedCount: number;
  criticalMissedCount: number;
  /** Still-open exceptions as of now -- NOT scoped to this week (may predate it). */
  openExceptionsCount: number;
  /** Out-of-range numeric answers (temperature etc., source = 'threshold') created in the week (0136). */
  thresholdOutOfRangeCount: number;
  /** The subset of `thresholdOutOfRangeCount` still open now. */
  thresholdOutOfRangeOpenCount: number;
}

export interface WeeklyReviewRecurringCategory {
  category: string;
  count: number;
}

export interface WeeklyReviewIssuesSection {
  newIssuesCount: number;
  newHandoversCount: number;
  /** Still-unresolved (open/acknowledged) issues as of now -- NOT scoped to this week. */
  unresolvedIssuesCount: number;
  /** Still-unresolved AND severity=important issues as of now. */
  unresolvedImportantIssuesCount: number;
  /** Categories appearing 2+ times among this week's new issues -- a plain factual count, no causality language. */
  recurringCategories: WeeklyReviewRecurringCategory[];
}

export interface WeeklyReviewPurchasingSection {
  /** Live state, not week-scoped -- inventory has no history. */
  shortageItemsCount: number;
  pendingPurchasesCount: number;
}

export interface WeeklyReviewSummary {
  weekStart: string;
  weekEnd: string;
  workforce: WeeklyReviewWorkforceSection | null;
  operations: WeeklyReviewOperationsSection | null;
  issues: WeeklyReviewIssuesSection | null;
  purchasing: WeeklyReviewPurchasingSection | null;
}

/** Raw JSON shape returned by `api.weekly_review_summary` -- same field names as the TS interfaces above (the RPC already returns camelCase keys), but the 0136 keys may be absent if the app is deployed before the migration is applied. */
type ApiWeeklyReviewSummary = {
  weekStart: string;
  weekEnd: string;
  workforce: Partial<WeeklyReviewWorkforceSection> | null;
  operations: Partial<WeeklyReviewOperationsSection> | null;
  issues: WeeklyReviewIssuesSection | null;
  purchasing: WeeklyReviewPurchasingSection | null;
};

const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

/**
 * Normalises the RPC payload: module-off sections stay `null`; numeric
 * counts missing from an older DB function (pre-0136) read as 0 rather than
 * `undefined`, so the UI never renders "undefined".
 */
export function mapWeeklyReviewSummary(raw: ApiWeeklyReviewSummary): WeeklyReviewSummary {
  const wf = raw.workforce;
  const ops = raw.operations;
  return {
    weekStart: raw.weekStart,
    weekEnd: raw.weekEnd,
    workforce: wf
      ? {
          shiftAssignmentsCount: count(wf.shiftAssignmentsCount),
          shiftExchangesCount: count(wf.shiftExchangesCount),
          unresolvedShiftRequestsCount: count(wf.unresolvedShiftRequestsCount),
          attendanceCount: count(wf.attendanceCount),
          lateCount: count(wf.lateCount),
          lateMinutesTotal: count(wf.lateMinutesTotal),
          noShowCount: count(wf.noShowCount),
          unscheduledClockInsCount: count(wf.unscheduledClockInsCount),
        }
      : null,
    operations: ops
      ? {
          completedCount: count(ops.completedCount),
          criticalMissedCount: count(ops.criticalMissedCount),
          openExceptionsCount: count(ops.openExceptionsCount),
          thresholdOutOfRangeCount: count(ops.thresholdOutOfRangeCount),
          thresholdOutOfRangeOpenCount: count(ops.thresholdOutOfRangeOpenCount),
        }
      : null,
    issues: raw.issues,
    purchasing: raw.purchasing,
  };
}

function sumSections<S extends object>(sections: Array<S | null>, keys: Array<keyof S>): S | null {
  const present = sections.filter((s): s is S => s !== null);
  if (present.length === 0) return null;
  const out: Record<string, number> = {};
  for (const key of keys) {
    let total = 0;
    for (const section of present) total += count(section[key]);
    out[key as string] = total;
  }
  return out as unknown as S;
}

/**
 * DEBT-139 L4 「全店舗」: the per-store summaries of ONE week added up. A
 * section is `null` only when it is `null` in every store (modules are
 * tenant-level, so in practice all or none). Recurring categories: the
 * per-store lists (each already "2+ in that store") merged by category,
 * counts added, largest first -- "recurring in a store", never a cross-store
 * 1 + 1. `weekStart` / `weekEnd` are the first summary's (the main store).
 */
export function sumWeeklyReviewSummaries(summaries: WeeklyReviewSummary[]): WeeklyReviewSummary | null {
  const first = summaries[0];
  if (!first) return null;
  const issuesSections = summaries.map((s) => s.issues);
  const issuesTotal = sumSections(issuesSections, [
    'newIssuesCount',
    'newHandoversCount',
    'unresolvedIssuesCount',
    'unresolvedImportantIssuesCount',
  ] as Array<keyof WeeklyReviewIssuesSection>);
  let issues: WeeklyReviewIssuesSection | null = null;
  if (issuesTotal) {
    const byCategory = new Map<string, number>();
    for (const section of issuesSections) {
      for (const entry of section?.recurringCategories ?? []) {
        byCategory.set(entry.category, (byCategory.get(entry.category) ?? 0) + count(entry.count));
      }
    }
    issues = {
      ...issuesTotal,
      recurringCategories: [...byCategory.entries()]
        .map(([category, n]) => ({ category, count: n }))
        .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category)),
    };
  }
  return {
    weekStart: first.weekStart,
    weekEnd: first.weekEnd,
    workforce: sumSections(
      summaries.map((s) => s.workforce),
      [
        'shiftAssignmentsCount',
        'shiftExchangesCount',
        'unresolvedShiftRequestsCount',
        'attendanceCount',
        'lateCount',
        'lateMinutesTotal',
        'noShowCount',
        'unscheduledClockInsCount',
      ],
    ),
    operations: sumSections(
      summaries.map((s) => s.operations),
      ['completedCount', 'criticalMissedCount', 'openExceptionsCount', 'thresholdOutOfRangeCount', 'thresholdOutOfRangeOpenCount'],
    ),
    issues,
    purchasing: sumSections(
      summaries.map((s) => s.purchasing),
      ['shortageItemsCount', 'pendingPurchasesCount'],
    ),
  };
}

/**
 * Read the Weekly Review summary for one tenant+location+week. The caller
 * (a `'use server'` action, see `weekly-review-actions.ts`) is responsible
 * for resolving the location and its UTC week-boundary instants -- this
 * function only calls the RPC and maps its result/errors.
 */
export async function getWeeklyReviewSummary(
  supabase: SupabaseClient,
  tenantId: string,
  locationId: string,
  weekStart: string,
  weekEnd: string,
  weekStartsAt: string,
  weekEndsAtExclusive: string,
): Promise<TenantAccessResult<WeeklyReviewSummary>> {
  try {
    const { data, error } = await supabase.schema('api').rpc('weekly_review_summary', {
      p_tenant_id: tenantId,
      p_location_id: locationId,
      p_week_start: weekStart,
      p_week_end: weekEnd,
      p_week_starts_at: weekStartsAt,
      p_week_ends_at_exclusive: weekEndsAtExclusive,
    });
    if (error) return mapWeeklyReviewReadError(error, 'read the Weekly Review');
    return { status: 'success', data: mapWeeklyReviewSummary(data as ApiWeeklyReviewSummary) };
  } catch (err) {
    return {
      status: 'unexpected_error',
      message: err instanceof Error ? err.message : 'Unexpected error reading the Weekly Review.',
    };
  }
}
