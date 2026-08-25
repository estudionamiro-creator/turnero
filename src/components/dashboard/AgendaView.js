"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  arDateTimeToIso,
  dateKeyInTz,
  formatTime,
  getArHourMinute,
  getWeekDates,
  todayIsoDate,
} from "@/lib/dates";
import { ESTADO_LABELS } from "@/lib/utils";
import AppointmentModal from "@/components/dashboard/AppointmentModal";
import NewAppointmentModal from "@/components/dashboard/NewAppointmentModal";
import { exportAppointmentsToExcel } from "@/lib/exportExcel";

const HOUR_HEIGHT = 56; // px por hora

function parseHour(timeStr) {
  return Number(timeStr.split(":")[0]);
}

const STATUS_STYLES = {
  reservado: "border-brand-400 bg-brand-50 text-brand-900",
  reprogramado: "border-clay-400 bg-clay-50 text-clay-900",
  atendido: "border-slate-300 bg-slate-100 text-slate-600 line-through decoration-slate-400",
  cancelado: "border-red-200 bg-red-50 text-red-400 line-through",
};

export default function AgendaView({ professional }) {
  const supabase = useMemo(() => createClient(), []);
  const today = useMemo(() => todayIsoDate(), []);

  const [weekOffset, setWeekOffset] = useState(0);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [bounds, setBounds] = useState({ startHour: 8, endHour: 20 });
  const [selected, setSelected] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [exportDate, setExportDate] = useState(today);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const weekDates = useMemo(() => getWeekDates(today, weekOffset), [today, weekOffset]);

  useEffect(() => {
    let active = true;
    async function loadBounds() {
      const { data } = await supabase
        .from("weekly_availability")
        .select("start_time, end_time")
        .eq("professional_id", professional.id);
      if (!active || !data || data.length === 0) return;
      const starts = data.map((d) => parseHour(d.start_time));
      const ends = data.map((d) => parseHour(d.end_time) + (d.end_time.endsWith(":00:00") ? 0 : 1));
      const startHour = Math.max(0, Math.min(...starts) - 1);
      const endHour = Math.min(23, Math.max(...ends) + 1);
      setBounds({ startHour, endHour: Math.max(endHour, startHour + 4) });
    }
    loadBounds();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [professional.id]);

  useEffect(() => {
    let active = true;
    async function loadAppointments() {
      setLoading(true);
      setError("");
      const fromIso = arDateTimeToIso(weekDates[0].dateKey, "00:00:00");
      const toIso = arDateTimeToIso(weekDates[6].dateKey, "23:59:59");

      const { data, error: fetchError } = await supabase
        .from("appointments")
        .select("*")
        .eq("professional_id", professional.id)
        .gte("start_at", fromIso)
        .lte("start_at", toIso)
        .order("start_at", { ascending: true });

      if (!active) return;
      if (fetchError) {
        setError("No pudimos cargar los turnos de esta semana.");
      } else {
        setAppointments(data || []);
      }
      setLoading(false);
    }
    loadAppointments();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [professional.id, weekDates[0].dateKey]);

  const appointmentsByDay = useMemo(() => {
    const map = {};
    weekDates.forEach((d) => (map[d.dateKey] = []));
    appointments.forEach((a) => {
      const key = dateKeyInTz(a.start_at);
      if (map[key]) map[key].push(a);
    });
    return map;
  }, [appointments, weekDates]);

  const { startHour, endHour } = bounds;
  const totalHours = endHour - startHour;
  const hours = Array.from({ length: totalHours + 1 }, (_, i) => startHour + i);

  function handleUpdated(updated) {
    setAppointments((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    setSelected(updated);
  }

  function handleCreated(created) {
    setAppointments((prev) => [...prev, created]);
    setShowNew(false);
  }

  async function handleExport() {
    setExporting(true);
    setExportError("");
    const fromIso = arDateTimeToIso(exportDate, "00:00:00");
    const toIso = arDateTimeToIso(exportDate, "23:59:59");

    const { data, error: fetchError } = await supabase
      .from("appointments")
      .select("*")
      .eq("professional_id", professional.id)
      .gte("start_at", fromIso)
      .lte("start_at", toIso)
      .order("start_at", { ascending: true });

    setExporting(false);

    if (fetchError) {
      setExportError("No pudimos exportar los turnos de ese dia.");
      return;
    }
    if (!data || data.length === 0) {
      setExportError("No hay turnos cargados para ese dia.");
      return;
    }
    exportAppointmentsToExcel(data, { fileName: `turnos-${exportDate}.xlsx` });
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={() => setWeekOffset((w) => w - 1)} className="btn btn-outline px-3 py-1.5">
            ← Semana anterior
          </button>
          <button onClick={() => setWeekOffset(0)} className="btn btn-ghost px-3 py-1.5">
            Hoy
          </button>
          <button onClick={() => setWeekOffset((w) => w + 1)} className="btn btn-outline px-3 py-1.5">
            Semana siguiente →
          </button>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm font-semibold text-ink/70">
            {weekDates[0].dayNum}/{weekDates[0].dateKey.split("-")[1]} al {weekDates[6].dayNum}/
            {weekDates[6].dateKey.split("-")[1]}
          </p>
          <button onClick={() => setShowNew(true)} className="btn btn-primary px-3 py-1.5">
            + Agregar turno
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-ink/10 bg-white/60 px-3 py-2">
        <span className="text-sm font-medium text-ink/60">Exportar turnos del dia:</span>
        <input
          type="date"
          value={exportDate}
          onChange={(e) => setExportDate(e.target.value)}
          className="input w-auto py-1"
        />
        <button onClick={handleExport} disabled={exporting} className="btn btn-outline px-3 py-1.5">
          {exporting ? "Exportando..." : "⬇ Exportar a Excel"}
        </button>
        {exportError && <span className="text-sm text-red-600">{exportError}</span>}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[860px]">
            {/* Encabezado de dias */}
            <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-ink/10 bg-brand-50/60">
              <div />
              {weekDates.map((d) => (
                <div
                  key={d.dateKey}
                  className={`border-l border-ink/10 px-2 py-2 text-center ${
                    d.dateKey === today ? "bg-brand-100" : ""
                  }`}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/50">
                    {d.shortLabel}
                  </p>
                  <p className="font-serif text-lg font-bold text-ink">{d.dayNum}</p>
                </div>
              ))}
            </div>

            {/* Grilla horaria tipo agenda de papel */}
            <div className="relative grid grid-cols-[56px_repeat(7,1fr)]">
              <div>
                {hours.map((h) => (
                  <div
                    key={h}
                    style={{ height: HOUR_HEIGHT }}
                    className="flex items-start justify-end border-t border-dashed border-ink/10 pr-2 text-[11px] text-ink/40"
                  >
                    <span className="-translate-y-2">{String(h).padStart(2, "0")}:00</span>
                  </div>
                ))}
              </div>

              {weekDates.map((d) => (
                <div
                  key={d.dateKey}
                  className="relative border-l border-ink/10"
                  style={{ height: HOUR_HEIGHT * totalHours }}
                >
                  {hours.slice(0, -1).map((h) => (
                    <div
                      key={h}
                      style={{ height: HOUR_HEIGHT }}
                      className="border-t border-dashed border-ink/10"
                    />
                  ))}

                  {appointmentsByDay[d.dateKey]?.map((a) => {
                    const { hour, minute } = getArHourMinute(a.start_at);
                    const startMinutes = hour * 60 + minute - startHour * 60;
                    const durationMinutes =
                      (new Date(a.end_at) - new Date(a.start_at)) / 60000;
                    const top = (startMinutes / 60) * HOUR_HEIGHT;
                    const height = Math.max((durationMinutes / 60) * HOUR_HEIGHT, 22);

                    return (
                      <button
                        key={a.id}
                        onClick={() => setSelected(a)}
                        style={{ top, height }}
                        className={`absolute left-1 right-1 overflow-hidden rounded-md border px-1.5 py-1 text-left text-[11px] shadow-sm transition hover:z-10 hover:shadow-md ${
                          STATUS_STYLES[a.status] || "border-ink/10 bg-white"
                        } ${a.is_urgent ? "ring-2 ring-red-500 ring-offset-1" : ""}`}
                      >
                        <p className="flex items-center gap-1 font-semibold leading-tight">
                          {a.is_urgent && <span title="Urgente">🔴</span>}
                          {formatTime(a.start_at)}
                        </p>
                        <p className="truncate leading-tight">{a.patient_name}</p>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {loading && <p className="mt-3 text-center text-sm text-ink/40">Cargando turnos...</p>}

      {!loading && appointments.length === 0 && (
        <p className="mt-3 text-center text-sm text-ink/40">
          No hay turnos cargados para esta semana todavia.
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-3 text-xs text-ink/50">
        {Object.entries(ESTADO_LABELS).map(([key, label]) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full border ${STATUS_STYLES[key]}`} />
            {label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border-2 border-red-500" />
          Urgente
        </span>
      </div>

      {selected && (
        <AppointmentModal
          appointment={selected}
          onClose={() => setSelected(null)}
          onUpdated={handleUpdated}
        />
      )}

      {showNew && (
        <NewAppointmentModal
          professional={professional}
          onClose={() => setShowNew(false)}
          onCreated={handleCreated}
        />
      )}
    </div>
  );
}
