-- ============================================================================
-- DB test: DEBT-139 L5 — store isolation probes + migration 0158.
-- Run with:  supabase db reset && supabase test db
--   A  0158 shape: four restrictive insert policies; auto-schedule passthrough grants unchanged
--   R  reads: a store Manager of A and a Staff member of A get nothing of store B through
--      every api.* view that carries location_id, nor through the dashboard / review RPCs
--   W  writes: the store Manager of A cannot write store B through the api.* RPCs
--   H  0158 home-store guard: Staff self-service and store Managers write only at the
--      employee's home store; tenant-wide callers (help shifts later) and open slots still can
--   P  0158 auto_schedule_load_inputs skips cancelled preferences
-- ============================================================================
begin;

create extension if not exists pgtap with schema extensions;
set local search_path to extensions, public, core, audit;

select no_plan();

create function pg_temp.as_user(p_uid text, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_uid, true);
  set local role authenticated;
  execute p_sql into v;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  return v;
exception when others then
  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  return 'ERR ' || sqlstate || ' ' || sqlerrm;
end $$;

-- fixtures ------------------------------------------------------------------------------------
-- T = tenant; LA = store A, LB = store B
-- users: 01 O owner, 03 MW all-stores Manager, 04 MA Manager of LA only, 05 SA staff LA, 06 SB staff LB
insert into core.tenants (id, slug, name, status) values
  ('a9300000-0000-0000-0000-0000000000a1', 'pgtap-l5-t', 'pgTAP L5', 'active');
insert into core.tenant_modules (tenant_id, module, is_enabled)
select 'a9300000-0000-0000-0000-0000000000a1', m::core.module_code, true
  from unnest(array['workforce', 'inventory', 'purchases', 'operations', 'issues', 'recipes']) m;
insert into core.locations (id, tenant_id, name, timezone, is_active, created_at) values
  ('a9310000-0000-0000-0000-000000000001', 'a9300000-0000-0000-0000-0000000000a1', 'Store A', 'Asia/Tokyo', true, '2026-01-01 00:00+00'),
  ('a9310000-0000-0000-0000-000000000002', 'a9300000-0000-0000-0000-0000000000a1', 'Store B', 'Asia/Tokyo', true, '2026-01-02 00:00+00');
insert into core.users (id, display_name) values
  ('a9390000-0000-0000-0000-000000000001', 'O'),
  ('a9390000-0000-0000-0000-000000000003', 'MW'),
  ('a9390000-0000-0000-0000-000000000004', 'MA'),
  ('a9390000-0000-0000-0000-000000000005', 'SA'),
  ('a9390000-0000-0000-0000-000000000006', 'SB');
insert into core.tenant_memberships (tenant_id, user_id, status, location_id) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9390000-0000-0000-0000-000000000001', 'active', null),
  ('a9300000-0000-0000-0000-0000000000a1', 'a9390000-0000-0000-0000-000000000003', 'active', null),
  ('a9300000-0000-0000-0000-0000000000a1', 'a9390000-0000-0000-0000-000000000004', 'active', 'a9310000-0000-0000-0000-000000000001'),
  ('a9300000-0000-0000-0000-0000000000a1', 'a9390000-0000-0000-0000-000000000005', 'active', 'a9310000-0000-0000-0000-000000000001'),
  ('a9300000-0000-0000-0000-0000000000a1', 'a9390000-0000-0000-0000-000000000006', 'active', 'a9310000-0000-0000-0000-000000000002');
-- roles: tenant_owner ...003, manager ...005, employee ...006
insert into core.role_assignments (tenant_id, user_id, role_id, location_id) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9390000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', null),
  ('a9300000-0000-0000-0000-0000000000a1', 'a9390000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000005', null),
  ('a9300000-0000-0000-0000-0000000000a1', 'a9390000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000005', 'a9310000-0000-0000-0000-000000000001'),
  ('a9300000-0000-0000-0000-0000000000a1', 'a9390000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000006', 'a9310000-0000-0000-0000-000000000001'),
  ('a9300000-0000-0000-0000-0000000000a1', 'a9390000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000006', 'a9310000-0000-0000-0000-000000000001'),
  ('a9300000-0000-0000-0000-0000000000a1', 'a9390000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000006', 'a9310000-0000-0000-0000-000000000002');
