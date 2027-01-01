-- Database functions. Each one runs as a single transaction: either every
-- step succeeds or nothing changes.
-- Business errors are raised with a short code (for example SEATS_TAKEN) that
-- lib/services/errors.ts turns into a friendly message.
-- clock_timestamp() is used instead of now() because now() is frozen at the
-- start of the transaction, which could be before a wait on a lock.

create function public.search_bus_trips(p_from text, p_to text, p_date date)
returns table (
  id uuid, operator_name text, operator_rating numeric, bus_type text,
  is_ac boolean, is_sleeper boolean, amenities text[], departs_at timestamptz,
  arrives_at timestamptz, base_fare_inr integer, min_factor numeric,
  total_seats integer, seats_left integer, distance_km integer
)
language sql stable set search_path = '' as $$
  select t.id, o.name, o.rating, t.bus_type, t.is_ac, t.is_sleeper, t.amenities,
         t.departs_at, t.arrives_at, t.base_fare_inr, seats.min_factor,
         seats.total, seats.total - taken.total, r.distance_km
  from public.bus_routes r
  join public.bus_trips t on t.route_id = r.id
  join public.bus_operators o on o.id = t.operator_id
  cross join lateral (
    select count(*)::integer as total, min(ls.price_factor) as min_factor
    from public.layout_seats ls where ls.layout_id = t.layout_id
  ) seats
  cross join lateral (
    select count(*)::integer as total
    from public.seat_claims c
    left join public.seat_holds h on h.id = c.hold_id
    where c.trip_id = t.id and (c.state = 'booked' or h.expires_at > clock_timestamp())
  ) taken
  where r.from_city_id = p_from and r.to_city_id = p_to
    and t.departs_at >= (p_date::timestamp at time zone 'Asia/Kolkata')
    and t.departs_at < ((p_date + 1)::timestamp at time zone 'Asia/Kolkata')
    and t.departs_at > clock_timestamp()
  order by t.departs_at;
$$;

create function public.search_shows(p_city text, p_movie text, p_date date)
returns table (
  id uuid, theatre_id text, theatre_name text, theatre_area text,
  theatre_features text[], screen_name text, starts_at timestamptz,
  ends_at timestamptz, base_price_inr integer, min_factor numeric,
  total_seats integer, seats_left integer
)
language sql stable set search_path = '' as $$
  select s.id, th.id, th.name, th.area, th.features, s.screen_name, s.starts_at,
         s.ends_at, s.base_price_inr, seats.min_factor, seats.total,
         seats.total - taken.total
  from public.shows s
  join public.theatres th on th.id = s.theatre_id
  cross join lateral (
    select count(*)::integer as total, min(ls.price_factor) as min_factor
    from public.layout_seats ls where ls.layout_id = s.layout_id
  ) seats
  cross join lateral (
    select count(*)::integer as total
    from public.seat_claims c
    left join public.seat_holds h on h.id = c.hold_id
    where c.show_id = s.id and (c.state = 'booked' or h.expires_at > clock_timestamp())
  ) taken
  where th.city_id = p_city and s.movie_id = p_movie
    and s.starts_at >= (p_date::timestamp at time zone 'Asia/Kolkata')
    and s.starts_at < ((p_date + 1)::timestamp at time zone 'Asia/Kolkata')
    and s.starts_at > clock_timestamp()
  order by th.name, s.starts_at;
$$;

-- Seats of one trip or show with their live status. Expired holds count as
-- available, so no clean-up job is needed.
create function public.get_seat_map(p_trip_id uuid, p_show_id uuid, p_holder_id uuid)
returns table (
  seat_no text, deck text, row_no integer, col_no integer, category text,
  price_factor numeric, status text
)
language sql stable set search_path = '' as $$
  with event as (
    select layout_id from public.bus_trips where id = p_trip_id
    union all
    select layout_id from public.shows where id = p_show_id
  )
  select ls.seat_no, ls.deck, ls.row_no, ls.col_no, ls.category, ls.price_factor,
    case
      when c.id is null then 'available'
      when c.state = 'booked' then 'booked'
      when h.expires_at <= clock_timestamp() then 'available'
      when h.holder_id = p_holder_id then 'yours'
      else 'held'
    end
  from event e
  join public.layout_seats ls on ls.layout_id = e.layout_id
  left join public.seat_claims c
    on c.seat_no = ls.seat_no and (c.trip_id = p_trip_id or c.show_id = p_show_id)
  left join public.seat_holds h on h.id = c.hold_id
  order by ls.deck, ls.row_no, ls.col_no;
