-- Sending the PDF ticket on WhatsApp.
-- One row per booking, so a double click or a repeated request can never send
-- the same ticket twice. The number itself also stays in bookings.summary.
create table public.ticket_deliveries (
  booking_id uuid primary key references public.bookings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  -- The ID WhatsApp gives the message, or the reason it was refused.
  message_id text,
  failure text,
  attempts integer not null default 1,
  updated_at timestamptz not null default now()
);
create index ticket_deliveries_user on public.ticket_deliveries (user_id, updated_at);
create index ticket_deliveries_phone on public.ticket_deliveries (phone, updated_at);

-- Gives one caller the right to send a ticket. Returns no row when it is
-- already sent, is being sent, or has failed three times.
-- The daily limits stop anyone from using VOYRA to flood a stranger's phone.
create function public.claim_ticket_delivery(p_code text, p_user_id uuid)
returns table (booking_id uuid, phone text)
language plpgsql set search_path = '' as $$
declare
  v_booking public.bookings;
  v_phone text;
  v_since timestamptz := clock_timestamp() - interval '24 hours';
begin
  select * into v_booking from public.bookings b
  where b.code = p_code and b.user_id = p_user_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_phone := v_booking.summary ->> 'whatsapp';
  if v_phone is null or v_booking.status <> 'confirmed' then return; end if;

  -- One claim at a time for each number, so the limits below are exact.
  perform pg_advisory_xact_lock(hashtext(v_phone));
  if (select count(*) from public.ticket_deliveries d
      where d.booking_id <> v_booking.id and d.updated_at > v_since
        and (d.phone = v_phone or d.user_id = p_user_id)) >= 10 then
    raise exception 'TOO_MANY_MESSAGES';
  end if;

  return query
  insert into public.ticket_deliveries as d (booking_id, user_id, phone)
  values (v_booking.id, p_user_id, v_phone)
  on conflict on constraint ticket_deliveries_pkey do update
  set status = 'sending', failure = null, attempts = d.attempts + 1, updated_at = clock_timestamp()
  -- A send that never finished, for example after a server restart, may be tried again.
  where d.attempts < 3
    and (d.status = 'failed' or (d.status = 'sending' and d.updated_at < clock_timestamp() - interval '1 minute'))
  returning d.booking_id, d.phone;
end;
$$;

revoke all on public.ticket_deliveries from anon, authenticated;
revoke execute on function public.claim_ticket_delivery(text, uuid) from public, anon, authenticated;
grant all on public.ticket_deliveries to service_role;
grant execute on function public.claim_ticket_delivery(text, uuid) to service_role;

alter table public.ticket_deliveries enable row level security;
grant select on public.ticket_deliveries to authenticated;
create policy "Users read deliveries of their own tickets" on public.ticket_deliveries
  for select to authenticated using ((select auth.uid()) = user_id);
