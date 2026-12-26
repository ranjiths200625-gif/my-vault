-- Run after schema.sql. Anyone with the publishable key can use this bucket.
insert into storage.buckets (id, name, public) values ('files', 'files', true)
on conflict (id) do nothing;

drop policy if exists "read files" on storage.objects;
drop policy if exists "upload files" on storage.objects;
drop policy if exists "delete files" on storage.objects;
create policy "read files" on storage.objects for select using (bucket_id = 'files');
create policy "upload files" on storage.objects for insert with check (bucket_id = 'files');
create policy "delete files" on storage.objects for delete using (bucket_id = 'files');
