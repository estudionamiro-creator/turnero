-- =============================================================================
-- HoraLibre! - Esquema completo de base de datos para Supabase (PostgreSQL)
-- =============================================================================
-- Como usar este archivo:
--   1) Crea un proyecto nuevo en https://supabase.com (plan Free).
--   2) Anda a "SQL Editor" > "New query", pega TODO este archivo y ejecutalo.
--   3) Listo: tablas, RLS, funciones RPC y (opcionalmente) el cron de vencimiento
--      de senas quedan configurados.
--
-- Filosofia de seguridad de este esquema:
--   - No hay backend propio. Todo corre en Postgres/Supabase.
--   - Los pacientes (usuarios anonimos) NUNCA leen ni escriben la tabla
--     `appointments` directamente: siempre pasan por funciones RPC
--     SECURITY DEFINER, que validan todo del lado del servidor (Postgres).
--   - Los profesionales autenticados si pueden leer/escribir sus propios
--     turnos directamente (protegido por RLS), para armar su calendario.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0) Extensiones
-- -----------------------------------------------------------------------------
create extension if not exists "pgcrypto"; -- gen_random_uuid()
-- create extension if not exists "pg_cron"; -- ver seccion final del archivo

-- -----------------------------------------------------------------------------
-- 1) Tipos enum
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'modality_type') then
    create type modality_type as enum ('presencial', 'online', 'ambas');
  end if;

  if not exists (select 1 from pg_type where typname = 'appointment_status') then
    create type appointment_status as enum ('reservado', 'atendido', 'cancelado', 'reprogramado');
  end if;

  if not exists (select 1 from pg_type where typname = 'payment_status_type') then
    create type payment_status_type as enum ('no_aplica', 'pendiente', 'pagado', 'vencido');
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 2) Tablas
-- -----------------------------------------------------------------------------

create table if not exists public.professionals (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid unique references auth.users (id) on delete cascade,
  slug                   text unique not null,
  name                   text not null,
  specialty              text not null,
  photo_url              text,
  modality               modality_type not null default 'presencial',
  address                text,
  whatsapp               text,
  instagram              text,
  price                  numeric,
  deposit_percent        numeric not null default 50,
  deposit_alias          text,
  deposit_window_hours   integer not null default 12,
  slot_duration_minutes  integer not null default 30,
  form_email             boolean not null default false,
  form_obra_social       boolean not null default false,
  form_motivo            boolean not null default false,
  form_orden             boolean not null default false,
  form_dni               boolean not null default true,
  custom_field_label     text,
  mp_connected           boolean not null default false,
  created_at             timestamptz not null default now(),
  constraint slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint deposit_percent_range check (deposit_percent >= 0 and deposit_percent <= 100),
  constraint deposit_window_positive check (deposit_window_hours > 0),
  constraint slot_duration_positive check (slot_duration_minutes > 0)
);

comment on table public.professionals is 'Un profesional/consultorio de HoraLibre!, dueno de una pagina publica /[slug].';

create table if not exists public.weekly_availability (
  id               uuid primary key default gen_random_uuid(),
  professional_id  uuid not null references public.professionals (id) on delete cascade,
  day_of_week      integer not null check (day_of_week between 0 and 6), -- 0=domingo .. 6=sabado
  start_time       time not null,
  end_time         time not null,
  created_at       timestamptz not null default now(),
  constraint time_order check (end_time > start_time)
);

comment on table public.weekly_availability is 'Bloques horarios recurrentes de atencion por dia de la semana. Puede haber varios bloques por dia.';

create table if not exists public.schedule_exceptions (
  id               uuid primary key default gen_random_uuid(),
  professional_id  uuid not null references public.professionals (id) on delete cascade,
  date             date not null,
  is_blocked       boolean not null default true,
  created_at       timestamptz not null default now(),
  constraint schedule_exceptions_unique unique (professional_id, date)
);

comment on table public.schedule_exceptions is 'Excepciones puntuales a la disponibilidad semanal: feriados, vacaciones, etc.';