$$;

-- Holds every requested seat for 5 minutes, or none of them.
-- If two people ask for the same seat at the same moment, the second INSERT
-- waits on the unique index, then fails with unique_violation.
create function public.hold_seats(
  p_holder_id uuid, p_trip_id uuid, p_show_id uuid, p_seats text[]
)
returns table (hold_id uuid, expires_at timestamptz)
language plpgsql set search_path = '' as $$
declare
  v_layout_id text;
  v_starts_at timestamptz;
  v_hold_id uuid;
  v_expires_at timestamptz;
  v_seats text[];
begin
  if num_nonnulls(p_trip_id, p_show_id) <> 1 then
    raise exception 'INVALID_INPUT';
  end if;

  -- Sorted and de-duplicated: everyone claims seats in the same order.
  select array_agg(distinct s order by s) into v_seats from unnest(p_seats) s;
  if coalesce(cardinality(v_seats), 0) not between 1 and 6 then
    raise exception 'INVALID_INPUT';
  end if;

  if p_trip_id is not null then
    select t.layout_id, t.departs_at into v_layout_id, v_starts_at
    from public.bus_trips t where t.id = p_trip_id;
  else
    select s.layout_id, s.starts_at into v_layout_id, v_starts_at
    from public.shows s where s.id = p_show_id;
  end if;

  if v_layout_id is null then raise exception 'NOT_FOUND'; end if;
  if v_starts_at <= clock_timestamp() then raise exception 'DEPARTED'; end if;

  if (select count(*) from public.layout_seats ls
      where ls.layout_id = v_layout_id and ls.seat_no = any (v_seats)) <> cardinality(v_seats) then
    raise exception 'INVALID_INPUT';
  end if;

  -- Free this person's earlier hold, and expired holds on the same seats.
  delete from public.seat_holds h where h.holder_id = p_holder_id;
  delete from public.seat_claims c
  using public.seat_holds h
  where c.hold_id = h.id and h.expires_at <= clock_timestamp()
    and c.seat_no = any (v_seats)
    and (c.trip_id = p_trip_id or c.show_id = p_show_id);

  v_expires_at := clock_timestamp() + interval '5 minutes';
  insert into public.seat_holds (holder_id, trip_id, show_id, expires_at)
  values (p_holder_id, p_trip_id, p_show_id, v_expires_at)
  returning id into v_hold_id;

  insert into public.seat_claims (trip_id, show_id, seat_no, state, hold_id)
  select p_trip_id, p_show_id, s, 'held', v_hold_id from unnest(v_seats) s;

  return query select v_hold_id, v_expires_at;
exception
  when unique_violation then
    raise exception 'SEATS_TAKEN';
end;
$$;

create function public.release_hold(p_holder_id uuid)
returns void language sql set search_path = '' as $$
  delete from public.seat_holds where holder_id = p_holder_id;
$$;

create function public.new_booking_code()
returns text language sql volatile set search_path = '' as $$
  -- No 0/O or 1/I/L, so the code is easy to read aloud.
  select 'VYR' || string_agg(
    substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::integer, 1), '')
  from generate_series(1, 6);
$$;

-- Turns a prepared booking into a real one. Calling it again with the same
-- token returns the same booking, so double clicks are harmless.
create function public.confirm_booking(p_token_hash text, p_user_id uuid)
returns table (booking_code text, already_confirmed boolean)
language plpgsql set search_path = '' as $$
declare
  v_intent public.booking_intents;
  v_hold public.seat_holds;
  v_booking_id uuid;
  v_code text;
  v_starts_at timestamptz;
  v_seat_count integer;
  v_booked integer;
