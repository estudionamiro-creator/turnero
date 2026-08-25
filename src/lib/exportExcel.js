import * as XLSX from "xlsx";
import { formatDateShort, formatTime } from "@/lib/dates";
import { ESTADO_LABELS, PAGO_LABELS } from "@/lib/utils";

// Arma y descarga un .xlsx con la lista de turnos pasada. Corre 100% en el
// navegador (no hay backend propio), asi que no depende de nada externo.
export function exportAppointmentsToExcel(appointments, { fileName, sheetName = "Turnos" } = {}) {
  const rows = appointments.map((a) => ({
    Fecha: formatDateShort(a.start_at),
    Hora: formatTime(a.start_at),
    Paciente: a.patient_name,
    DNI: a.patient_dni || "",
    Telefono: a.patient_phone,
    Email: a.patient_email || "",
    Cobertura: a.is_particular ? "Particular" : a.obra_social || "Obra social",
    "N. de orden": a.numero_orden || "",
    Motivo: a.motivo || "",
    "Dato adicional": a.custom_field_value || "",
    Estado: ESTADO_LABELS[a.status] || a.status,
    Sena: PAGO_LABELS[a.payment_status] || a.payment_status,
    Urgente: a.is_urgent ? "Si" : "No",
    Codigo: a.code,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet["!cols"] = [
    { wch: 11 }, // Fecha
    { wch: 6 }, // Hora
    { wch: 24 }, // Paciente
    { wch: 13 }, // DNI
    { wch: 15 }, // Telefono
    { wch: 22 }, // Email
    { wch: 16 }, // Cobertura
    { wch: 12 }, // N. de orden
    { wch: 24 }, // Motivo
    { wch: 20 }, // Dato adicional
    { wch: 13 }, // Estado
    { wch: 14 }, // Sena
    { wch: 8 }, // Urgente
    { wch: 8 }, // Codigo
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, fileName || `turnos-${dateTag}.xlsx`);
}

// Arma y descarga un .xlsx con la lista de pacientes (ficha + resumen de
// visitas) pasada.
export function exportPatientsToExcel(patients, { fileName } = {}) {
  const rows = patients.map((p) => ({
    Paciente: p.name || "",
    DNI: p.dni || "",
    Telefono: p.phone,
    Email: p.email || "",
    "Ultima cobertura": p.lastCoverage || "",
    "Cantidad de turnos": p.visitCount,
    Tipo: p.visitCount > 1 ? "Habitual" : "Nuevo",
    "Primera visita": p.firstVisit ? formatDateShort(p.firstVisit) : "",
    "Ultima visita": p.lastVisit ? formatDateShort(p.lastVisit) : "",
    Notas: p.notes || "",
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet["!cols"] = [
    { wch: 24 },
    { wch: 13 },
    { wch: 15 },
    { wch: 22 },
    { wch: 16 },
    { wch: 10 },
    { wch: 10 },
    { wch: 13 },
    { wch: 13 },
    { wch: 30 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Pacientes");

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, fileName || `pacientes-${dateTag}.xlsx`);
}
