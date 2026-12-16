-- Apply after the core HUB migrations. All notification bookkeeping is server-only.
create table public.hub_push_config (
  id int primary key check (id = 1),
  cron_token uuid not null default gen_random_uuid(),
  public_key text,
  private_key text
);
insert into public.hub_push_config(id) values (1);

create table public.hub_push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  subscription jsonb not null
);
create table public.hub_push_deliveries (
  device_id uuid references public.hub_push_devices(id) on delete cascade,
  event_key text not null,
  claimed_at timestamptz not null,
  sent boolean not null default false,
  primary key (device_id, event_key)
);
alter table public.hub_push_config enable row level security;
alter table public.hub_push_devices enable row level security;
alter table public.hub_push_deliveries enable row level security;
revoke all on public.hub_push_config, public.hub_push_devices, public.hub_push_deliveries from public, anon, authenticated;
grant all on public.hub_push_config, public.hub_push_devices, public.hub_push_deliveries to service_role;

create function public.hub_claim_reminders()
returns table(device_id uuid, event_key text, subscription jsonb, category text, body text)
language sql set search_path = public as $$
  with clock as (
    select now() at time zone 'America/Sao_Paulo' as t
  ), daily as (
    select i.user_id, i.kind, count(*) as qty
    from hub_items i cross join clock
    where (i.kind = 'task' and i.day = to_char(t,'YYYY-MM-DD') and i.status is distinct from 'done'
      and t::time >= time '08:00' and t::time < time '08:10')
    or (i.kind = 'flash' and coalesce(nullif(i.data->>'due',''), '0000-00-00') <= to_char(t,'YYYY-MM-DD')
      and t::time >= time '18:00' and t::time < time '18:10')
    group by i.user_id, i.kind
  ), meetings as (
    select i.user_id, i.id, i.title, (case when i.day = to_char(t,'YYYY-MM-DD') then t::date else t::date + 1 end) +
      (case when coalesce(i.data->>'start',i.data->>'time') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        then coalesce(i.data->>'start',i.data->>'time')::time end) as starts
    from hub_items i cross join clock
    where i.day in (to_char(t,'YYYY-MM-DD'),to_char(t + interval '1 day','YYYY-MM-DD'))
      and (i.kind = 'meeting' or (i.kind = 'block' and i.data->>'appointmentType' = 'reuniao'))
  ), events as (
    select user_id, kind || ':' || t::date as key, kind as cat,
      case when kind = 'task' then format('Tarefas pendentes para hoje: %s', qty)
        else format('Flashcards para revisar: %s', qty) end as msg
    from daily cross join clock
    union all
    select user_id, id::text || ':' || starts, 'meeting',
      coalesce(nullif(title,''),'Reunião') || ' às ' || to_char(starts,'HH24:MI')
    from meetings cross join clock where starts > t and starts <= t + interval '15 minutes'
  ), candidates as (
    select d.id, e.key, d.subscription, e.cat, e.msg
    from events e join hub_push_devices d using(user_id)
  ), claimed as (
    insert into hub_push_deliveries(device_id,event_key,claimed_at)
    select id,key,now() from candidates
    on conflict(device_id,event_key) do update set claimed_at = excluded.claimed_at
      where not hub_push_deliveries.sent and hub_push_deliveries.claimed_at < now() - interval '2 minutes'
    returning device_id,event_key
  )
  select c.id,c.key,c.subscription,c.cat,c.msg from candidates c
  join claimed q on q.device_id = c.id and q.event_key = c.key;
$$;
revoke all on function public.hub_claim_reminders() from public, anon, authenticated;
grant execute on function public.hub_claim_reminders() to service_role;

create function public.hub_push_tick() returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.hub_push_devices) then return; end if;
  perform net.http_post(
    url := 'https://oqdamiwsojxzijskehnn.supabase.co/functions/v1/hub-push',
    headers := jsonb_build_object('Content-Type','application/json','x-hub-cron',
      (select cron_token::text from public.hub_push_config where id=1)),
    body := '{"action":"dispatch"}'::jsonb);
end;
$$;
revoke all on function public.hub_push_tick() from public, anon, authenticated;
select cron.schedule('hub-push-reminders','* * * * *','select public.hub_push_tick()');
select cron.schedule('hub-push-cleanup','30 4 * * *',
  $$delete from public.hub_push_deliveries where claimed_at < now() - interval '7 days'$$);