create table if not exists public.appointments (
  id                uuid primary key default gen_random_uuid(),
  professional_id   uuid not null references public.professionals (id) on delete cascade,
  patient_name      text not null,
  patient_phone     text not null,
  patient_email     text,
  patient_dni       text,
  obra_social       text,
  numero_orden      text,
  motivo            text,
  custom_field_value text,
  is_particular     boolean not null default true,
  start_at          timestamptz not null,
  end_at            timestamptz not null,
  status            appointment_status not null default 'reservado',
  payment_status    payment_status_type not null default 'no_aplica',
  code              text not null unique,
  hold_expires_at   timestamptz,
  is_urgent         boolean not null default false,
  created_at        timestamptz not null default now(),
  constraint appointment_time_order check (end_at > start_at),
  constraint code_format check (code ~ '^[A-Z0-9]{6}$')
);

-- Por si esta migracion corre sobre una base ya existente (creada antes de
-- que existieran estas columnas): las agrega si todavia no estan.
alter table public.appointments add column if not exists is_urgent boolean not null default false;
alter table public.appointments add column if not exists patient_dni text;
alter table public.appointments add column if not exists custom_field_value text;
alter table public.professionals add column if not exists form_dni boolean not null default true;
alter table public.professionals add column if not exists custom_field_label text;
alter table public.professionals add column if not exists mp_connected boolean not null default false;

-- Aprobacion manual de profesionales: quien se registra en /signup queda
-- "pendiente" hasta que vos lo apruebes desde /admin. Mientras esta
-- pendiente (o si lo rechazas), su pagina publica no se muestra y no puede
-- reservarse ni cargar disponibilidad para el.
alter table public.professionals add column if not exists status text not null default 'pendiente';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'professionals_status_check'
  ) then
    alter table public.professionals
      add constraint professionals_status_check check (status in ('pendiente', 'aprobado', 'rechazado'));
  end if;
end $$;

-- "Se le perdona" el paso de aprobacion a cualquier profesional que ya
-- existiera ANTES de esta migracion (ya estaba andando en produccion, no
-- tiene sentido bloquearlo ahora). El corte es una fecha fija: si volves a
-- correr este archivo mas adelante, un profesional pendiente NUEVO (creado
-- despues de esa fecha) no se va a auto-aprobar por accidente.
update public.professionals
set status = 'aprobado'
where status = 'pendiente'
  and created_at < '2026-08-25T19:24:01Z';

-- Credenciales de Mercado Pago por profesional. Se guarda el access_token
-- (secreto) para poder crear preferencias de pago y consultar pagos server-
-- side (Route Handlers de Next.js, nunca desde el navegador). Es una tabla
-- APARTE de `professionals` a proposito: `professionals` tiene lectura
-- publica (la pagina del consultorio la necesita), y esta tabla NO debe
-- tener NUNCA una politica de lectura publica.
create table if not exists public.professional_payment_credentials (
  professional_id  uuid primary key references public.professionals (id) on delete cascade,
  mp_access_token  text not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.professional_payment_credentials is 'Credenciales de pago (Mercado Pago) por profesional. Sin lectura publica: solo el dueno (RLS) y las Route Handlers via service_role.';

alter table public.professional_payment_credentials enable row level security;

drop policy if exists "payment_credentials_all_own" on public.professional_payment_credentials;
create policy "payment_credentials_all_own"
  on public.professional_payment_credentials for all
  using (
    exists (
      select 1 from public.professionals p
      where p.id = professional_payment_credentials.professional_id
        and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.professionals p
      where p.id = professional_payment_credentials.professional_id
        and p.user_id = auth.uid()
    )
  );

comment on table public.appointments is 'Turnos. El acceso publico (pacientes) es siempre via funciones RPC SECURITY DEFINER, nunca directo.';

-- Evita doble reserva del mismo profesional a la misma hora exacta.
create unique index if not exists appointments_prof_start_unique
  on public.appointments (professional_id, start_at)
  where status in ('reservado', 'reprogramado');

create index if not exists appointments_professional_idx on public.appointments (professional_id, start_at);
create index if not exists appointments_code_idx on public.appointments (code);
create index if not exists weekly_availability_professional_idx on public.weekly_availability (professional_id, day_of_week);
create index if not exists schedule_exceptions_professional_idx on public.schedule_exceptions (professional_id, date);

-- Ficha de paciente: notas propias del profesional sobre un paciente
-- (identificado por telefono), para saber si es nuevo o habitual y guardar
-- observaciones. Se completa/actualiza a mano desde /dashboard/pacientes;
-- el conteo de "nuevo" vs "habitual" en si se calcula a partir de la
-- cantidad de turnos en `appointments`, no hace falta guardarlo aca.
create table if not exists public.patients (
  id               uuid primary key default gen_random_uuid(),
  professional_id  uuid not null references public.professionals (id) on delete cascade,
  phone            text not null,
  name             text,
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint patients_professional_phone_unique unique (professional_id, phone)
);

comment on table public.patients is 'Ficha de paciente por profesional (notas, no clinicas obligatorias). El historial de turnos vive en appointments.';

create index if not exists patients_professional_idx on public.patients (professional_id);

alter table public.patients enable row level security;

drop policy if exists "patients_all_own" on public.patients;
create policy "patients_all_own"
  on public.patients for all
  using (
    exists (
      select 1 from public.professionals p
      where p.id = patients.professional_id
        and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.professionals p
      where p.id = patients.professional_id
        and p.user_id = auth.uid()
    )
  );

-- -----------------------------------------------------------------------------
-- 3) Row Level Security
-- -----------------------------------------------------------------------------

