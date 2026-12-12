-- ============================================================================
-- 0158 — Several locations per client, L5 (DEBT-139 o / d / p)
-- ----------------------------------------------------------------------------
-- Design: docs/architecture/multi-location-design-2026-11-02.md; carried items
-- DEBT-139 (d), (n), (o), (p) in docs/operations/deferred-debt-register.md.
--
-- 1. Home-store guard on new per-employee rows (DEBT-139 o, d).
--    Before: the insert policies of workforce.shifts, workforce.attendance,
--    workforce.shift_requests and workforce.staff_messages checked only the
--    row's OWN location_id (manager side: has_permission at that location;
--    Staff side: "it is my employee row"). So
--      * a Staff member could file a request, a clock-in or a message at a
--        store they do not work at (o) — the row then sits in a queue that
--        nobody responsible for that person manages;
--      * a store-scoped Manager of A who knows the id of a store-B employee
--        could create a shift / attendance row / message for that person at
--        store A (d; ids are not visible across stores through RLS, so this
--        needs a leaked id).
--    Now: one RESTRICTIVE "for insert" policy per table. Restrictive policies
--    are AND-ed with the existing permissive ones, so every existing rule still
--    applies and this adds exactly one more condition on INSERT:
--      the employee's home store (workforce.employees.location_id) equals the
--      row's location_id,
--      OR the caller holds the table's manage permission TENANT-WIDE
--      (core.has_permission(..., null): Owner / Admin / all-stores Manager).
--    The tenant-wide branch keeps the door open for "help shifts" (F3, an
--    Owner placing a person at another store) without a new migration; it
--    grants nothing new, since those callers already write every store.
--    The employee lookup is a plain subquery under the CALLER's RLS on
--    workforce.employees (no definer, no oracle): a Staff member sees their
--    own row, a store Manager sees their store's staff (0152), so an
--    invisible employee simply fails the check.
--    Not touched on purpose:
--      * UPDATE / DELETE: a store Manager must still be able to correct the
--        past attendance / shifts of a person who has since moved away (rows
--        stay at the old store, 0151); the row's location already limits
--        who may touch it.
--      * workforce.shift_exchanges: its insert policy already requires the
--        shift to be at the row's location and to belong to the requester.
--      * definer / service-role writers (auto-schedule apply, move) bypass RLS
--        as before; they derive the location from the employee themselves.
--    The web app always writes the home store for Staff self-service
--    (myProfile.locationId) and the active store for Managers (whose roster
--    is that store's staff), so no current flow is refused. Cloud DEV check
--    2026-12-12: no active employee without a home store.
--
-- 2. Monthly auto-schedule ignores cancelled preferences (DEBT-139 p).
--    workforce.auto_schedule_load_inputs (0125) = the 0125 body, plus
--    r.status <> 'cancelled' in the preferences list — the same rule the
--    engine applies when it is given a status (0156 web path). A preference
--    cancelled by a store move no longer competes with the live one of the
--    same day (last-wins) when a person moves away and back within a month.
--    Signature, grants and the api passthrough are unchanged.
-- ============================================================================

-- 1. Home-store guard ---------------------------------------------------------

drop policy if exists wf_shifts_home_store_insert on workforce.shifts;
create policy wf_shifts_home_store_insert on workforce.shifts
  as restrictive
  for insert
  with check (
    core.has_permission(tenant_id, 'workforce.shift.write', null)
    or employee_id is null  -- an open (unassigned) slot belongs to no one's home store
    or exists (
      select 1 from workforce.employees e
       where e.id = shifts.employee_id
         and e.tenant_id = shifts.tenant_id
         and e.location_id = shifts.location_id
    )
  );

drop policy if exists wf_attendance_home_store_insert on workforce.attendance;
create policy wf_attendance_home_store_insert on workforce.attendance
  as restrictive
  for insert
  with check (
    core.has_permission(tenant_id, 'workforce.attendance.manage', null)
    or exists (
      select 1 from workforce.employees e
       where e.id = attendance.employee_id
         and e.tenant_id = attendance.tenant_id
         and e.location_id = attendance.location_id
    )
  );

drop policy if exists wf_shift_requests_home_store_insert on workforce.shift_requests;
create policy wf_shift_requests_home_store_insert on workforce.shift_requests
  as restrictive
  for insert
  with check (
    core.has_permission(tenant_id, 'workforce.request.manage', null)
    or exists (
      select 1 from workforce.employees e
       where e.id = shift_requests.employee_id
         and e.tenant_id = shift_requests.tenant_id
         and e.location_id = shift_requests.location_id
    )
  );

drop policy if exists wf_staff_messages_home_store_insert on workforce.staff_messages;
create policy wf_staff_messages_home_store_insert on workforce.staff_messages
  as restrictive
  for insert
  with check (
    core.has_permission(tenant_id, 'workforce.attendance.manage', null)
    or exists (
      select 1 from workforce.employees e
       where e.id = staff_messages.employee_id
         and e.tenant_id = staff_messages.tenant_id
         and e.location_id = staff_messages.location_id
    )
  );

comment on policy wf_shifts_home_store_insert on workforce.shifts is
  '0158 (DEBT-139 d): a new assigned shift is at the employee''s home store unless the caller writes shifts tenant-wide (open slots unaffected).';
comment on policy wf_attendance_home_store_insert on workforce.attendance is
  '0158 (DEBT-139 o/d): a new attendance row is at the employee''s home store unless the caller manages attendance tenant-wide.';
comment on policy wf_shift_requests_home_store_insert on workforce.shift_requests is
  '0158 (DEBT-139 o): a new request is at the employee''s home store unless the caller manages requests tenant-wide.';
comment on policy wf_staff_messages_home_store_insert on workforce.staff_messages is
  '0158 (DEBT-139 o/d): a new staff message is at the employee''s home store unless the caller manages attendance tenant-wide.';

-- 2. auto_schedule_load_inputs skips cancelled preferences --------------------

create or replace function workforce.auto_schedule_load_inputs(
  p_tenant_id uuid,
  p_location_id uuid,
  p_period_start date,
  p_period_end date,
  p_from timestamptz,
  p_to timestamptz
)
returns jsonb
language sql
stable
security definer
set search_path = workforce, core, public
as $$
  select jsonb_build_object(
    'employees', coalesce((
      select jsonb_agg(jsonb_build_object('employee_id', e.id, 'is_active', e.is_active) order by e.id)
      from workforce.employees e
      where e.tenant_id = p_tenant_id
        and e.location_id = p_location_id
    ), '[]'::jsonb),
    'shift_types', coalesce((
      select jsonb_agg(jsonb_build_object(
        'shift_type_id', t.id,
        'code', t.code,
        'starts_at_local', left(t.starts_at_local::text, 5),
        'ends_at_local', left(t.ends_at_local::text, 5),
        'break_minutes', t.break_minutes,
        'sort_order', t.sort_order,
        'is_active', t.is_active
      ) order by t.sort_order, t.id)
      from workforce.shift_types t
      where t.tenant_id = p_tenant_id
        and t.location_id = p_location_id
    ), '[]'::jsonb),
    'preferences', coalesce((
      select jsonb_agg(jsonb_build_object(
        'employee_id', r.employee_id,
        'work_date', r.work_date,
        'shift_type_id', r.shift_type_id,
        'is_unavailable', r.is_unavailable
      ) order by r.work_date, r.employee_id, r.id)
      from workforce.shift_requests r
      where r.tenant_id = p_tenant_id
        and r.location_id = p_location_id
        and r.kind = 'preference'
        and r.status <> 'cancelled'
        and r.work_date >= p_period_start
        and r.work_date <= p_period_end
    ), '[]'::jsonb),
    'existing_assignments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'employee_id', s.employee_id,
        'shift_type_id', s.shift_type_id,
        'starts_at', s.starts_at,
        'ends_at', s.ends_at,
        'break_minutes', s.break_minutes,
        'published', s.published,
        'location_id', s.location_id
      ) order by s.starts_at, s.id)
      from workforce.shifts s
      where s.tenant_id = p_tenant_id
        and s.location_id = p_location_id
        and s.starts_at >= p_from
        and s.starts_at < p_to
    ), '[]'::jsonb)
  );
$$;

comment on function workforce.auto_schedule_load_inputs(uuid, uuid, date, date, timestamptz, timestamptz) is
  'Service-role-only (0125; 0158 skips cancelled preferences): engine input snapshot for one tenant+location+month. Every query is scoped by BOTH tenant_id and location_id. Returns ids/flags/times only -- no names or other PII.';