insert into workforce.employees (id, tenant_id, location_id, name_encrypted, user_id, is_active) values
  ('a9320000-0000-0000-0000-000000000001', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', convert_to('O', 'UTF8'),  'a9390000-0000-0000-0000-000000000001', true),
  ('a9320000-0000-0000-0000-000000000004', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', convert_to('MA', 'UTF8'), 'a9390000-0000-0000-0000-000000000004', true),
  ('a9320000-0000-0000-0000-000000000005', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', convert_to('SA', 'UTF8'), 'a9390000-0000-0000-0000-000000000005', true),
  ('a9320000-0000-0000-0000-000000000006', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', convert_to('SB', 'UTF8'), 'a9390000-0000-0000-0000-000000000006', true);

-- store-B data in every per-store module (store A gets a mirror where the probes need it)
insert into workforce.schedule_settings (tenant_id, location_id) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001'),
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002');
insert into workforce.shift_types (id, tenant_id, location_id, code, label_ja, starts_at_local, ends_at_local, break_minutes, is_custom, sort_order, is_active) values
  ('a9330000-0000-0000-0000-000000000001', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a-day', 'A', '09:00', '17:00', 0, false, 1, true),
  ('a9330000-0000-0000-0000-000000000002', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'b-day', 'B', '09:00', '17:00', 0, false, 1, true);
insert into workforce.shifts (id, tenant_id, location_id, employee_id, starts_at, ends_at, published) values
  ('a9340000-0000-0000-0000-000000000002', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9320000-0000-0000-0000-000000000006', now() - interval '2 days', now() - interval '2 days' + interval '6 hours', true),
  ('a9340000-0000-0000-0000-000000000003', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9320000-0000-0000-0000-000000000006', now() + interval '3 days', now() + interval '3 days' + interval '6 hours', true);
insert into workforce.attendance (tenant_id, location_id, employee_id, work_date, clock_in) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9320000-0000-0000-0000-000000000006', current_date - 2, now() - interval '2 days');
insert into workforce.shift_requests (tenant_id, location_id, employee_id, kind, work_date, status) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9320000-0000-0000-0000-000000000006', 'preference', current_date + 10, 'pending');
insert into workforce.staff_messages (tenant_id, location_id, employee_id, sender_role, sender_user_id, body) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9320000-0000-0000-0000-000000000006', 'staff', 'a9390000-0000-0000-0000-000000000006', 'B msg');
insert into workforce.shift_exchanges (tenant_id, location_id, shift_id, requester_employee_id, reason, status) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9340000-0000-0000-0000-000000000003', 'a9320000-0000-0000-0000-000000000006', 'r', 'open');
insert into workforce.recipes (tenant_id, location_id, title_ja, status) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'B recipe', 'published');
insert into inventory.items (id, tenant_id, location_id, name, unit) values
  ('a9360000-0000-0000-0000-000000000001', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'Milk A', 'L'),
  ('a9360000-0000-0000-0000-000000000002', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'Milk B', 'L');
insert into issues.issues (tenant_id, location_id, kind, note, reported_by, reported_by_role) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'handover', 'B note', 'a9390000-0000-0000-0000-000000000006', 'staff');
insert into purchases.receipt_settings (tenant_id, location_id, receipts_enabled, photo_mode) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', true, 'optional');
insert into purchases.spend_receipts (tenant_id, location_id, purchased_on, amount_jpy, created_by, created_on, client_request_id) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', current_date, 2000, 'a9390000-0000-0000-0000-000000000006', current_date, gen_random_uuid());
insert into operations.checklist_templates (id, tenant_id, location_id, name, is_active) values
  ('a9370000-0000-0000-0000-000000000002', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'B only', true);
insert into operations.checklist_items (tenant_id, template_id, label, response_type, is_critical, is_required, is_active, sort_order) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9370000-0000-0000-0000-000000000002', 'B check', 'boolean', false, true, true, 0);
insert into operations.task_schedules (id, tenant_id, location_id, template_id, recurrence_kind, due_time, effective_from, is_active) values
  ('a9380000-0000-0000-0000-000000000002', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9370000-0000-0000-0000-000000000002', 'daily', '09:00', '2026-01-01', true);
insert into operations.task_instances (tenant_id, location_id, schedule_id, template_id, business_date, started_by) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9380000-0000-0000-0000-000000000002', 'a9370000-0000-0000-0000-000000000002', current_date - 1, 'a9390000-0000-0000-0000-000000000006');

-- every api view that carries location_id, except the caller-scoped location lists (my_*)
create temp table probe_views as
select c.relname::text as v
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  join pg_attribute a on a.attrelid = c.oid and a.attname = 'location_id' and not a.attisdropped
 where n.nspname = 'api' and c.relkind = 'v' and c.relname not like 'my\_%';
grant select on probe_views to authenticated;

-- "view=count" for every view with rows at p_loc, seen as p_user
create function pg_temp.view_hits(p_user text, p_loc text) returns text language plpgsql as $$
declare v_sql text;
begin
  select 'select coalesce(string_agg(x, '','' order by x), '''') from (' ||
         string_agg(format('select %L || ''='' || count(*) as x, count(*) as n from api.%I where location_id = %L', v, v, p_loc), ' union all ') ||
         ') q where n > 0'
    into v_sql from probe_views;
  return pg_temp.as_user(p_user, v_sql);
end $$;

-- A: shape ---------------------------------------------------------------------------------------
select is((select count(*)::int from pg_policies
            where policyname in ('wf_shifts_home_store_insert', 'wf_attendance_home_store_insert',
                                 'wf_shift_requests_home_store_insert', 'wf_staff_messages_home_store_insert')
              and permissive = 'RESTRICTIVE' and cmd = 'INSERT' and schemaname = 'workforce'), 4,
  'A: four restrictive INSERT policies (0158)');
select is(has_function_privilege('authenticated', 'workforce.auto_schedule_load_inputs(uuid, uuid, date, date, timestamptz, timestamptz)', 'execute'),
  false, 'A: auto_schedule_load_inputs still not callable by authenticated');
select is(has_function_privilege('service_role', 'api.auto_schedule_load_inputs(uuid, uuid, date, date, timestamptz, timestamptz)', 'execute'),
  true, 'A: the service-role passthrough is kept');
select cmp_ok((select count(*)::int from probe_views), '>=', 25, 'A: the probe covers every location-carrying api view (25+)');

-- R: reads ---------------------------------------------------------------------------------------
select doesnt_match(pg_temp.view_hits('a9390000-0000-0000-0000-000000000001', 'a9310000-0000-0000-0000-000000000002'), '^(ERR|$)',
  'R: the Owner sees store-B rows through the api views (fixtures are live)');
select is(pg_temp.view_hits('a9390000-0000-0000-0000-000000000004', 'a9310000-0000-0000-0000-000000000002'), '',
  'R: the store-A Manager sees NO store-B row through any api view');
select is(pg_temp.view_hits('a9390000-0000-0000-0000-000000000005', 'a9310000-0000-0000-0000-000000000002'), '',
  'R: a store-A Staff member sees NO store-B row through any api view');
select is(pg_temp.view_hits('a9390000-0000-0000-0000-000000000003', 'a9310000-0000-0000-0000-000000000002'),
  pg_temp.view_hits('a9390000-0000-0000-0000-000000000001', 'a9310000-0000-0000-0000-000000000002'),
  'R: the all-stores Manager sees what the Owner sees at store B');

select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  select api.weekly_review_summary('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002',
    current_date - 6, current_date, now() - interval '7 days', now())::text $q$),
  '^ERR P0001 weekly_review_permission_denied', 'R: store-A Manager: weekly review of store B refused');
select doesnt_match(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  select api.weekly_review_summary('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001',
    current_date - 6, current_date, now() - interval '7 days', now())::text $q$),
  '^ERR', 'R: ... while store A works');
-- the dashboard RPCs are SECURITY INVOKER bundles of the same views: rows per part, summed
create function pg_temp.dash_rows(p_user text, p_fn text, p_loc text) returns text language plpgsql as $$
begin
  return pg_temp.as_user(p_user, format($q$
    select coalesce(sum(jsonb_array_length(v -> 'rows')), 0)::text
      from jsonb_each(api.%I('a9300000-0000-0000-0000-0000000000a1', %L,
             '{"parts": ["issuesOpen", "shiftTypes", "purchasesNeeded", "recipes"]}'::jsonb)) as p(k, v) $q$, p_fn, p_loc));
end $$;
select is(pg_temp.dash_rows('a9390000-0000-0000-0000-000000000001', 'manager_dashboard', 'a9310000-0000-0000-0000-000000000002'),
  '3', 'R: the Owner gets store-B rows from api.manager_dashboard (issue, shift type, recipe)');
select is(pg_temp.dash_rows('a9390000-0000-0000-0000-000000000004', 'manager_dashboard', 'a9310000-0000-0000-0000-000000000002'),
  '0', 'R: the store-A Manager gets NO store-B row from api.manager_dashboard');
select is(pg_temp.dash_rows('a9390000-0000-0000-0000-000000000006', 'staff_dashboard', 'a9310000-0000-0000-0000-000000000002'),
  '3', 'R: store-B Staff get their store''s rows from api.staff_dashboard');
select is(pg_temp.dash_rows('a9390000-0000-0000-0000-000000000005', 'staff_dashboard', 'a9310000-0000-0000-0000-000000000002'),
  '0', 'R: store-A Staff get NO store-B row from api.staff_dashboard');

-- W: writes into store B by the store-A Manager --------------------------------------------------
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  select api.issues_create('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'handover', 'x', null, null)::text $q$),
  '^ERR P0001 issues_permission_denied', 'W: issue at store B refused');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  select api.create_spend_receipt('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', current_date, 100,
    null, null, null, null, gen_random_uuid())::text $q$),
  '^ERR 42501 permission_denied', 'W: receipt at store B refused');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  select api.set_spend_receipt_settings('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', false, 'off')::text $q$),
  '^ERR 42501 permission_denied', 'W: receipt settings of store B refused');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  select api.record_inventory_stock_count('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002',
    'a9360000-0000-0000-0000-000000000002', 1)::text $q$),
  '^ERR 42501 new row violates row-level security policy for table "stock_counts"', 'W: stock count at store B refused (RLS)');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  select api.record_purchase_action('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002',
    'a9360000-0000-0000-0000-000000000002')::text $q$),
  '^ERR P0002 purchases_item_not_found', 'W: purchase at store B refused (the store-B item is invisible)');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  select api.operations_create_template('a9300000-0000-0000-0000-0000000000a1', 'x', 'a9310000-0000-0000-0000-000000000002', null, null)::text $q$),
  '^ERR P0001 operations_permission_denied', 'W: Operations template at store B refused');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  select api.operations_create_schedule('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002',
    'a9370000-0000-0000-0000-000000000002', 'daily', '10:00', null, null, current_date)::text $q$),
  '^ERR P0001 operations_permission_denied', 'W: Operations schedule at store B refused');
select is((select count(*)::int from issues.issues where tenant_id = 'a9300000-0000-0000-0000-0000000000a1')
        + (select count(*)::int from purchases.spend_receipts where tenant_id = 'a9300000-0000-0000-0000-0000000000a1')
        + (select count(*)::int from operations.checklist_templates where tenant_id = 'a9300000-0000-0000-0000-0000000000a1'),
  3, 'W: no store-B row was written');

-- H: 0158 home-store guard ----------------------------------------------------------------------
-- Staff self-service (SA, home = A)
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000005', $q$
  insert into workforce.shift_requests (tenant_id, location_id, employee_id, kind, work_date, status)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9320000-0000-0000-0000-000000000005',
          'preference', current_date + 12, 'pending') returning 'ok' $q$),
  '^ERR 42501 .*wf_shift_requests_home_store_insert', 'H: Staff cannot file a request at another store (o)');
select is(pg_temp.as_user('a9390000-0000-0000-0000-000000000005', $q$
  insert into workforce.shift_requests (tenant_id, location_id, employee_id, kind, work_date, status)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000005',
          'preference', current_date + 12, 'pending') returning 'ok' $q$),
  'ok', 'H: ... and still files one at the home store');
select is(pg_temp.as_user('a9390000-0000-0000-0000-000000000005', $q$
  insert into api.workforce_shift_requests (tenant_id, location_id, employee_id, kind, work_date, status)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000005',
          'preference', current_date + 13, 'pending') returning 'ok' $q$),
  'ok', 'H: ... also through the api view the app uses');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000005', $q$
  insert into api.workforce_shift_requests (tenant_id, location_id, employee_id, kind, work_date, status)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9320000-0000-0000-0000-000000000005',
          'preference', current_date + 14, 'pending') returning 'ok' $q$),
  '^ERR 42501 .*wf_shift_requests_home_store_insert', 'H: ... and the api view refuses another store too');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000005', $q$
  insert into workforce.attendance (tenant_id, location_id, employee_id, work_date, clock_in)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9320000-0000-0000-0000-000000000005',
          current_date, now()) returning 'ok' $q$),
  '^ERR 42501 .*wf_attendance_home_store_insert', 'H: Staff cannot clock in at another store');
select is(pg_temp.as_user('a9390000-0000-0000-0000-000000000005', $q$
  insert into workforce.attendance (tenant_id, location_id, employee_id, work_date, clock_in)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000005',
          current_date, now()) returning 'ok' $q$),
  'ok', 'H: ... and still clocks in at the home store');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000005', $q$
  insert into workforce.staff_messages (tenant_id, location_id, employee_id, sender_role, sender_user_id, body)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9320000-0000-0000-0000-000000000005',
          'staff', 'a9390000-0000-0000-0000-000000000005', 'hi') returning 'ok' $q$),
  '^ERR 42501 .*wf_staff_messages_home_store_insert', 'H: Staff cannot send a message into another store''s inbox');
select is(pg_temp.as_user('a9390000-0000-0000-0000-000000000005', $q$
  insert into workforce.staff_messages (tenant_id, location_id, employee_id, sender_role, sender_user_id, body)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000005',
          'staff', 'a9390000-0000-0000-0000-000000000005', 'hi') returning 'ok' $q$),
  'ok', 'H: ... and still messages the home store');
-- store Manager of A with a leaked store-B employee id (d)
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  insert into workforce.shifts (tenant_id, location_id, employee_id, starts_at, ends_at, published)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000006',
          now() + interval '5 days', now() + interval '5 days' + interval '4 hours', false) returning 'ok' $q$),
  '^ERR 42501 .*wf_shifts_home_store_insert', 'H: store-A Manager cannot put a store-B employee on a store-A shift (d)');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  insert into workforce.attendance (tenant_id, location_id, employee_id, work_date, clock_in)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000006',
          current_date, now()) returning 'ok' $q$),
  '^ERR 42501 .*wf_attendance_home_store_insert', 'H: ... nor create attendance for them');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  insert into workforce.staff_messages (tenant_id, location_id, employee_id, sender_role, sender_user_id, body)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000006',
          'manager', 'a9390000-0000-0000-0000-000000000004', 'hi') returning 'ok' $q$),
  '^ERR 42501', 'H: ... nor message them (already refused before 0158 by wf_staff_messages_manage_insert; kept as a regression probe)');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  insert into workforce.shift_requests (tenant_id, location_id, employee_id, kind, work_date, status)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000006',
          'preference', current_date + 15, 'pending') returning 'ok' $q$),
  '^ERR 42501 .*wf_shift_requests_home_store_insert', 'H: ... nor file a request for them');
select is(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  insert into workforce.shifts (tenant_id, location_id, employee_id, starts_at, ends_at, published)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000005',
          now() + interval '5 days', now() + interval '5 days' + interval '4 hours', false) returning 'ok' $q$),
  'ok', 'H: store-A Manager still schedules store-A staff');
select is(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  insert into workforce.shifts (tenant_id, location_id, employee_id, starts_at, ends_at, published)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', null,
          now() + interval '6 days', now() + interval '6 days' + interval '4 hours', false) returning 'ok' $q$),
  'ok', 'H: ... and open (unassigned) slots');
select is(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  insert into workforce.staff_messages (tenant_id, location_id, employee_id, sender_role, sender_user_id, body)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000005',
          'manager', 'a9390000-0000-0000-0000-000000000004', 'ok') returning 'ok' $q$),
  'ok', 'H: ... and messages store-A staff');
-- tenant-wide callers keep "help shifts" open (F3)
select is(pg_temp.as_user('a9390000-0000-0000-0000-000000000001', $q$
  insert into workforce.shifts (tenant_id, location_id, employee_id, starts_at, ends_at, published)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000006',
          now() + interval '7 days', now() + interval '7 days' + interval '4 hours', false) returning 'ok' $q$),
  'ok', 'H: the Owner may place a store-B employee on a store-A shift (help shift)');
select is(pg_temp.as_user('a9390000-0000-0000-0000-000000000003', $q$
  insert into workforce.attendance (tenant_id, location_id, employee_id, work_date, clock_in)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000006',
          current_date, now()) returning 'ok' $q$),
  'ok', 'H: the all-stores Manager may record their attendance there');
-- UPDATE is not guarded: SB becomes a store-B Manager; SA (home A) has a past shift + attendance
-- left at B (e.g. from before a move); SB can still correct them
insert into core.role_assignments (tenant_id, user_id, role_id, location_id) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9390000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000005', 'a9310000-0000-0000-0000-000000000002');
insert into workforce.shifts (id, tenant_id, location_id, employee_id, starts_at, ends_at, published) values
  ('a9340000-0000-0000-0000-000000000009', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9320000-0000-0000-0000-000000000005',
   now() - interval '9 days', now() - interval '9 days' + interval '4 hours', false);
insert into workforce.attendance (tenant_id, location_id, employee_id, work_date, clock_in) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000002', 'a9320000-0000-0000-0000-000000000005', current_date - 9, now() - interval '9 days');
select is(pg_temp.as_user('a9390000-0000-0000-0000-000000000006', $q$
  with u1 as (update workforce.shifts set published = true where id = 'a9340000-0000-0000-0000-000000000009' returning 1),
       u2 as (update workforce.attendance set clock_out = clock_in + interval '4 hours'
               where employee_id = 'a9320000-0000-0000-0000-000000000005' and location_id = 'a9310000-0000-0000-0000-000000000002' returning 1)
  select (select count(*) from u1) || ',' || (select count(*) from u2) $q$),
  '1,1', 'H: a store-B Manager still corrects a past store-B shift / attendance of a person now at store A (UPDATE unguarded)');

-- U: 0158 1b/1c — the same rule on UPDATE of the key columns (DB review P2: insert-then-update bypass)
insert into core.tenants (id, slug, name, status) values
  ('a9300000-0000-0000-0000-0000000000a2', 'pgtap-l5-other', 'pgTAP L5 other', 'active');
insert into core.locations (id, tenant_id, name, timezone, is_active) values
  ('a9310000-0000-0000-0000-000000000009', 'a9300000-0000-0000-0000-0000000000a2', 'Other client store', 'Asia/Tokyo', true);
insert into workforce.shifts (id, tenant_id, location_id, employee_id, starts_at, ends_at, published) values
  ('a9340000-0000-0000-0000-00000000000a', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', null,
   now() + interval '8 days', now() + interval '8 days' + interval '4 hours', false);
insert into workforce.attendance (id, tenant_id, location_id, employee_id, work_date, clock_in) values
  ('a93a0000-0000-0000-0000-000000000001', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000005', current_date - 20, now() - interval '20 days');
insert into workforce.shift_requests (id, tenant_id, location_id, employee_id, kind, work_date, status) values
  ('a93b0000-0000-0000-0000-000000000001', 'a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000005', 'preference', current_date + 25, 'pending');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  update workforce.shifts set employee_id = 'a9320000-0000-0000-0000-000000000006'
   where id = 'a9340000-0000-0000-0000-00000000000a' returning 'ok' $q$),
  '^ERR 42501 employee_not_at_location', 'U: store-A Manager cannot re-point an open slot to a store-B employee');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  update workforce.attendance set employee_id = 'a9320000-0000-0000-0000-000000000006'
   where id = 'a93a0000-0000-0000-0000-000000000001' returning 'ok' $q$),
  '^ERR 42501 employee_not_at_location', 'U: ... nor re-point attendance to them');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  update workforce.shift_requests set employee_id = 'a9320000-0000-0000-0000-000000000006'
   where id = 'a93b0000-0000-0000-0000-000000000001' returning 'ok' $q$),
  '^ERR 42501 employee_not_at_location', 'U: ... nor re-point a request to them');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000005', $q$
  update workforce.attendance set location_id = 'a9310000-0000-0000-0000-000000000002'
   where id = 'a93a0000-0000-0000-0000-000000000001' returning 'ok' $q$),
  '^ERR 42501 employee_not_at_location', 'U: Staff cannot move their own attendance to another store');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000005', $q$
  update api.workforce_attendance set location_id = 'a9310000-0000-0000-0000-000000000002'
   where attendance_id = 'a93a0000-0000-0000-0000-000000000001' returning 'ok' $q$),
  '^ERR 42501 employee_not_at_location', 'U: ... also not through the api view');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000005', $q$
  update workforce.attendance set location_id = 'a9310000-0000-0000-0000-000000000009'
   where id = 'a93a0000-0000-0000-0000-000000000001' returning 'ok' $q$),
  '^ERR (42501|23503)', 'U: ... nor to another client''s store');
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000001', $q$
  update workforce.attendance set tenant_id = 'a9300000-0000-0000-0000-0000000000a2', location_id = 'a9310000-0000-0000-0000-000000000009'
   where id = 'a93a0000-0000-0000-0000-000000000001' returning 'ok' $q$),
  '^ERR (42501|23503)', 'U: even the Owner cannot move a row to another client');
select throws_ok($$ update workforce.attendance set location_id = 'a9310000-0000-0000-0000-000000000009'
                     where id = 'a93a0000-0000-0000-0000-000000000001' $$,
  '23503', null, 'U: the composite (tenant_id, location_id) key refuses another client''s store even for the table owner');
select is(pg_temp.as_user('a9390000-0000-0000-0000-000000000005', $q$
  update workforce.attendance set location_id = 'a9310000-0000-0000-0000-000000000001', clock_out = clock_in + interval '3 hours'
   where id = 'a93a0000-0000-0000-0000-000000000001' returning 'ok' $q$),
  'ok', 'U: Staff saving a work report (location_id rewritten to the home store) still works');
select is(pg_temp.as_user('a9390000-0000-0000-0000-000000000001', $q$
  update workforce.shifts set employee_id = 'a9320000-0000-0000-0000-000000000006'
   where id = 'a9340000-0000-0000-0000-00000000000a' returning 'ok' $q$),
  'ok', 'U: the Owner may assign a store-B employee to a store-A slot (help shift)');
-- an employee without a home store: strict (documented in 0158)
insert into workforce.employees (id, tenant_id, location_id, name_encrypted, user_id, is_active) values
  ('a9320000-0000-0000-0000-000000000007', 'a9300000-0000-0000-0000-0000000000a1', null, convert_to('NH', 'UTF8'), null, true);
select matches(pg_temp.as_user('a9390000-0000-0000-0000-000000000004', $q$
  insert into workforce.shifts (tenant_id, location_id, employee_id, starts_at, ends_at, published)
  values ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000007',
          now() + interval '9 days', now() + interval '9 days' + interval '4 hours', false) returning 'ok' $q$),
  '^ERR 42501 .*wf_shifts_home_store_insert', 'U: a store Manager cannot schedule an employee without a home store');

-- P: auto_schedule_load_inputs skips cancelled preferences --------------------------------------
insert into workforce.shift_requests (tenant_id, location_id, employee_id, kind, work_date, status, is_unavailable) values
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000004', 'preference', '2027-03-05', 'cancelled', true),
  ('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001', 'a9320000-0000-0000-0000-000000000004', 'preference', '2027-03-05', 'pending', false);
select is((select workforce.auto_schedule_load_inputs('a9300000-0000-0000-0000-0000000000a1', 'a9310000-0000-0000-0000-000000000001',
             '2027-03-01', '2027-03-31', '2027-02-28 15:00+00', '2027-03-31 15:00+00') -> 'preferences'),
  '[{"employee_id": "a9320000-0000-0000-0000-000000000004", "work_date": "2027-03-05", "shift_type_id": null, "is_unavailable": false}]'::jsonb,
  'P: only the live preference of the day reaches the engine (the cancelled one is skipped)');

select * from finish();
rollback;