alter table public.professionals enable row level security;
alter table public.weekly_availability enable row level security;
alter table public.schedule_exceptions enable row level security;
alter table public.appointments enable row level security;

-- professionals: lectura publica (para la pagina /[slug]), escritura solo el dueno.
drop policy if exists "professionals_select_public" on public.professionals;
create policy "professionals_select_public"
  on public.professionals for select
  using (true);

drop policy if exists "professionals_insert_own" on public.professionals;
create policy "professionals_insert_own"
  on public.professionals for insert
  with check (auth.uid() = user_id);

drop policy if exists "professionals_update_own" on public.professionals;
create policy "professionals_update_own"
  on public.professionals for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "professionals_delete_own" on public.professionals;
create policy "professionals_delete_own"
  on public.professionals for delete
  using (auth.uid() = user_id);

-- weekly_availability: lectura publica, escritura solo el dueno del professional_id.
drop policy if exists "weekly_availability_select_public" on public.weekly_availability;
create policy "weekly_availability_select_public"
  on public.weekly_availability for select
  using (true);

drop policy if exists "weekly_availability_write_own" on public.weekly_availability;
create policy "weekly_availability_write_own"
  on public.weekly_availability for all
  using (
    exists (
      select 1 from public.professionals p
      where p.id = weekly_availability.professional_id
        and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.professionals p
      where p.id = weekly_availability.professional_id
        and p.user_id = auth.uid()
    )
  );

-- schedule_exceptions: lectura publica, escritura solo el dueno del professional_id.
drop policy if exists "schedule_exceptions_select_public" on public.schedule_exceptions;
create policy "schedule_exceptions_select_public"
  on public.schedule_exceptions for select
  using (true);

drop policy if exists "schedule_exceptions_write_own" on public.schedule_exceptions;
create policy "schedule_exceptions_write_own"
  on public.schedule_exceptions for all
  using (
    exists (
      select 1 from public.professionals p
      where p.id = schedule_exceptions.professional_id
        and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.professionals p
      where p.id = schedule_exceptions.professional_id
        and p.user_id = auth.uid()
    )
  );

-- appointments: SIN acceso publico. Solo el profesional dueno puede
-- leer/escribir directamente sus propios turnos (para armar su calendario).
-- Los pacientes (anon) solo acceden via las funciones RPC de mas abajo.
drop policy if exists "appointments_select_own" on public.appointments;
create policy "appointments_select_own"
  on public.appointments for select
  using (
    exists (
      select 1 from public.professionals p
      where p.id = appointments.professional_id
        and p.user_id = auth.uid()
    )
  );

drop policy if exists "appointments_insert_own" on public.appointments;
create policy "appointments_insert_own"
  on public.appointments for insert
  with check (
    exists (
      select 1 from public.professionals p
      where p.id = appointments.professional_id
        and p.user_id = auth.uid()
    )
  );

