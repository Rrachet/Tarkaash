-- 0019: vendors (and admins) can list their own files in the vendor-media bucket. The Storage API needs
-- this to delete a file, so removed photos are actually deleted instead of silently left behind.
-- The bucket is public, so this exposes nothing new: it only lets members see their own folder.
drop policy if exists vendor_media_select on storage.objects;
create policy vendor_media_select on storage.objects for select to authenticated
  using (bucket_id = 'vendor-media' and (
    (storage.foldername(name))[1] in (select x::text from public.my_vendor_ids() x) or public.is_admin()));
