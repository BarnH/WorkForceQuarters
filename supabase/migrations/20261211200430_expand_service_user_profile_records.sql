alter table public.service_users
  add column if not exists client_reference text,
  add column if not exists gender text,
  add column if not exists marital_status text,
  add column if not exists job_type text,
  add column if not exists area text,
  add column if not exists work_group text,
  add column if not exists branch text,
  add column if not exists address_line_1 text,
  add column if not exists address_line_2 text,
  add column if not exists town text,
  add column if not exists county text,
  add column if not exists eircode text,
  add column if not exists home_phone text,
  add column if not exists mobile_phone text,
  add column if not exists email text,
  add column if not exists call_priority text,
  add column if not exists risk_flags text[] not null default '{}',
  add column if not exists client_bio text,
  add column if not exists referral_reason text,
  add column if not exists first_contact_date date,
  add column if not exists coordinator_zone text,
  add column if not exists funder text,
  add column if not exists invoicee text,
  add column if not exists supervisors_comments text,
  add column if not exists client_status_notes text,
  add column if not exists duties_care_comments text;

create table public.service_user_contacts (
  id uuid primary key default gen_random_uuid(),
  service_user_id uuid not null references public.service_users(id) on delete cascade,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  contact_type text not null check (contact_type in ('next_of_kin','emergency','gp','other')),
  full_name text not null,
  relationship text,
  phone text,
  email text,
  address text,
  is_primary boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_user_contacts_service_user_idx on public.service_user_contacts(service_user_id);

create table public.service_user_medical_conditions (
  id uuid primary key default gen_random_uuid(),
  service_user_id uuid not null references public.service_users(id) on delete cascade,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  condition_name text not null,
  details text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index service_user_conditions_service_user_idx on public.service_user_medical_conditions(service_user_id);

create table public.service_user_care_instructions (
  id uuid primary key default gen_random_uuid(),
  service_user_id uuid not null references public.service_users(id) on delete cascade,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  visit_type text not null default 'general',
  instructions text not null,
  active boolean not null default true,
  effective_from date,
  effective_to date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_user_care_instructions_user_idx on public.service_user_care_instructions(service_user_id, active);

create table public.service_user_notes (
  id uuid primary key default gen_random_uuid(),
  service_user_id uuid not null references public.service_users(id) on delete cascade,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  note_type text not null default 'administrative' check (note_type in ('administrative','status','supervisor','general')),
  content text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index service_user_notes_user_created_idx on public.service_user_notes(service_user_id, created_at desc);

create table public.service_user_tags (
  id uuid primary key default gen_random_uuid(),
  service_user_id uuid not null references public.service_users(id) on delete cascade,
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  tag text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(service_user_id, tag)
);
create index service_user_tags_user_idx on public.service_user_tags(service_user_id);

do $$
declare t text;
begin
  foreach t in array array['service_user_contacts','service_user_medical_conditions','service_user_care_instructions','service_user_notes','service_user_tags']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (private.can_see_service_user(service_user_id))', t || '_read', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (organisation_id = (select private.my_org()) and (select private.my_role()) = any (array[''admin''::public.staff_role,''manager''::public.staff_role,''assessor''::public.staff_role]))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (organisation_id = (select private.my_org()) and (select private.my_role()) = any (array[''admin''::public.staff_role,''manager''::public.staff_role,''assessor''::public.staff_role])) with check (organisation_id = (select private.my_org()))', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (organisation_id = (select private.my_org()) and (select private.my_role()) = any (array[''admin''::public.staff_role,''manager''::public.staff_role]))', t || '_delete', t);
  end loop;
end $$;
grant select, insert, update on public.service_users to authenticated;
