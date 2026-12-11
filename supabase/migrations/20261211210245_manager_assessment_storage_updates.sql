drop policy if exists "Managers update organisation assessment files" on storage.objects;
create policy "Managers update organisation assessment files"
on storage.objects for update to authenticated
using (
  bucket_id = 'manager-assessments'
  and (storage.foldername(name))[1] = (select private.my_org())::text
  and (select private.my_role())::text in ('admin','manager')
)
with check (
  bucket_id = 'manager-assessments'
  and (storage.foldername(name))[1] = (select private.my_org())::text
  and (select private.my_role())::text in ('admin','manager')
);
