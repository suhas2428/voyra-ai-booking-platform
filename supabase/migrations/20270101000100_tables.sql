-- VOYRA AI: tables, constraints and indexes.
-- Money is stored in whole rupees (integer) so there is never a rounding error.
-- Every time is a timestamptz; the app shows it in Asia/Kolkata.

create type public.booking_kind as enum ('bus', 'movie', 'ride');
create type public.booking_status as enum ('confirmed', 'cancelled');
create type public.claim_state as enum ('held', 'booked');
create type public.intent_action as enum ('book', 'cancel');

------------------------------------------------------------------- catalogue

create table public.cities (
  id text primary key,
  name text not null,
  name_ta text not null,
  state text not null,
  aliases text[] not null default '{}',
  lat double precision not null,
  lng double precision not null
);

-- Landmarks inside a city: pickup and drop points for bike rides.
create table public.places (
  id text primary key,
  city_id text not null references public.cities (id) on delete cascade,
  name text not null,
  aliases text[] not null default '{}',
  lat double precision not null,
  lng double precision not null
);

-- Boarding and dropping points. offset_min is added to the departure time
-- (when boarding) or the arrival time (when dropping).
create table public.bus_stops (
  id text primary key,
  city_id text not null references public.cities (id) on delete cascade,
  name text not null,
  landmark text not null,
  offset_min integer not null check (offset_min between 0 and 120)
);

create table public.bus_operators (
  id text primary key,
  name text not null,
  rating numeric(2, 1) not null check (rating between 1 and 5)
);

create table public.bus_routes (
  id text primary key,
  from_city_id text not null references public.cities (id) on delete cascade,
  to_city_id text not null references public.cities (id) on delete cascade,
  distance_km integer not null check (distance_km > 0),
  duration_min integer not null check (duration_min > 0),
  is_popular boolean not null default false,
  check (from_city_id <> to_city_id),
  unique (from_city_id, to_city_id)
);

create table public.seat_layouts (
  id text primary key,
  name text not null,
  kind public.booking_kind not null check (kind in ('bus', 'movie'))
);

-- One row per seat of a layout. The price of a seat on a trip or show is
-- base fare x price_factor, so no seat price is ever taken from the browser.
create table public.layout_seats (
  layout_id text not null references public.seat_layouts (id) on delete cascade,
  seat_no text not null,
  deck text not null check (deck in ('lower', 'upper', 'hall')),
  row_no integer not null,
  col_no integer not null,
  category text not null,
  price_factor numeric(4, 2) not null check (price_factor > 0),
  primary key (layout_id, seat_no),
  unique (layout_id, deck, row_no, col_no)
);

create table public.bus_trips (
  id uuid primary key,
  route_id text not null references public.bus_routes (id) on delete cascade,
  operator_id text not null references public.bus_operators (id) on delete cascade,
  layout_id text not null references public.seat_layouts (id),
  bus_type text not null,
  is_ac boolean not null,
  is_sleeper boolean not null,
  amenities text[] not null default '{}',
  departs_at timestamptz not null,
  arrives_at timestamptz not null,
  base_fare_inr integer not null check (base_fare_inr > 0),
  check (arrives_at > departs_at)
);
create index bus_trips_route_departure on public.bus_trips (route_id, departs_at);
create index bus_trips_departure on public.bus_trips (departs_at);

create table public.movies (
  id text primary key,
  title text not null,
  title_ta text not null,
  language text not null,
  genres text[] not null,
  runtime_min integer not null check (runtime_min > 0),
  certificate text not null,
  synopsis text not null,
  poster_path text not null,
  sort_order integer not null default 0
);

create table public.theatres (
  id text primary key,
  city_id text not null references public.cities (id) on delete cascade,
  name text not null,
  area text not null,
  features text[] not null default '{}'
);

create table public.shows (
  id uuid primary key,
  movie_id text not null references public.movies (id) on delete cascade,
  theatre_id text not null references public.theatres (id) on delete cascade,
  layout_id text not null references public.seat_layouts (id),
  screen_name text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  base_price_inr integer not null check (base_price_inr > 0),
  check (ends_at > starts_at)
);
create index shows_movie_start on public.shows (movie_id, starts_at);
create index shows_theatre_start on public.shows (theatre_id, starts_at);

-------------------------------------------------------------------- bookings

-- holder_id is a random id kept in an httpOnly cookie, so a guest can hold
-- seats before logging in. One holder has at most one active hold.
create table public.seat_holds (
  id uuid primary key default gen_random_uuid(),
  holder_id uuid not null unique,
  trip_id uuid references public.bus_trips (id) on delete cascade,
  show_id uuid references public.shows (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(trip_id, show_id) = 1)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind public.booking_kind not null,
  status public.booking_status not null default 'confirmed',
  -- Nullable: the ticket keeps its own snapshot in "summary", so old trips can
  -- be cleaned up without losing the user's booking history.
  trip_id uuid references public.bus_trips (id) on delete set null,
  show_id uuid references public.shows (id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  total_inr integer not null check (total_inr >= 0),
  refund_inr integer check (refund_inr between 0 and total_inr),
  summary jsonb not null,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  check ((status = 'cancelled') = (cancelled_at is not null))
);
create index bookings_user on public.bookings (user_id, starts_at desc);

create table public.booking_seats (
  booking_id uuid not null references public.bookings (id) on delete cascade,
  seat_no text not null,
  price_inr integer not null check (price_inr > 0),
  passenger_name text,
  passenger_age integer check (passenger_age between 1 and 120),
  passenger_gender text check (passenger_gender in ('female', 'male', 'other')),
  primary key (booking_id, seat_no)
);

-- The heart of the no-double-booking rule. A seat is taken when a row exists
-- here, and the two UNIQUE constraints allow only one row per seat.
--   held            -> hold_id is set
--   booked by a user -> booking_id is set
--   booked demo seat -> both are null (seeded occupancy)
create table public.seat_claims (
  id bigint generated always as identity primary key,
  trip_id uuid references public.bus_trips (id) on delete cascade,
  show_id uuid references public.shows (id) on delete cascade,
  seat_no text not null,
  state public.claim_state not null,
  hold_id uuid references public.seat_holds (id) on delete cascade,
  booking_id uuid references public.bookings (id) on delete cascade,
  check (num_nonnulls(trip_id, show_id) = 1),
  check ((state = 'held') = (hold_id is not null)),
  check (not (hold_id is not null and booking_id is not null)),
  constraint one_claim_per_trip_seat unique (trip_id, seat_no),
  constraint one_claim_per_show_seat unique (show_id, seat_no)
);
create index seat_claims_hold on public.seat_claims (hold_id) where hold_id is not null;
create index seat_claims_booking on public.seat_claims (booking_id) where booking_id is not null;

-- A prepared booking or cancellation waiting for the user's "yes".
-- Only the SHA-256 hash of the one-time token is stored.
create table public.booking_intents (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  action public.intent_action not null,
  kind public.booking_kind not null,
  hold_id uuid references public.seat_holds (id) on delete set null,
  -- book: set after confirmation. cancel: the booking to cancel.
  booking_id uuid references public.bookings (id) on delete cascade,
  amount_inr integer not null check (amount_inr >= 0),
  summary jsonb not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index booking_intents_user on public.booking_intents (user_id, action);
