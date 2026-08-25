"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  DIAS_SEMANA_CORTO,
  dateKeyInTz,
  formatDateLong,
  formatDateTime,
  formatTime,
  todayIsoDate,
} from "@/lib/dates";
import { downloadIcs } from "@/lib/ics";
import { ESTADO_COLORS, ESTADO_LABELS, PAGO_LABELS, whatsappLink } from "@/lib/utils";

const DAYS_AHEAD = 21;

export default function MisTurnos() {
  const supabase = useMemo(() => createClient(), []);

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [appointment, setAppointment] = useState(null);

  const [mode, setMode] = useState("view"); // view | reschedule
  const [slotsByDay, setSlotsByDay] = useState([]);
  const [selectedDayKey, setSelectedDayKey] = useState(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  async function handleSearch(e) {
    e.preventDefault();
    setError("");
    setActionMessage("");
    if (!code.trim()) return;

    setLoading(true);
    const { data, error: rpcError } = await supabase.rpc("get_appointment_by_code", {
      p_code: code.trim().toUpperCase(),
    });
    setLoading(false);

    if (rpcError) {
      setError("No pudimos buscar el turno. Intenta de nuevo.");
      return;
    }

    const found = Array.isArray(data) ? data[0] : data;
    if (!found) {
      setError("No encontramos ningun turno con ese codigo.");
      setAppointment(null);
      return;
    }

    setAppointment(found);
    setMode("view");
  }

  async function refreshAppointment(currentCode) {
    const { data } = await supabase.rpc("get_appointment_by_code", {
      p_code: currentCode,
    });
    const found = Array.isArray(data) ? data[0] : data;
    if (found) setAppointment(found);
  }

  async function handleCancel() {
    if (!appointment) return;
    if (!confirm("Seguro que queres cancelar este turno?")) return;

    setActionLoading(true);
    setActionError("");
    const { error: rpcError } = await supabase.rpc("cancel_appointment_by_code", {
      p_code: appointment.code,
    });
    setActionLoading(false);

    if (rpcError) {
      setActionError("No pudimos cancelar el turno. Intenta de nuevo.");
      return;
    }
    setActionMessage("Tu turno fue cancelado.");
    await refreshAppointment(appointment.code);
  }

  async function startReschedule() {
    setMode("reschedule");
    setActionError("");
    setLoadingSlots(true);
    const { data, error: rpcError } = await supabase.rpc("get_public_availability", {
      p_professional_id: appointment.professional_id,
      p_from_date: todayIsoDate(),
      p_days: DAYS_AHEAD,
    });
    setLoadingSlots(false);

    if (rpcError) {
      setActionError("No pudimos cargar los horarios disponibles.");
      return;
    }

    const grouped = new Map();
    (data || []).forEach((row) => {
      const key = dateKeyInTz(row.slot_start);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push({ start: row.slot_start, end: row.slot_end });
    });

    const days = Array.from(grouped.entries())
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([dateKey, slots]) => ({
        dateKey,
        label: formatDateLong(slots[0].start),
        shortLabel: DIAS_SEMANA_CORTO[new Date(slots[0].start).getDay()],
        slots: slots.sort((a, b) => new Date(a.start) - new Date(b.start)),
      }));

    setSlotsByDay(days);
    setSelectedDayKey(days.length ? days[0].dateKey : null);
  }

  async function chooseNewSlot(slot) {
    setActionLoading(true);
    setActionError("");
    const { error: rpcError } = await supabase.rpc("reschedule_appointment_by_code", {
      p_code: appointment.code,
      p_new_start_at: slot.start,
    });
    setActionLoading(false);

    if (rpcError) {
      setActionError(
        rpcError.message?.toLowerCase().includes("no disponible")
          ? "Ese horario ya no esta disponible. Elegi otro."
          : "No pudimos reprogramar el turno."
      );
      return;
    }

    setActionMessage("Tu turno fue reprogramado.");
    setMode("view");
    await refreshAppointment(appointment.code);
  }

  function handleDownloadIcs() {
    if (!appointment) return;
    downloadIcs({
      code: appointment.code,
      professionalName: appointment.professional_name,
      address: appointment.professional_address,
      startAt: appointment.start_at,
      endAt: appointment.end_at,
      patientName: appointment.patient_name,
    });
  }

  const canManage =
    appointment && ["reservado", "reprogramado"].includes(appointment.status);
  const wa = appointment
    ? whatsappLink(
        appointment.professional_whatsapp,
        `Hola! Te escribo por mi turno codigo ${appointment.code}`
      )
    : null;
  const selectedDay = slotsByDay.find((d) => d.dateKey === selectedDayKey);

  return (
    <div className="space-y-6">
      <form onSubmit={handleSearch} className="card flex gap-2 p-4">
        <input
          type="text"
          className="input uppercase tracking-widest"
          placeholder="CODIGO"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
        <button type="submit" disabled={loading} className="btn btn-primary shrink-0">
          {loading ? "Buscando..." : "Buscar"}
        </button>
      </form>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {appointment && (
        <div className="card p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink/40">
                Codigo {appointment.code}
              </p>
              <h3 className="font-serif text-lg font-bold text-ink">
                {appointment.professional_name}
              </h3>
            </div>
            <span
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
                ESTADO_COLORS[appointment.status] || "border-ink/10 bg-ink/5"
              }`}
            >
              {ESTADO_LABELS[appointment.status] || appointment.status}
            </span>
          </div>

          <p className="mt-3 text-ink/80">{formatDateTime(appointment.start_at)}</p>

          {appointment.payment_status && appointment.payment_status !== "no_aplica" && (
            <p className="mt-1 text-sm text-ink/60">
              Sena: {PAGO_LABELS[appointment.payment_status] || appointment.payment_status}
            </p>
          )}

          {appointment.professional_address && (
            <p className="mt-1 text-sm text-ink/60">📍 {appointment.professional_address}</p>
          )}

          {actionMessage && (
            <div className="mt-3 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-800">
              {actionMessage}
            </div>
          )}
          {actionError && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {actionError}
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={handleDownloadIcs} className="btn btn-outline">
              📅 Descargar .ics
            </button>
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
                WhatsApp
              </a>
            )}
            {canManage && mode === "view" && (
              <>
                <button onClick={startReschedule} className="btn btn-primary">
                  Reprogramar
                </button>
                <button
                  onClick={handleCancel}
                  disabled={actionLoading}
                  className="btn"
                  style={{ backgroundColor: "#fee2e2", color: "#b91c1c" }}
                >
                  Cancelar turno
                </button>
              </>
            )}
          </div>

          {canManage && mode === "reschedule" && (
            <div className="mt-5 border-t border-ink/10 pt-4">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="font-semibold text-ink">Elegi un nuevo horario</h4>
                <button
                  onClick={() => setMode("view")}
                  className="text-sm font-semibold text-brand-700"
                >
                  Cancelar
                </button>
              </div>

              {loadingSlots && (
                <p className="py-4 text-center text-sm text-ink/50">Buscando horarios...</p>
              )}

              {!loadingSlots && slotsByDay.length === 0 && (
                <p className="py-4 text-center text-sm text-ink/50">
                  No hay horarios disponibles por ahora.
                </p>
              )}

              {!loadingSlots && slotsByDay.length > 0 && (
                <>
                  <div className="-mx-1 flex gap-2 overflow-x-auto pb-2">
                    {slotsByDay.map((day) => (
                      <button
                        key={day.dateKey}
                        onClick={() => setSelectedDayKey(day.dateKey)}
                        className={`shrink-0 rounded-lg border px-3 py-2 text-center text-xs font-semibold transition ${
                          selectedDayKey === day.dateKey
                            ? "border-brand-600 bg-brand-700 text-white"
                            : "border-ink/10 bg-white text-ink/70 hover:border-brand-300"
                        }`}
                      >
                        <div>{day.shortLabel}</div>
                        <div className="text-[11px] font-normal opacity-80">
                          {day.label.split(" ").slice(1, 3).join(" ")}
                        </div>
                      </button>
                    ))}
                  </div>
                  {selectedDay && (
                    <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {selectedDay.slots.map((slot) => (
                        <button
                          key={slot.start}
                          disabled={actionLoading}
                          onClick={() => chooseNewSlot(slot)}
                          className="rounded-lg border border-ink/10 bg-white px-2 py-2 text-sm font-semibold text-ink hover:border-brand-500 hover:bg-brand-50"
                        >
                          {formatTime(slot.start)}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
