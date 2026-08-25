// Generacion de archivos .ics 100% client-side, sin librerias externas.
// Usa la Web API estandar (Blob + URL.createObjectURL) para el download.

function pad(n) {
  return String(n).padStart(2, "0");
}

// Formatea una fecha JS a UTC en formato iCalendar: YYYYMMDDTHHMMSSZ
function toIcsUtc(date) {
  return (
    date.getUTCFullYear().toString() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    "T" +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    "Z"
  );
}

function escapeIcsText(text = "") {
  return String(text)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

/**
 * Arma el contenido de un archivo .ics para un turno confirmado.
 * @param {{
 *  code: string,
 *  professionalName: string,
 *  specialty?: string,
 *  address?: string,
 *  startAt: string|Date,
 *  endAt: string|Date,
 *  patientName: string,
 * }} appointment
 */
export function buildIcsContent(appointment) {
  const start = new Date(appointment.startAt);
  const end = new Date(appointment.endAt);
  const now = new Date();

  const summary = `Turno con ${appointment.professionalName}`;
  const descriptionParts = [
    `Paciente: ${appointment.patientName}`,
    `Codigo de turno: ${appointment.code}`,
  ];
  if (appointment.specialty) descriptionParts.push(appointment.specialty);
  descriptionParts.push("Gestionado con HoraLibre!");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HoraLibre//Turnos//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${appointment.code}-${start.getTime()}@horalibre`,
    `DTSTAMP:${toIcsUtc(now)}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join(" - "))}`,
  ];

  if (appointment.address) {
    lines.push(`LOCATION:${escapeIcsText(appointment.address)}`);
  }

  lines.push("BEGIN:VALARM");
  lines.push("TRIGGER:-PT1H");
  lines.push("ACTION:DISPLAY");
  lines.push("DESCRIPTION:Recordatorio de turno");
  lines.push("END:VALARM");

  lines.push("END:VEVENT");
  lines.push("END:VCALENDAR");

  return lines.join("\r\n");
}

/**
 * Dispara la descarga de un .ics en el navegador, sin dependencias externas.
 */
export function downloadIcs(appointment) {
  const content = buildIcsContent(appointment);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `turno-${appointment.code}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
