do $$
declare t text;
begin
  foreach t in array array['service_user_contacts','service_user_medical_conditions','service_user_care_instructions','service_user_notes','service_user_tags']
  loop
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (organisation_id = (select private.my_org()) and private.can_see_service_user(service_user_id) and (select private.my_role()) = any (array[''admin''::public.staff_role,''manager''::public.staff_role,''assessor''::public.staff_role]))',
      t || '_insert', t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (organisation_id = (select private.my_org()) and private.can_see_service_user(service_user_id) and (select private.my_role()) = any (array[''admin''::public.staff_role,''manager''::public.staff_role,''assessor''::public.staff_role])) with check (organisation_id = (select private.my_org()) and private.can_see_service_user(service_user_id))',
      t || '_update', t
    );
  end loop;
end $$;
