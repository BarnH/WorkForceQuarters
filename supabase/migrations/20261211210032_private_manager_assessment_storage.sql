insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('manager-assessments', 'manager-assessments', false, 10485760, array['application/json'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Managers read organisation assessment files" on storage.objects;
create policy "Managers read organisation assessment files"
on storage.objects for select to authenticated
using (
  bucket_id = 'manager-assessments'
  and (storage.foldername(name))[1] = (select private.my_org())::text
  and (select private.my_role())::text in ('admin','manager')
);

drop policy if exists "Managers create organisation assessment files" on storage.objects;
create policy "Managers create organisation assessment files"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'manager-assessments'
  and (storage.foldername(name))[1] = (select private.my_org())::text
  and (select private.my_role())::text in ('admin','manager')
);

drop policy if exists "Managers delete organisation assessment files" on storage.objects;
create policy "Managers delete organisation assessment files"
on storage.objects for delete to authenticated
using (
  bucket_id = 'manager-assessments'
  and (storage.foldername(name))[1] = (select private.my_org())::text
  and (select private.my_role())::text in ('admin','manager')
);
