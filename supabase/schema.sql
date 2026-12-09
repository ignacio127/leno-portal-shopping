-- =============================================================================
-- Pantalla de Retiro — esquema de la base (Supabase)
--
-- Crea las tablas, el trigger y las políticas de seguridad (RLS) listas para
-- usar. Correr UNA vez en el SQL Editor de un proyecto nuevo de Supabase,
-- DESPUÉS de crear el usuario del local (Authentication → Users → Add user).
--
-- Antes de correrlo: reemplazá USUARIO_DEL_LOCAL@ejemplo.com (abajo, en
-- "Staff") por el mail del usuario que va a usar el panel.
--
-- Quién puede qué, al terminar:
--   - Público (la TV, sin login): ve turno, nombre y estado de los pedidos de
--     las últimas 12 h y las promos activas. No puede escribir nada.
--   - Usuario del local (staff): ve todo y marca pedidos / edita promos.
--   - La función fudo-pedidos: escribe con la clave de servidor (no pasa por RLS).
--   - Cualquier otro usuario logueado: nada.
-- =============================================================================

begin;

-- ---------------------------------------------------------------- Tablas ---
create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  turno         text not null,
  nombre        text default '',
  item          text not null,
  estado        text not null default 'preparando',
  fudo_sale_id  text,
  created_at    timestamptz not null default now(),
  ts_listo      timestamptz,
  ts_retirado   timestamptz,
  listo_auto    boolean not null default false,
  constraint orders_estado_check check (estado in ('preparando','listo','retirado')),
  constraint orders_fudo_sale_id_unique unique (fudo_sale_id),
  constraint orders_largos check (
        char_length(turno) <= 20
    and char_length(coalesce(nombre,'')) <= 80
    and char_length(item) <= 1000)
);

create table if not exists public.promos (
  id           text primary key,
  precio       text default '',
  nombre       text not null,
  tag          text default '',
  descripcion  text default '',
  icon         text default 'burger',
  destacado    boolean default false,
  activo       boolean default true,
  image_url    text,
  full_image   boolean default false,
  created_at   timestamptz not null default now(),
  constraint promos_image_url_segura check (image_url is null
    or image_url ~ '^(https://|\./images/|images/)[^"''<>[:space:]\\`]*$'),
  constraint promos_id_formato check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  constraint promos_largos check (
        char_length(nombre) <= 80
    and char_length(coalesce(precio,'')) <= 30
    and char_length(coalesce(tag,'')) <= 40
    and char_length(coalesce(descripcion,'')) <= 300
    and char_length(coalesce(image_url,'')) <= 500)
);

-- ------------------------------------------------- Horarios del servidor ---
-- Las horas de "listo" y "retirado" las pone el servidor, no el reloj del
-- dispositivo (evita tiempos negativos por relojes desfasados).
create or replace function public.set_kds_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.ts_listo is distinct from old.ts_listo and new.ts_listo is not null then
    new.ts_listo := now();
  end if;
  if new.ts_retirado is distinct from old.ts_retirado and new.ts_retirado is not null then
    new.ts_retirado := now();
  end if;
  return new;
end $$;

drop trigger if exists trg_kds_timestamps on public.orders;
create trigger trg_kds_timestamps
  before update on public.orders
  for each row execute function public.set_kds_timestamps();

-- ----------------------------------------------------------------- Staff ---
create table if not exists public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.staff enable row level security;
revoke all on public.staff from anon, authenticated;

insert into public.staff (user_id)
select id from auth.users where email = 'USUARIO_DEL_LOCAL@ejemplo.com'
on conflict do nothing;

-- Las políticas consultan staff a través de esta función (staff está cerrada
-- a todos). Responde solo sí/no para el usuario actual. Vive en el esquema
-- "private", que Supabase no publica por la API.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.es_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff s where s.user_id = (select auth.uid()));
$$;
revoke all on function private.es_staff() from public, anon;
grant execute on function private.es_staff() to authenticated;

-- ------------------------------------------------------ Permisos y RLS ---
alter table public.orders enable row level security;
alter table public.promos enable row level security;

revoke all on public.orders, public.promos from anon;
grant select (id, turno, nombre, estado, created_at, ts_listo, ts_retirado)
  on public.orders to anon;
grant select on public.promos to anon;
grant select, insert, update, delete on public.orders, public.promos to authenticated;
revoke truncate, references, trigger on public.orders, public.promos from authenticated;

drop policy if exists orders_anon_lee_dia on public.orders;
create policy orders_anon_lee_dia on public.orders
  for select to anon
  using (created_at > now() - interval '12 hours');

drop policy if exists orders_staff on public.orders;
create policy orders_staff on public.orders
  for all to authenticated
  using ((select private.es_staff())) with check ((select private.es_staff()));

drop policy if exists promos_anon_lee_activas on public.promos;
create policy promos_anon_lee_activas on public.promos
  for select to anon
  using (activo is true);

drop policy if exists promos_staff on public.promos;
create policy promos_staff on public.promos
  for all to authenticated
  using ((select private.es_staff())) with check ((select private.es_staff()));

-- -------------------------------------------------------------- Realtime ---
-- La TV se entera al instante de los cambios de pedidos.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders') then
    execute 'alter publication supabase_realtime add table public.orders';
  end if;
end $$;

commit;

-- ----------------------------------------------------------- Verificación ---
-- Esperado: politicas = 4, staff = 1.
-- Si staff = 0, el mail de arriba no coincide con el usuario creado.
select
  (select count(*) from pg_policies where schemaname = 'public') as politicas,
  (select count(*) from public.staff) as staff;
