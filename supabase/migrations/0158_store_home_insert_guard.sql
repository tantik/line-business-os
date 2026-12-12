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
--    Known, accepted refusals (strict on purpose):
--      * an employee WITHOUT a home store (employees.location_id NULL) gets no
--        new self-service rows and no shifts from a store Manager (NULL never
--        equals a store); Cloud DEV has none, the web already needs a home
--        store for clock-in, and a tenant-wide caller still can;
--      * a store-B Manager approving a "from scratch" attendance correction
--        for a person who has since moved to A is refused (the request goes
--        back to pending, shift-requests.ts applyApprovedCorrection); an
--        Owner / tenant-wide Manager can do it.
--
-- 1b. The same rule on UPDATE of the key columns (0158 DB review P2).
--    Without it the insert guard is bypassed in two steps: a store-A Manager
--    inserts a row for a store-A person (or an open slot), then UPDATEs
--    employee_id to a store-B employee; a Staff member UPDATEs their own
--    attendance location_id to another store (wf_attendance_self_update
--    checks only "my row"). Trigger workforce.guard_employee_home_store,
--    BEFORE UPDATE on workforce.shifts / attendance / shift_requests:
--      * no-op unless employee_id, location_id or tenant_id changes, so time /
--        status edits of past rows at the old store stay possible;
--      * no-op without an end-user identity (service role / jobs);
--      * tenant_id never changes (42501);
--      * else the 1. rule: open slot (employee_id NULL), or tenant-wide
--        permission (TG_ARGV[0]), or the employee's home store = new
--        location_id (else 42501 employee_not_at_location).
--    SECURITY INVOKER: the employee lookup runs under the caller's RLS,
--    exactly like the policies (inside a definer RPC it runs as the owner and
--    still applies the rule). submitWorkReport rewrites location_id to the
--    home store on every save -- allowed. workforce.staff_messages already
--    has guard_staff_message_update (key columns immutable).
--
-- 1c. Composite foreign keys (tenant_id, location_id) -> core.locations
--    (tenant_id, id) on shifts / attendance / shift_requests (ADR 0002; 0009
--    only had location_id -> locations(id), so a row could point at another
--    client's store). staff_messages already has one. NO ACTION: the
--    existing single-column keys keep their ON DELETE behaviour (a NULL
--    location_id satisfies the composite key, MATCH SIMPLE).
--
-- 2. Monthly auto-schedule ignores cancelled preferences (DEBT-139 p).
--    workforce.auto_schedule_load_inputs (0125) = the 0125 body, plus
--    r.status <> 'cancelled' in the preferences list — the same rule the
--    engine applies when it is given a status (0156 web path). A preference
--    cancelled by a store move no longer competes with the live one of the
--    same day (last-wins) when a person moves away and back within a month.
--    Signature, grants and the api passthrough are unchanged.
--
-- Rollback (manual, forward-only project):
--   drop policy wf_shifts_home_store_insert on workforce.shifts;
--   drop policy wf_attendance_home_store_insert on workforce.attendance;
--   drop policy wf_shift_requests_home_store_insert on workforce.shift_requests;
--   drop policy wf_staff_messages_home_store_insert on workforce.staff_messages;
--   drop trigger guard_employee_home_store on workforce.shifts / attendance / shift_requests;
--   drop function workforce.guard_employee_home_store();
--   alter table workforce.shifts drop constraint shifts_tenant_location_fkey;
--   alter table workforce.attendance drop constraint attendance_tenant_location_fkey;
--   alter table workforce.shift_requests drop constraint shift_requests_tenant_location_fkey;
--   re-run the 0125 body of workforce.auto_schedule_load_inputs.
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

-- 1b. Same rule on UPDATE of the key columns ---------------------------------

create or replace function workforce.guard_employee_home_store()
returns trigger
language plpgsql
set search_path = workforce, core, public
as $$
begin
  if new.employee_id is not distinct from old.employee_id
     and new.location_id is not distinct from old.location_id
     and new.tenant_id is not distinct from old.tenant_id then
    return new;
  end if;
  if core.current_user_id() is null then
    return new;  -- service role / scheduled jobs: no end-user boundary to apply
  end if;
  if new.location_id is null
     and new.employee_id is not distinct from old.employee_id
     and new.tenant_id is not distinct from old.tenant_id then
    return new;  -- ON DELETE SET NULL of a deleted store (shift_requests): detaching moves the row nowhere
  end if;
  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'tenant_change_not_allowed' using errcode = '42501';
  end if;
  if new.employee_id is null
     or core.has_permission(new.tenant_id, tg_argv[0], null)
     or exists (
       select 1 from workforce.employees e
        where e.id = new.employee_id
          and e.tenant_id = new.tenant_id
          and e.location_id = new.location_id
     ) then
    return new;
  end if;
  raise exception 'employee_not_at_location' using errcode = '42501';
end $$;

comment on function workforce.guard_employee_home_store() is
  '0158 (DEBT-139 d/o): BEFORE UPDATE guard -- a changed employee_id / location_id must keep the row at the employee''s home store unless the caller holds TG_ARGV[0] tenant-wide; tenant_id never changes. No-op for time / status edits and without an end-user identity. SECURITY INVOKER (caller RLS on employees).';

revoke all on function workforce.guard_employee_home_store() from public;

drop trigger if exists guard_employee_home_store on workforce.shifts;
create trigger guard_employee_home_store
  before update on workforce.shifts
  for each row execute function workforce.guard_employee_home_store('workforce.shift.write');

drop trigger if exists guard_employee_home_store on workforce.attendance;
create trigger guard_employee_home_store
  before update on workforce.attendance
  for each row execute function workforce.guard_employee_home_store('workforce.attendance.manage');

drop trigger if exists guard_employee_home_store on workforce.shift_requests;
create trigger guard_employee_home_store
  before update on workforce.shift_requests
  for each row execute function workforce.guard_employee_home_store('workforce.request.manage');

-- 1c. Composite (tenant_id, location_id) foreign keys -------------------------

alter table workforce.shifts
  add constraint shifts_tenant_location_fkey
  foreign key (tenant_id, location_id) references core.locations (tenant_id, id);
alter table workforce.attendance
  add constraint attendance_tenant_location_fkey
  foreign key (tenant_id, location_id) references core.locations (tenant_id, id);
alter table workforce.shift_requests
  add constraint shift_requests_tenant_location_fkey
  foreign key (tenant_id, location_id) references core.locations (tenant_id, id);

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
