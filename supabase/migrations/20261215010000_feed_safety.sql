-- Only the Feed views and authenticated RPCs below are exposed to clients.
create schema feed_private;
revoke all on schema feed_private from public, anon, authenticated;
create table feed_private.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker uuid not null references auth.users on delete cascade,
  blocked uuid not null references auth.users on delete cascade,
  label text not null, created timestamptz not null default now(),
  unique(blocker,blocked), check(blocker <> blocked)
);
create index feed_blocked_idx on feed_private.blocks(blocked,blocker);

create table feed_private.reports (
  reporter uuid not null references auth.users on delete cascade,
  kind text not null check(kind in ('post','comment')),
  target uuid not null,
  reason text not null check(reason in ('spam','abuse','explicit','privacy','other')),
  created timestamptz not null default now(),
  reviewed timestamptz, reviewer uuid references auth.users on delete set null,
  decision text check(decision in ('approve','remove','suspend')),
  primary key(reporter,kind,target)
);
create index feed_reports_open on feed_private.reports(kind,target) where reviewed is null;

create table feed_private.suspensions (
  author uuid primary key references auth.users on delete cascade,
  reviewer uuid references auth.users on delete set null,
  created timestamptz not null default now()
);
revoke all on all tables in schema feed_private from public, anon, authenticated;
alter table feed_private.blocks enable row level security;
alter table feed_private.reports enable row level security;
alter table feed_private.suspensions enable row level security;

alter table public.feed_posts add column moderation text not null default 'published'
  check (moderation in ('published','pending','removed'));
alter table public.feed_comments add column removed boolean not null default false;
create index feed_pending_photos on public.feed_posts(created_at) where moderation='pending';

-- Normalize compatibility characters, invisible separators and common obfuscations.
create function feed_private.rejected(body text) returns boolean language sql immutable
set search_path='' as $$
  with normalized as (
    select lower(regexp_replace(normalize(coalesce(body,''), NFKC),
      U&'[\200B-\200F\202A-\202E\2060-\206F\FEFF]', '', 'g')) as t
  )
  select t ~ '(https?[[:space:]]*:|www[.]|[[:alnum:]._%+-]+@[[:alnum:].-]+[.][a-z]{2,}|[[:alnum:]-]+[.](com|net|org|xyz|io|ca|ru|me|ly|co|app|gg|kr)\M)'
      or t ~ '(\+?[0-9][ ().-]*){10,}'
      or t ~ '\m(fuck(ing|er|ers|ed)?|bitch(es)?|assholes?|bullshit|shit|sluts?|cunts?|faggots?|nigg(er|a)s?|porn|nudes?|kys)\M'
      or regexp_replace(translate(t,'0134@$','oieaas'),'[^a-z가-힣]+','','g')
        ~ '(kill(yourself|urself|youall)|iwillkillyou|godiescum|sendnudes|freecrypto|childporn|onlyfans|fuck|bitch|nigger|faggot|시발|씨발|개새끼|병신|죽여버|자살해|야동|성매매|불법도박|대출문의)'
  from normalized
$$;

-- Authorship and photo state are always derived on the server, including older builds.
create function feed_private.guard_write() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or actor is distinct from
     (case when tg_table_name='feed_likes' then to_jsonb(new)->>'user_id' else to_jsonb(new)->>'author_id' end)::uuid
     or exists(select 1 from feed_private.suspensions where author=actor) then
    raise exception 'Feed posting suspended' using errcode='PC002';
  end if;
  if tg_table_name='feed_posts' then
    if feed_private.rejected(new.caption) or feed_private.rejected(new.product)
       or feed_private.rejected(new.store) or feed_private.rejected(new.author_label) then
      raise exception 'Feed text rejected' using errcode='PC001';
    end if;
    new.moderation := case when new.photo_path is null then 'published' else 'pending' end;
  else
    if not exists(select 1 from public.community_feed p where p.id=new.post_id) then
      raise exception 'Post unavailable' using errcode='PC003';
    end if;
    if tg_table_name='feed_comments' then
      new.author_label := public.my_feed_name();
      if feed_private.rejected(new.body) or feed_private.rejected(new.author_label) then
        raise exception 'Feed text rejected' using errcode='PC001';
      end if;
    end if;
  end if;
  return new;
