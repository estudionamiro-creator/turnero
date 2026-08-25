"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { arDateTimeToIso, formatDateLong, formatTime, todayIsoDate } from "@/lib/dates";
import { whatsappLink } from "@/lib/utils";
import { exportAppointmentsToExcel } from "@/lib/exportExcel";

function addDays(dateKey, days) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

export default function RemindersView({ professional }) {
  const supabase = useMemo(() => createClient(), []);
  const today = useMemo(() => todayIsoDate(), []);
  const [date, setDate] = useState(addDays(today, 1)); // por defecto, manana
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      const fromIso = arDateTimeToIso(date, "00:00:00");
      const toIso = arDateTimeToIso(date, "23:59:59");

      const { data, error: fetchError } = await supabase
        .from("appointments")
        .select("*")
        .eq("professional_id", professional.id)
        .in("status", ["reservado", "reprogramado"])
        .gte("start_at", fromIso)
        .lte("start_at", toIso)
        .order("start_at", { ascending: true });

      if (!active) return;
      if (fetchError) {
        setError("No pudimos cargar los turnos de ese dia.");
      } else {
        setAppointments(data || []);
      }
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [professional.id, date]);

  function reminderMessage(a) {
    return `Hola ${a.patient_name}! Te escribimos de ${professional.name} para recordarte tu turno el ${formatDateLong(
      a.start_at
    )} a las ${formatTime(a.start_at)} hs. Cualquier consulta, escribinos por aca 🙂`;
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button onClick={() => setDate(today)} className={`btn px-3 py-1.5 ${date === today ? "btn-primary" : "btn-outline"}`}>
          Hoy
        </button>
        <button
          onClick={() => setDate(addDays(today, 1))}
          className={`btn px-3 py-1.5 ${date === addDays(today, 1) ? "btn-primary" : "btn-outline"}`}
        >
          Manana
        </button>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="input w-auto py-1.5"
        />
        <button
          onClick={() => exportAppointmentsToExcel(appointments, { fileName: `recordatorios-${date}.xlsx` })}
          disabled={appointments.length === 0}
          className="btn btn-outline px-3 py-1.5"
        >
          ⬇ Exportar este dia
        </button>
      </div>

      <p className="mb-4 text-sm text-ink/60">
        Turnos activos para el {formatDateLong(arDateTimeToIso(date, "12:00:00"))}. Tocá el botón de
        WhatsApp de cada paciente para mandarle un recordatorio ya redactado — vos confirmás el
        envío desde tu WhatsApp.
      </p>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && <p className="text-sm text-ink/40">Cargando...</p>}

      {!loading && appointments.length === 0 && !error && (
        <p className="text-sm text-ink/40">No hay turnos activos ese dia.</p>
      )}

      <div className="space-y-2">
        {appointments.map((a) => {
          const wa = whatsappLink(a.patient_phone, reminderMessage(a));
          return (
            <div key={a.id} className="card flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-ink">
                  {formatTime(a.start_at)} · {a.patient_name}
                  {a.is_urgent && <span className="ml-2">🔴</span>}
                </p>
                <p className="text-sm text-ink/50">
                  {a.patient_phone} · Codigo {a.code}
                </p>
              </div>
              {wa ? (
                <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-primary px-3 py-1.5">
                  📱 Enviar recordatorio
                </a>
              ) : (
                <span className="text-xs text-ink/40">Sin telefono</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
