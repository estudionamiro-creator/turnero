// Helpers de fecha/hora en espanol, zona horaria Argentina (America/Argentina/Buenos_Aires).

export const TIMEZONE = "America/Argentina/Buenos_Aires";

export const DIAS_SEMANA = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miercoles",
  "Jueves",
  "Viernes",
  "Sabado",
];

export const DIAS_SEMANA_CORTO = ["Dom", "Lun", "Mar", "Mie", "Jue", "Vie", "Sab"];

export function formatDateLong(value) {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TIMEZONE,
  }).format(date);
}

export function formatDateShort(value) {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: TIMEZONE,
  }).format(date);
}

export function formatTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIMEZONE,
  }).format(date);
}

export function formatDateTime(value) {
  return `${formatDateLong(value)} - ${formatTime(value)} hs`;
}

// Hora y minuto (en horario Argentina) de un timestamp, para calcular
// posiciones dentro de la grilla semanal del panel.
export function getArHourMinute(value) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIMEZONE,
  }).formatToParts(date);
  const map = {};
  parts.forEach((p) => (map[p.type] = p.value));
  return { hour: Number(map.hour), minute: Number(map.minute) };
}

// Devuelve la fecha (YYYY-MM-DD) tal como se ve en la zona horaria Argentina,
// util para agrupar horarios por dia.
export function dateKeyInTz(value) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TIMEZONE,
  }).formatToParts(date);
  const map = {};
  parts.forEach((p) => (map[p.type] = p.value));
  return `${map.year}-${map.month}-${map.day}`;
}

export function todayIsoDate() {
  return dateKeyInTz(new Date());
}

// Argentina no tiene horario de verano: el offset es siempre -03:00.
export const AR_OFFSET = "-03:00";

// Convierte una fecha (YYYY-MM-DD) + hora local AR ("HH:MM" o "HH:MM:SS") a un
// timestamp ISO valido, sin depender de librerias de fechas.
export function arDateTimeToIso(dateKey, time = "00:00:00") {
  const t = time.length === 5 ? `${time}:00` : time;
  return `${dateKey}T${t}${AR_OFFSET}`;
}

function addDaysToDateKey(dateKey, days) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  utc.setUTCDate(utc.getUTCDate() + days);
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(
    utc.getUTCDate()
  )}`;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

// Dia de la semana (0=domingo..6=sabado) de una fecha YYYY-MM-DD, sin efectos de TZ.
export function dayOfWeekFromKey(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

// Devuelve los 7 dias (lunes a domingo) de la semana que contiene `dateKey`,
// desplazados por `weekOffset` semanas.
export function getWeekDates(dateKey, weekOffset = 0) {
  const dow = dayOfWeekFromKey(dateKey); // 0=domingo
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = addDaysToDateKey(dateKey, mondayOffset + weekOffset * 7);

  return Array.from({ length: 7 }, (_, i) => {
    const key = addDaysToDateKey(monday, i);
    return {
      dateKey: key,
      dayOfWeek: dayOfWeekFromKey(key),
      label: DIAS_SEMANA[dayOfWeekFromKey(key)],
      shortLabel: DIAS_SEMANA_CORTO[dayOfWeekFromKey(key)],
      dayNum: Number(key.split("-")[2]),
    };
  });
}