end $$;
-- Triggers run alphabetically, after feed_post_prepare has populated display fields.
create trigger feed_safety before insert on public.feed_posts for each row execute function feed_private.guard_write();
create trigger feed_safety before insert on public.feed_comments for each row execute function feed_private.guard_write();
create trigger feed_safety before insert on public.feed_likes for each row execute function feed_private.guard_write();

create view feed_private.hidden_authors as
  select blocked as id from feed_private.blocks where blocker=(select auth.uid())
  union all select blocker from feed_private.blocks where blocked=(select auth.uid())
  union all select author from feed_private.suspensions;

create view feed_private.visible_posts as
  select p.* from public.feed_posts p
  where p.moderation='published'
    and not exists(select 1 from feed_private.hidden_authors h where h.id=p.author_id)
    and not exists(select 1 from feed_private.reports r where r.reporter=(select auth.uid())
      and r.kind='post' and r.target=p.id);

create view feed_private.visible_comments as
  select c.* from public.feed_comments c
  where not c.removed
    and not exists(select 1 from feed_private.hidden_authors h where h.id=c.author_id)
    and not exists(select 1 from feed_private.reports r where r.reporter=(select auth.uid())
      and r.kind='comment' and r.target=c.id);

create or replace view public.community_feed with (security_invoker=false,security_barrier=true) as
select p.id,p.kind,p.sale_id,p.product,p.store,p.price,p.caption,
  case when not p.is_anonymous then p.photo_path end as photo_path,p.created_at,
  (select count(*) from feed_private.visible_posts c where c.sale_id=p.id) as gotcha_count,
  case when p.is_anonymous then 'Anonymous' else p.author_label end as author_label,
  (p.is_anonymous and p.photo_path is not null) as anonymous_photo,
  (select count(*) from feed_private.visible_comments c where c.post_id=p.id) as comment_count,
  (select count(*) from public.feed_likes l where l.post_id=p.id
     and not exists(select 1 from feed_private.hidden_authors h where h.id=l.user_id)) as like_count,
  exists(select 1 from public.feed_likes l where l.post_id=p.id and l.user_id=(select auth.uid())) as liked_by_me
from feed_private.visible_posts p
where p.sale_id is null or exists(select 1 from feed_private.visible_posts parent where parent.id=p.sale_id);

create or replace view public.community_comments with (security_barrier=true) as
select c.id,c.post_id,c.author_label,c.body,c.created_at,
  coalesce(c.author_id=(select auth.uid()),false) as is_mine
from feed_private.visible_comments c where exists(select 1 from public.community_feed p where p.id=c.post_id);

-- Anonymous media must pass the same publication gate as the public permalink.
create view public.published_feed_photos with (security_barrier=true) as
select p.id,p.photo_path,p.is_anonymous from public.feed_posts p
join public.community_feed f on f.id=p.id where p.is_anonymous and p.photo_path is not null;
revoke all on public.published_feed_photos from public,anon,authenticated;
grant select on public.published_feed_photos to service_role;

create function public.feed_safety_action(p_kind text,p_id uuid,p_reason text,p_block boolean)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); subject uuid; byline text;
begin
  if actor is null or (p_reason is null and p_block is not true)
    or exists(select 1 from feed_private.suspensions where author=actor) then
    raise exception 'Invalid request';
  end if;
  if p_kind='post' then
    select p.author_id,f.author_label into subject,byline from public.feed_posts p
      join public.community_feed f on f.id=p.id where p.id=p_id for update of p;
  elsif p_kind='comment' then
    select c.author_id,f.author_label into subject,byline from public.feed_comments c
      join public.community_comments f on f.id=c.id where c.id=p_id for update of c;
  end if;
  if subject is null or subject=actor then raise exception 'Unavailable content'; end if;
  if p_reason is not null then
    insert into feed_private.reports(reporter,kind,target,reason)
      values(actor,p_kind,p_id,p_reason) on conflict do nothing;
  end if;
  if p_block then
    insert into feed_private.blocks(blocker,blocked,label) values(actor,subject,coalesce(byline,'Shopper'))
      on conflict do nothing;
  end if;
end $$;

create function public.feed_unblock(p_id uuid) returns void
language sql security definer set search_path='' as $$
  delete from feed_private.blocks where blocker=auth.uid() and id=p_id
$$;

