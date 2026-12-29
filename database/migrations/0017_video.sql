-- Part 13.2. Apply once after 0016.
begin;
set local lock_timeout = '5s';

alter table public.item
  add constraint item_file_upload_metadata_v2_check
  check (
    file_size_bytes is null or (
      file_size_bytes > 0 and user_id is not null
      and source_type in ('pdf', 'image', 'audio', 'video')
      and (source_type <> 'video' or file_size_bytes <= 16777216)
      and (status <> 'ready' or raw_file_ref is not null)
      and (
        source_type <> 'audio' or file_size_bytes <= 1048576
      )
      and (
        raw_file_ref is null
        or (source_type = 'pdf' and raw_file_ref = user_id::text || '/' || id::text || '.pdf')
        or (source_type = 'image' and file_size_bytes <= 6291456 and raw_file_ref in (
          user_id::text || '/' || id::text || '.png',
          user_id::text || '/' || id::text || '.jpg'
        ))
        or (source_type = 'video' and raw_file_ref in (
          user_id::text || '/' || id::text || '.mov',
          user_id::text || '/' || id::text || '.mp4'
        ))
        or (source_type = 'audio' and raw_file_ref in (
          user_id::text || '/' || id::text || '.wav',
          user_id::text || '/' || id::text || '.m4a'
        ))
      )
    )
  );

alter table public.item drop constraint item_file_upload_metadata_check;
alter table public.item rename constraint item_file_upload_metadata_v2_check
  to item_file_upload_metadata_check;

alter table public.item add column video_cues jsonb
  check (video_cues is null or (
    source_type = 'video' and extracted_text is not null and raw_file_ref is not null
    and jsonb_typeof(video_cues) = 'array' and jsonb_array_length(video_cues) between 1 and 1000
  ));

commit;
