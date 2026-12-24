-- Run as the migration owner. All fixtures roll back even when run standalone.
do $test$
declare
  alice uuid := gen_random_uuid(); bob uuid := gen_random_uuid();
  moderator uuid := (select user_id from public.admin_users limit 1);
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  photo uuid := gen_random_uuid(); block_id uuid;
  img text := alice::text || '/' || gen_random_uuid()::text || '.jpg';
begin
  if moderator is null then raise exception 'Needs a configured moderator'; end if;
  insert into auth.users(id,email) values(alice,alice::text||'@example.invalid'),(bob,bob::text||'@example.invalid');
  insert into storage.objects(bucket_id,name) values('feed-photos',img);
  if has_function_privilege('anon','public.feed_safety_dashboard()','execute')
    or has_table_privilege('authenticated','public.published_feed_photos','select')
    or has_schema_privilege('authenticated','feed_private','usage')
    or has_column_privilege('authenticated','public.feed_posts','moderation','insert')
    then raise exception 'Access leak'; end if;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',alice::text,true);
  insert into public.feed_posts(id,caption,is_anonymous) values(a,'Apples 2 for $5',true);
  insert into public.feed_posts(id,caption,photo_path,is_anonymous) values(photo,'Carrots',img,true);
  if exists(select 1 from public.community_feed where id=photo) or
    not exists(select 1 from public.community_feed where id=a and author_label='Anonymous') or
    not (public.feed_safety_dashboard()->'pending' @> jsonb_build_array(jsonb_build_object('id',photo)))
    then raise exception 'Photo exposed or owner status missing'; end if;
  begin
    perform public.feed_safety_action('post',a,'spam',true);
    raise exception 'Self-report allowed' using errcode='PT001';
  exception when raise_exception then null; end;
  begin
    insert into public.feed_posts(id,caption) values(gen_random_uuid(),'click https://example.invalid');
    raise exception 'Unfiltered link';
  exception when sqlstate 'PC001' then null; end;

  perform set_config('request.jwt.claim.sub',bob::text,true);
  if exists(select 1 from storage.objects where bucket_id='feed-photos' and name=img)
    then raise exception 'Pending photo readable by other user'; end if;
  begin
    perform public.feed_review('post',photo,'approve');
    raise exception 'Non-admin moderation';
  exception when insufficient_privilege then null; end;
  if public.feed_safety_dashboard()->'queue' <> 'null'::jsonb then raise exception 'Queue exposed'; end if;
  insert into public.feed_posts(id,caption) values(b,'10 lb potatoes');
  insert into public.feed_comments(id,post_id,body) values(c,a,'Which store?');
  begin
    insert into public.feed_comments(id,post_id,body) values(gen_random_uuid(),a,'k.i.l.l yourself');
    raise exception 'Unfiltered comment';
  exception when sqlstate 'PC001' then null; end;
  perform public.set_feed_like(a,true);
  if not exists(select 1 from public.community_comments where id=c and is_mine)
    or not exists(select 1 from public.community_feed where id=a and comment_count=1 and like_count=1)
    then raise exception 'Visible community counts'; end if;
  perform public.feed_safety_action('post',a,null,true);
  if exists(select 1 from public.community_feed where id=a) or exists(select 1 from public.community_comments where id=c)
    then raise exception 'Blocked post still visible'; end if;
  if public.feed_safety_dashboard()->'blocks'->0->>'label' <> 'Anonymous'
    or public.feed_safety_dashboard()::text like '%'||alice::text||'%' then raise exception 'Anonymous identity exposed'; end if;
  block_id := (public.feed_safety_dashboard()->'blocks'->0->>'id')::uuid;
  begin
    insert into public.feed_comments(id,post_id,body) values(gen_random_uuid(),a,'Missing');
    raise exception 'Comment on hidden post';
  exception when sqlstate 'PC003' then null; end;
  perform set_config('request.jwt.claim.sub',alice::text,true);
  perform public.feed_unblock(block_id);
  if exists(select 1 from public.community_feed where id=b) or exists(select 1 from public.community_comments where id=c)
    or not exists(select 1 from public.community_feed where id=a and comment_count=0 and like_count=0)
    then raise exception 'Reverse block or counts incorrect'; end if;

  perform set_config('request.jwt.claim.sub',bob::text,true);
  perform public.feed_unblock(block_id);
  if not exists(select 1 from public.community_feed where id=a) then raise exception 'Unblock failed'; end if;
  perform set_config('request.jwt.claim.sub',alice::text,true);
  perform public.feed_safety_action('comment',c,'abuse',false);
  if exists(select 1 from public.community_comments where id=c) then raise exception 'Reported comment visible'; end if;
  perform public.feed_safety_action('post',b,'spam',true);
  perform set_config('request.jwt.claim.sub',moderator::text,true);
  if not (public.feed_safety_dashboard()->'queue' @> jsonb_build_array(jsonb_build_object('id',c)))
    then raise exception 'Report missing'; end if;
  if not exists(select 1 from storage.objects where bucket_id='feed-photos' and name=img)
    then raise exception 'Moderator cannot access pending photo'; end if;
  perform public.feed_review('post',photo,'approve');
  perform public.feed_review('comment',c,'remove');
  perform public.feed_review('post',b,'suspend');
  if exists(select 1 from public.community_comments where id=c) or exists(select 1 from public.community_feed where id=b)
    then raise exception 'Removal failed'; end if;
  perform set_config('request.jwt.claim.sub',bob::text,true);
  begin
    insert into public.feed_posts(id,caption) values(gen_random_uuid(),'Suspended');
    raise exception 'Suspension failed';
  exception when sqlstate 'PC002' then null; end;
  reset role;
  perform set_config('request.jwt.claim.sub','',true);
  if not exists(select 1 from public.published_feed_photos where id=photo and photo_path=img)
    then raise exception 'Media gate failed'; end if;
  set local role anon;
  if not exists(select 1 from public.community_feed where id=photo and anonymous_photo and photo_path is null)
    or exists(select 1 from public.community_feed where id=b)
    then raise exception 'Public view failed'; end if;
  raise exception 'Rollback synthetic fixtures' using errcode='PT999';
exception when sqlstate 'PT999' then null;
end $test$;
select 'feed safety checks passed' as result;