begin
  -- FOR UPDATE makes a second click wait here until the first one finishes.
  select * into v_intent from public.booking_intents i
  where i.token_hash = p_token_hash and i.user_id = p_user_id and i.action = 'book'
  for update;
  if not found then raise exception 'TOKEN_INVALID'; end if;

  if v_intent.used_at is not null then
    return query select b.code, true from public.bookings b where b.id = v_intent.booking_id;
    return;
  end if;
  if v_intent.expires_at <= clock_timestamp() then raise exception 'TOKEN_EXPIRED'; end if;

  v_starts_at := (v_intent.summary ->> 'startsAt')::timestamptz;
  v_seat_count := jsonb_array_length(v_intent.summary -> 'seats');

  if v_intent.kind <> 'ride' then
    select * into v_hold from public.seat_holds h where h.id = v_intent.hold_id for update;
    if not found or v_hold.expires_at <= clock_timestamp() then
      raise exception 'HOLD_EXPIRED';
    end if;
    if v_starts_at <= clock_timestamp() then raise exception 'DEPARTED'; end if;
  end if;

  loop
    v_code := public.new_booking_code();
    exit when not exists (select 1 from public.bookings b where b.code = v_code);
  end loop;

  insert into public.bookings (
    code, user_id, kind, trip_id, show_id, starts_at, ends_at, total_inr, summary)
  values (
    v_code, p_user_id, v_intent.kind, v_hold.trip_id, v_hold.show_id, v_starts_at,
    (v_intent.summary ->> 'endsAt')::timestamptz, v_intent.amount_inr, v_intent.summary)
  returning id into v_booking_id;

  insert into public.booking_seats (
    booking_id, seat_no, price_inr, passenger_name, passenger_age, passenger_gender)
  select v_booking_id, s ->> 'seatNo', (s ->> 'priceInr')::integer,
         s -> 'passenger' ->> 'name', (s -> 'passenger' ->> 'age')::integer,
         s -> 'passenger' ->> 'gender'
  from jsonb_array_elements(v_intent.summary -> 'seats') s;

  if v_intent.kind <> 'ride' then
    update public.seat_claims c
    set state = 'booked', hold_id = null, booking_id = v_booking_id
    where c.hold_id = v_hold.id;
    get diagnostics v_booked = row_count;
    if v_booked <> v_seat_count then raise exception 'HOLD_EXPIRED'; end if;
    delete from public.seat_holds h where h.id = v_hold.id;
  end if;

  update public.booking_intents i
  set used_at = clock_timestamp(), booking_id = v_booking_id
  where i.id = v_intent.id;

  return query select v_code, false;
end;
$$;

-- Cancels a booking and frees its seats. Safe to call twice, like above.
create function public.confirm_cancellation(p_token_hash text, p_user_id uuid)
returns table (booking_code text, refund_inr integer, already_confirmed boolean)
language plpgsql set search_path = '' as $$
declare
  v_intent public.booking_intents;
  v_booking public.bookings;
begin
  select * into v_intent from public.booking_intents i
  where i.token_hash = p_token_hash and i.user_id = p_user_id and i.action = 'cancel'
  for update;
  if not found then raise exception 'TOKEN_INVALID'; end if;

  select * into v_booking from public.bookings b
  where b.id = v_intent.booking_id and b.user_id = p_user_id
  for update;
  if not found then raise exception 'NOT_FOUND'; end if;

  if v_intent.used_at is not null then
    return query select v_booking.code, v_booking.refund_inr, true;
    return;
  end if;
  if v_booking.status = 'cancelled' then raise exception 'ALREADY_CANCELLED'; end if;
  if v_intent.expires_at <= clock_timestamp() then raise exception 'TOKEN_EXPIRED'; end if;
  if v_booking.starts_at <= clock_timestamp() then raise exception 'DEPARTED'; end if;

  update public.bookings b
  set status = 'cancelled', cancelled_at = clock_timestamp(), refund_inr = v_intent.amount_inr
  where b.id = v_booking.id;
  delete from public.seat_claims c where c.booking_id = v_booking.id;
  update public.booking_intents i set used_at = clock_timestamp() where i.id = v_intent.id;

  return query select v_booking.code, v_intent.amount_inr, false;
end;
$$;