drop policy if exists "appointments_update_own" on public.appointments;
create policy "appointments_update_own"
  on public.appointments for update
  using (
    exists (
      select 1 from public.professionals p
      where p.id = appointments.professional_id
        and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.professionals p
      where p.id = appointments.professional_id
        and p.user_id = auth.uid()
    )
  );

-- No se define policy de delete: cancelar se hace con status = 'cancelado',
-- nunca borrando filas (asi se conserva el historial).

-- -----------------------------------------------------------------------------
-- 4) Funciones auxiliares
-- -----------------------------------------------------------------------------

-- Genera un codigo de 6 caracteres en mayusculas, sin caracteres ambiguos
-- (se excluyen 0, O, 1, I).
create or replace function public._generate_appointment_code()
returns text
language plpgsql
as $$
declare
  chars text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  result text := '';
  i int;
begin
  for i in 1..6 loop
    result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
  end loop;
  return result;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5) Funciones RPC publicas (SECURITY DEFINER)
-- -----------------------------------------------------------------------------
-- Todas fijan search_path explicito por seguridad (buena practica recomendada
-- por Supabase para funciones SECURITY DEFINER).

-- -----------------------------------------------------------------------------
-- get_public_availability: horarios libres de los proximos N dias.
-- -----------------------------------------------------------------------------
create or replace function public.get_public_availability(
  p_professional_id uuid,
  p_from_date date default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  p_days int default 14
)
returns table (slot_start timestamptz, slot_end timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slot_minutes int;
  v_status       text;
begin
  select slot_duration_minutes, status into v_slot_minutes, v_status
  from public.professionals
  where id = p_professional_id;

  if v_slot_minutes is null then
    return; -- profesional inexistente: no hay horarios
  end if;

  if v_status is distinct from 'aprobado' then
    return; -- profesional pendiente o rechazado: no se muestra disponibilidad
  end if;

  return query
  with days as (
    select (p_from_date + i)::date as d
    from generate_series(0, greatest(p_days, 1) - 1) as i
  ),
  blocked as (
    select se.date
    from public.schedule_exceptions se
    where se.professional_id = p_professional_id
      and se.is_blocked = true
  ),
  candidate_slots as (
    select
      ((d.d + wa.start_time) at time zone 'America/Argentina/Buenos_Aires')
        + (gs.n * (v_slot_minutes || ' minutes')::interval) as s_start
    from days d
    join public.weekly_availability wa
      on wa.professional_id = p_professional_id
      and wa.day_of_week = extract(dow from d.d)::int
    cross join lateral generate_series(
      0,
      floor(extract(epoch from (wa.end_time - wa.start_time)) / 60 / v_slot_minutes)::int - 1
    ) as gs(n)
    where d.d not in (select blocked.date from blocked)
  )
  select
    cs.s_start as slot_start,
    cs.s_start + (v_slot_minutes || ' minutes')::interval as slot_end
  from candidate_slots cs
  where cs.s_start > now()
    and not exists (
      select 1
      from public.appointments a
      where a.professional_id = p_professional_id
        and a.status in ('reservado', 'reprogramado')
        and a.start_at < cs.s_start + (v_slot_minutes || ' minutes')::interval
        and a.end_at > cs.s_start
    )
  order by cs.s_start;
end;
$$;

revoke all on function public.get_public_availability(uuid, date, int) from public;
grant execute on function public.get_public_availability(uuid, date, int) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- book_appointment: reserva un turno para un paciente (uso publico/anonimo).
-- -----------------------------------------------------------------------------
-- Se dropea primero: al agregar parametros nuevos, "create or replace" con una
-- firma distinta crearia una funcion sobrecargada en vez de reemplazar esta.
drop function if exists public.book_appointment(uuid, timestamptz, text, text, text, text, text, text, boolean);

create or replace function public.book_appointment(
  p_professional_id uuid,
  p_start_at timestamptz,
  p_patient_name text,
  p_patient_phone text,
  p_patient_email text default null,
  p_obra_social text default null,
  p_numero_orden text default null,
  p_motivo text default null,
  p_is_particular boolean default true,
  p_patient_dni text default null,
  p_custom_field_value text default null
)
returns public.appointments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_professional      public.professionals%rowtype;
  v_end_at             timestamptz;
  v_day_of_week        int;
  v_local_date         date;
  v_within_availability boolean;
  v_is_blocked         boolean;
  v_overlaps           boolean;
  v_code               text;
  v_attempt            int := 0;
  v_appointment        public.appointments%rowtype;
  v_payment_status     payment_status_type;
  v_hold_expires_at    timestamptz;
begin
  if coalesce(btrim(p_patient_name), '') = '' then
    raise exception 'El nombre del paciente es obligatorio.';
  end if;
  if coalesce(btrim(p_patient_phone), '') = '' then
    raise exception 'El telefono del paciente es obligatorio.';
  end if;
  if p_start_at is null or p_start_at <= now() then
    raise exception 'El horario elegido no es valido.';
  end if;

  select * into v_professional
  from public.professionals
  where id = p_professional_id;

  if v_professional.id is null then
    raise exception 'El profesional no existe.';
  end if;

  if v_professional.status is distinct from 'aprobado' then
    raise exception 'Este consultorio todavia no esta habilitado para recibir turnos.';
  end if;

  v_end_at := p_start_at + (v_professional.slot_duration_minutes || ' minutes')::interval;
  v_local_date := (p_start_at at time zone 'America/Argentina/Buenos_Aires')::date;
  v_day_of_week := extract(dow from v_local_date)::int;

  -- El dia no debe estar bloqueado por una excepcion.
  select exists (
    select 1 from public.schedule_exceptions se
    where se.professional_id = p_professional_id
      and se.date = v_local_date
      and se.is_blocked = true
  ) into v_is_blocked;

  if v_is_blocked then
    raise exception 'Ese dia no esta disponible.';
  end if;

  -- El horario debe caer dentro de algun bloque de disponibilidad semanal.
  select exists (
    select 1 from public.weekly_availability wa
    where wa.professional_id = p_professional_id
      and wa.day_of_week = v_day_of_week
      and (v_local_date + wa.start_time) at time zone 'America/Argentina/Buenos_Aires' <= p_start_at
      and (v_local_date + wa.end_time) at time zone 'America/Argentina/Buenos_Aires' >= v_end_at
  ) into v_within_availability;

  if not v_within_availability then
    raise exception 'Ese horario no esta disponible.';
  end if;

  -- No debe superponerse con otro turno activo.
  select exists (
    select 1 from public.appointments a
    where a.professional_id = p_professional_id
      and a.status in ('reservado', 'reprogramado')
      and a.start_at < v_end_at
      and a.end_at > p_start_at
  ) into v_overlaps;

  if v_overlaps then
    raise exception 'Ese horario no esta disponible.';
  end if;

  -- Sena: solo si es particular y el profesional tiene alias de sena cargado.
  if p_is_particular and v_professional.deposit_alias is not null then
    v_payment_status := 'pendiente';
    v_hold_expires_at := now() + (v_professional.deposit_window_hours || ' hours')::interval;
  else
    v_payment_status := 'no_aplica';
    v_hold_expires_at := null;
  end if;

  -- Genera un codigo unico, reintentando ante colisiones.
  loop
    v_attempt := v_attempt + 1;
    v_code := public._generate_appointment_code();

    begin
      insert into public.appointments (
        professional_id, patient_name, patient_phone, patient_email, patient_dni,
        obra_social, numero_orden, motivo, custom_field_value, is_particular,
        start_at, end_at, status, payment_status, code, hold_expires_at
      ) values (
        p_professional_id, btrim(p_patient_name), btrim(p_patient_phone), nullif(btrim(p_patient_email), ''),
        nullif(btrim(p_patient_dni), ''),
        nullif(btrim(p_obra_social), ''), nullif(btrim(p_numero_orden), ''), nullif(btrim(p_motivo), ''),
        nullif(btrim(p_custom_field_value), ''), p_is_particular,
        p_start_at, v_end_at, 'reservado', v_payment_status, v_code, v_hold_expires_at
      )
      returning * into v_appointment;

      exit; -- insercion exitosa
    exception
      when unique_violation then
        if v_attempt >= 10 then
          raise exception 'No pudimos generar un codigo de turno. Intenta de nuevo.';
        end if;
        -- si la colision fue por (professional_id, start_at), el horario ya no esta libre
        if exists (
          select 1 from public.appointments a
          where a.professional_id = p_professional_id
            and a.status in ('reservado', 'reprogramado')
            and a.start_at < v_end_at
            and a.end_at > p_start_at
        ) then
          raise exception 'Ese horario no esta disponible.';
        end if;
        -- si no, fue colision de codigo: reintentar con uno nuevo
    end;
  end loop;

  return v_appointment;
end;
$$;

revoke all on function public.book_appointment(uuid, timestamptz, text, text, text, text, text, text, boolean, text, text) from public;
grant execute on function public.book_appointment(uuid, timestamptz, text, text, text, text, text, text, boolean, text, text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- create_manual_appointment: el PROFESIONAL carga un turno el mismo desde su
-- panel (ej: alguien que llama por telefono, o un caso urgente que quiere
-- meter en su agenda). A diferencia de book_appointment, no valida contra la
-- disponibilidad semanal ni contra dias bloqueados (el profesional puede
-- forzar un horario si asi lo necesita), pero SI valida que no se pise con
-- otro turno activo. El profesional_id se toma de auth.uid(), nunca del
-- parametro del cliente, para que nadie pueda cargar turnos en la agenda de
-- otro profesional.
-- -----------------------------------------------------------------------------
-- Se dropea primero por si esta version anterior (10 parametros, sin DNI ni
-- campo personalizado) ya existe en tu base.
drop function if exists public.create_manual_appointment(timestamptz, text, text, text, text, text, text, boolean, boolean, timestamptz);

create or replace function public.create_manual_appointment(
  p_start_at timestamptz,
  p_patient_name text,
  p_patient_phone text,
  p_patient_email text default null,
  p_obra_social text default null,
  p_numero_orden text default null,
  p_motivo text default null,
  p_is_particular boolean default true,
  p_is_urgent boolean default false,
  p_end_at timestamptz default null,
  p_patient_dni text default null,
  p_custom_field_value text default null
)
returns public.appointments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_professional  public.professionals%rowtype;
  v_end_at        timestamptz;
  v_overlaps      boolean;
  v_code          text;
  v_attempt       int := 0;
  v_appointment   public.appointments%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesion.';
  end if;

  select * into v_professional
  from public.professionals
  where user_id = auth.uid();

  if v_professional.id is null then
    raise exception 'No encontramos tu perfil de profesional.';
  end if;

  if coalesce(btrim(p_patient_name), '') = '' then
    raise exception 'El nombre del paciente es obligatorio.';
  end if;
  if coalesce(btrim(p_patient_phone), '') = '' then
    raise exception 'El telefono del paciente es obligatorio.';
  end if;
  if p_start_at is null then
    raise exception 'El horario es obligatorio.';
  end if;

  v_end_at := coalesce(p_end_at, p_start_at + (v_professional.slot_duration_minutes || ' minutes')::interval);
  if v_end_at <= p_start_at then
    raise exception 'El horario de fin debe ser posterior al de inicio.';
  end if;

  -- No debe superponerse con otro turno activo del mismo profesional.
  select exists (
    select 1 from public.appointments a
    where a.professional_id = v_professional.id
      and a.status in ('reservado', 'reprogramado')
      and a.start_at < v_end_at
      and a.end_at > p_start_at
  ) into v_overlaps;

  if v_overlaps then
    raise exception 'Ya tenes otro turno cargado en ese horario.';
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_code := public._generate_appointment_code();

    begin
      insert into public.appointments (
        professional_id, patient_name, patient_phone, patient_email, patient_dni,
        obra_social, numero_orden, motivo, custom_field_value, is_particular,
        start_at, end_at, status, payment_status, code, is_urgent
      ) values (
        v_professional.id, btrim(p_patient_name), btrim(p_patient_phone), nullif(btrim(p_patient_email), ''),
        nullif(btrim(p_patient_dni), ''),
        nullif(btrim(p_obra_social), ''), nullif(btrim(p_numero_orden), ''), nullif(btrim(p_motivo), ''),
        nullif(btrim(p_custom_field_value), ''),
        coalesce(p_is_particular, true), p_start_at, v_end_at, 'reservado', 'no_aplica', v_code,
        coalesce(p_is_urgent, false)
      )
      returning * into v_appointment;

      exit; -- insercion exitosa
    exception
      when unique_violation then
        if v_attempt >= 10 then
          raise exception 'No pudimos generar un codigo de turno. Intenta de nuevo.';
        end if;
        if exists (
          select 1 from public.appointments a
          where a.professional_id = v_professional.id
            and a.status in ('reservado', 'reprogramado')
            and a.start_at < v_end_at
            and a.end_at > p_start_at
        ) then
          raise exception 'Ya tenes otro turno cargado en ese horario.';
        end if;
        -- si no, fue colision de codigo: reintentar con uno nuevo
    end;
  end loop;

  return v_appointment;
end;
$$;

revoke all on function public.create_manual_appointment(timestamptz, text, text, text, text, text, text, boolean, boolean, timestamptz, text, text) from public;
grant execute on function public.create_manual_appointment(timestamptz, text, text, text, text, text, text, boolean, boolean, timestamptz, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- get_appointment_by_code: consulta publica de "Mis turnos".
-- Aplica expiracion perezosa de la sena si corresponde.
-- -----------------------------------------------------------------------------
-- Se dropea primero: cambiar las columnas de "returns table" no se puede
-- hacer con "create or replace" solo, hace falta borrar la version anterior.
drop function if exists public.get_appointment_by_code(text);

create or replace function public.get_appointment_by_code(p_code text)
returns table (
  id                    uuid,
  professional_id       uuid,
  patient_name          text,
  patient_phone         text,
  patient_email         text,
  patient_dni           text,
  obra_social           text,
  numero_orden          text,
  motivo                text,
  custom_field_value    text,
  is_particular         boolean,
  start_at              timestamptz,
  end_at                timestamptz,
  status                appointment_status,
  payment_status        payment_status_type,
  code                  text,
  hold_expires_at       timestamptz,
  created_at            timestamptz,
  professional_name     text,
  professional_slug     text,
  professional_whatsapp text,
  professional_address  text,
  professional_instagram text,
  professional_custom_field_label text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(btrim(p_code));
begin
  -- Expiracion perezosa: si vencio la ventana de pago, se cancela antes de devolverlo.
  update public.appointments a
  set status = 'cancelado',
      payment_status = 'vencido'
  where a.code = v_code
    and a.status in ('reservado', 'reprogramado')
    and a.payment_status = 'pendiente'
    and a.hold_expires_at is not null
    and a.hold_expires_at < now();

  return query
  select
    a.id, a.professional_id, a.patient_name, a.patient_phone, a.patient_email, a.patient_dni,
    a.obra_social, a.numero_orden, a.motivo, a.custom_field_value, a.is_particular,
    a.start_at, a.end_at, a.status, a.payment_status, a.code, a.hold_expires_at, a.created_at,
    p.name, p.slug, p.whatsapp, p.address, p.instagram, p.custom_field_label
  from public.appointments a
  join public.professionals p on p.id = a.professional_id
  where a.code = v_code;
end;
$$;

revoke all on function public.get_appointment_by_code(text) from public;
grant execute on function public.get_appointment_by_code(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- cancel_appointment_by_code: cancela un turno (uso publico, con codigo).
-- -----------------------------------------------------------------------------
create or replace function public.cancel_appointment_by_code(p_code text)
returns public.appointments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(btrim(p_code));
  v_appointment public.appointments%rowtype;
begin
  update public.appointments
  set status = 'cancelado'
  where code = v_code
    and status in ('reservado', 'reprogramado')
  returning * into v_appointment;

  if v_appointment.id is null then
    raise exception 'No encontramos un turno activo con ese codigo.';
  end if;

  return v_appointment;
end;
$$;

revoke all on function public.cancel_appointment_by_code(text) from public;
grant execute on function public.cancel_appointment_by_code(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- reschedule_appointment_by_code: reprograma un turno (uso publico, con codigo).
-- -----------------------------------------------------------------------------
create or replace function public.reschedule_appointment_by_code(
  p_code text,
  p_new_start_at timestamptz
)
returns public.appointments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(btrim(p_code));
  v_current public.appointments%rowtype;
  v_professional public.professionals%rowtype;
  v_new_end_at timestamptz;
  v_day_of_week int;
  v_local_date date;
  v_within_availability boolean;
  v_is_blocked boolean;
  v_overlaps boolean;
  v_appointment public.appointments%rowtype;
begin
  select * into v_current from public.appointments where code = v_code;

  if v_current.id is null then
    raise exception 'No encontramos un turno con ese codigo.';
  end if;
  if v_current.status not in ('reservado', 'reprogramado') then
    raise exception 'Este turno ya no se puede reprogramar.';
  end if;
  if p_new_start_at is null or p_new_start_at <= now() then
    raise exception 'El horario elegido no es valido.';
  end if;

  select * into v_professional from public.professionals where id = v_current.professional_id;

  v_new_end_at := p_new_start_at + (v_professional.slot_duration_minutes || ' minutes')::interval;
  v_local_date := (p_new_start_at at time zone 'America/Argentina/Buenos_Aires')::date;
  v_day_of_week := extract(dow from v_local_date)::int;

  select exists (
    select 1 from public.schedule_exceptions se
    where se.professional_id = v_current.professional_id
      and se.date = v_local_date
      and se.is_blocked = true
  ) into v_is_blocked;

  if v_is_blocked then
    raise exception 'Ese dia no esta disponible.';
  end if;

  select exists (
    select 1 from public.weekly_availability wa
    where wa.professional_id = v_current.professional_id
      and wa.day_of_week = v_day_of_week
      and (v_local_date + wa.start_time) at time zone 'America/Argentina/Buenos_Aires' <= p_new_start_at
      and (v_local_date + wa.end_time) at time zone 'America/Argentina/Buenos_Aires' >= v_new_end_at
  ) into v_within_availability;

  if not v_within_availability then
    raise exception 'Ese horario no esta disponible.';
  end if;

  select exists (
    select 1 from public.appointments a
    where a.professional_id = v_current.professional_id
      and a.id <> v_current.id
      and a.status in ('reservado', 'reprogramado')
      and a.start_at < v_new_end_at
      and a.end_at > p_new_start_at
  ) into v_overlaps;

  if v_overlaps then
    raise exception 'Ese horario no esta disponible.';
  end if;

  update public.appointments
  set start_at = p_new_start_at,
      end_at = v_new_end_at,
      status = 'reprogramado'
  where id = v_current.id
  returning * into v_appointment;

  return v_appointment;
end;
$$;

revoke all on function public.reschedule_appointment_by_code(text, timestamptz) from public;
grant execute on function public.reschedule_appointment_by_code(text, timestamptz) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6) Vencimiento automatico de senas pendientes (pg_cron)
-- -----------------------------------------------------------------------------
-- La expiracion "perezosa" dentro de get_appointment_by_code ya cubre el caso
-- principal: en cuanto el paciente (o el profesional) vuelve a consultar el
-- turno, si vencio la ventana de pago se cancela automaticamente ahi mismo.
--
-- Si tu plan de Supabase tiene disponible la extension pg_cron (Dashboard >
-- Database > Extensions > pg_cron), descomenta las siguientes lineas para que,
-- ademas, un job corra cada 10 minutos y libere turnos vencidos aunque nadie
-- los haya consultado:
--
-- create extension if not exists pg_cron;
--
-- select cron.schedule(
--   'horalibre-expirar-senas',
--   '*/10 * * * *',
--   $$
--     update public.appointments
--     set status = 'cancelado', payment_status = 'vencido'
--     where status in ('reservado', 'reprogramado')
--       and payment_status = 'pendiente'
--       and hold_expires_at is not null
--       and hold_expires_at < now();
--   $$
-- );
--
-- Si pg_cron no esta disponible en tu plan, otra alternativa gratuita es crear
-- una Supabase Edge Function con el mismo UPDATE y programarla desde el
-- Dashboard (Edge Functions > Cron), tambien cada 5-10 minutos. Repetimos: no
-- es indispensable, porque la expiracion perezosa ya resuelve el caso de uso
-- real (nadie ve un turno vencido como si siguiera reservado).

-- =============================================================================
-- Fin del esquema.
-- =============================================================================