-- Queue item identity includes its type. Comments and posts use independent UUIDs.
create view feed_private.review_queue as
with open_reports as (
  select kind,target,array_agg(distinct reason) as reasons,min(created) as oldest
  from feed_private.reports where reviewed is null group by kind,target
)
select 'post'::text as kind,p.id,concat_ws(' · ',case when p.is_anonymous then 'Anonymous' else p.author_label end,nullif(p.caption,''),p.product,p.store) as body,
  p.photo_path as photo,coalesce(r.reasons,'{}'::text[]) as reasons,
  coalesce(r.oldest,p.created_at) as submitted
from public.feed_posts p left join open_reports r on r.kind='post' and r.target=p.id
where (p.moderation='pending' or (p.moderation='published' and r.target is not null))
  and not exists(select 1 from feed_private.suspensions where author=p.author_id)
union all
select 'comment',c.id,concat_ws(' · ',c.author_label,c.body),null,r.reasons,r.oldest
from public.feed_comments c join open_reports r on r.kind='comment' and r.target=c.id
where not c.removed and not exists(select 1 from feed_private.suspensions where author=c.author_id);

-- Moderators can sign only photos in the queue, never unattached uploads.
create function feed_private.can_review_photo(path text) returns boolean
language sql stable security definer set search_path='' as $$
  select public.is_admin() and exists(select 1 from feed_private.review_queue where photo=path)
$$;
create policy feed_photo_review on storage.objects for select to authenticated
using (bucket_id='feed-photos' and (select public.is_admin()) and feed_private.can_review_photo(name));

create function public.feed_safety_dashboard() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid := auth.uid(); queue jsonb;
begin
  if actor is null then raise exception 'Sign in required'; end if;
  if public.is_admin() then
    select coalesce(jsonb_agg(q),'[]') into queue
      from (select * from feed_private.review_queue order by submitted,kind,id limit 30) q;
  end if;
  return jsonb_build_object('blocks',coalesce((
    select jsonb_agg(jsonb_build_object('id',b.id,'label',b.label,'created',b.created) order by b.created desc)
      from feed_private.blocks b where b.blocker=actor),'[]'),
    'pending',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'caption',p.caption,
      'created',p.created_at) order by p.created_at desc) from public.feed_posts p
      where p.author_id=actor and p.moderation='pending'),'[]'),
    'queue',queue);
end $$;

create function public.feed_review(p_kind text,p_id uuid,p_decision text) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); subject uuid;
begin
  if actor is null or public.is_admin() is not true or p_decision is null
     or p_decision not in ('approve','remove','suspend') then
    raise exception 'Not permitted' using errcode='42501';
  end if;
  if p_kind='post' then
    select author_id into subject from public.feed_posts where id=p_id for update;
  elsif p_kind='comment' then
    select author_id into subject from public.feed_comments where id=p_id for update;
  end if;
  if subject is null or not exists(select 1 from feed_private.review_queue where kind=p_kind and id=p_id)
    then raise exception 'Already resolved or no longer available'; end if;
  if p_decision='suspend' then
    if exists(select 1 from public.admin_users where user_id=subject) then
      raise exception 'An administrator cannot be suspended from this queue';
    end if;
    insert into feed_private.suspensions(author,reviewer) values(subject,actor) on conflict do nothing;
  end if;
  if p_kind='post' then
    update public.feed_posts set moderation=case when p_decision='approve' then 'published' else 'removed' end
      where id=p_id;
  elsif p_decision<>'approve' then
    update public.feed_comments set removed=true where id=p_id;
  end if;
  update feed_private.reports set reviewed=now(),reviewer=actor,decision=p_decision
    where kind=p_kind and target=p_id and reviewed is null;
end $$;

create function feed_private.clean_reports() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from feed_private.reports where kind=tg_argv[0] and target=old.id;
  return old;
end $$;
create trigger feed_post_reports after delete on public.feed_posts
  for each row execute function feed_private.clean_reports('post');
create trigger feed_comment_reports after delete on public.feed_comments
  for each row execute function feed_private.clean_reports('comment');

revoke all on all functions in schema feed_private from public, anon, authenticated;
grant execute on function feed_private.can_review_photo(text) to authenticated;
revoke all on all tables in schema feed_private from public, anon, authenticated;
revoke all on function public.feed_safety_action(text,uuid,text,boolean), public.feed_unblock(uuid),
  public.feed_safety_dashboard(),public.feed_review(text,uuid,text) from public,anon,authenticated;
grant execute on function public.feed_safety_action(text,uuid,text,boolean), public.feed_unblock(uuid),
  public.feed_safety_dashboard(),public.feed_review(text,uuid,text) to authenticated;
