-- Row level security and grants.
-- 1. Anyone may read the catalogue (cities, trips, movies, shows).
-- 2. A signed-in user may read only their own bookings.
-- 3. Nobody can write from the browser. All writes go through the database
--    functions, and only the server's secret key (service_role) may run them.

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

do $$
declare
  t text;
begin
  foreach t in array array[
    'cities', 'places', 'bus_stops', 'bus_operators', 'bus_routes', 'bus_trips',
    'seat_layouts', 'layout_seats', 'movies', 'theatres', 'shows'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format(
      'create policy "Catalogue is public" on public.%I for select to anon, authenticated using (true)', t);
  end loop;
end;
$$;

-- RLS on with no policy means: no access except for the server's secret key.
alter table public.seat_holds enable row level security;
alter table public.seat_claims enable row level security;
alter table public.booking_intents enable row level security;

alter table public.bookings enable row level security;
alter table public.booking_seats enable row level security;
grant select on public.bookings, public.booking_seats to authenticated;

create policy "Users read their own bookings" on public.bookings
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users read seats of their own bookings" on public.booking_seats
  for select to authenticated
  using (exists (
    select 1 from public.bookings b
    where b.id = booking_id and b.user_id = (select auth.uid())
  ));
