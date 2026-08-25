"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
import { instagramLink } from "@/lib/utils";

const DAYS_AHEAD = 21;

export default function BookingFlow({ professional }) {
  const supabase = useMemo(() => createClient(), []);

  const [step, setStep] = useState("pick"); // pick | form | done
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [slotsError, setSlotsError] = useState("");
  const [slotsByDay, setSlotsByDay] = useState([]); // [{dateKey, label, slots:[{start,end}]}]
  const [selectedDayKey, setSelectedDayKey] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);

  const [formValues, setFormValues] = useState({
    patient_name: "",
    patient_phone: "",
    patient_email: "",
    patient_dni: "",
    hasObraSocial: false,
    obra_social: "",
    numero_orden: "",
    motivo: "",
    custom_field_value: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [confirmedAppointment, setConfirmedAppointment] = useState(null);
  const [mpLoading, setMpLoading] = useState(false);
  const [mpError, setMpError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadAvailability() {
      setLoadingSlots(true);
      setSlotsError("");
      const { data, error } = await supabase.rpc("get_public_availability", {
        p_professional_id: professional.id,
        p_from_date: todayIsoDate(),
        p_days: DAYS_AHEAD,
      });

      if (!active) return;

      if (error) {
        setSlotsError("No pudimos cargar los horarios disponibles. Recarga la pagina.");
        setLoadingSlots(false);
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
      setLoadingSlots(false);
    }
    loadAvailability();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [professional.id]);

  const selectedDay = slotsByDay.find((d) => d.dateKey === selectedDayKey);

  function chooseSlot(slot) {
    setSelectedSlot(slot);
    setStep("form");
    setSubmitError("");
  }

  function updateField(field, value) {
    setFormValues((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError("");

    if (!formValues.patient_name.trim() || !formValues.patient_phone.trim()) {
      setSubmitError("Nombre y telefono son obligatorios.");
      return;
    }
    if (professional.form_dni && !formValues.patient_dni.trim()) {
      setSubmitError("El DNI es obligatorio.");
      return;
    }

    setSubmitting(true);
    const { data, error } = await supabase.rpc("book_appointment", {
      p_professional_id: professional.id,
      p_start_at: selectedSlot.start,
      p_patient_name: formValues.patient_name.trim(),
      p_patient_phone: formValues.patient_phone.trim(),
      p_patient_email: professional.form_email ? formValues.patient_email.trim() || null : null,
      p_patient_dni: professional.form_dni ? formValues.patient_dni.trim() || null : null,
      p_obra_social:
        professional.form_obra_social && formValues.hasObraSocial
          ? formValues.obra_social.trim() || null
          : null,
      p_numero_orden:
        professional.form_obra_social &&
        professional.form_orden &&
        formValues.hasObraSocial
          ? formValues.numero_orden.trim() || null
          : null,
      p_motivo: professional.form_motivo ? formValues.motivo.trim() || null : null,
      p_custom_field_value: professional.custom_field_label
        ? formValues.custom_field_value.trim() || null
        : null,
      p_is_particular: !formValues.hasObraSocial,
    });

    setSubmitting(false);

    if (error) {
      if (error.message?.toLowerCase().includes("no disponible")) {
        setSubmitError(
          "Ese horario ya no esta disponible. Elegi otro por favor."
        );
      } else {
        setSubmitError(error.message || "No pudimos confirmar el turno.");
      }
      return;
    }

    setConfirmedAppointment(data);
    setStep("done");
  }

  async function handlePayWithMp() {
    if (!confirmedAppointment) return;
    setMpLoading(true);
    setMpError("");
    try {
      const res = await fetch("/api/mercadopago/create-preference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: confirmedAppointment.code }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.init_point) {
        setMpError(data?.error || "No pudimos generar el link de pago.");
        setMpLoading(false);
        return;
      }
      window.location.href = data.init_point;
    } catch {
      setMpError("No pudimos conectar con Mercado Pago. Intenta de nuevo.");
      setMpLoading(false);
    }
  }

  function handleDownloadIcs() {
    if (!confirmedAppointment) return;
    downloadIcs({
      code: confirmedAppointment.code,
      professionalName: professional.name,
      specialty: professional.specialty,
      address: professional.address,
      startAt: confirmedAppointment.start_at,
      endAt: confirmedAppointment.end_at,
      patientName: confirmedAppointment.patient_name,
    });
  }

  const ig = instagramLink(professional.instagram);
  const showDepositNotice =
    !formValues.hasObraSocial && professional.deposit_alias;

  if (step === "done" && confirmedAppointment) {
    return (
      <div className="card p-6 text-center sm:p-8">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-2xl text-brand-700">
          ✓
        </div>
        <h2 className="font-serif text-2xl font-bold text-ink">Turno confirmado</h2>
        <p className="mt-2 text-ink/70">
          {formatDateTime(confirmedAppointment.start_at)}
        </p>

        <div className="mx-auto mt-5 w-fit rounded-xl border-2 border-dashed border-brand-300 bg-brand-50 px-6 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
            Tu codigo de turno
          </p>
          <p className="font-serif text-3xl font-bold tracking-widest text-brand-800">
            {confirmedAppointment.code}
          </p>
        </div>

        {showDepositNotice && (
          <div className="mx-auto mt-5 max-w-md rounded-lg border border-clay-200 bg-clay-50 px-4 py-3 text-left text-sm text-clay-800">
            <p className="font-semibold">Recorda sena tu turno</p>
            <p className="mt-1">
              {professional.mp_connected
                ? "Pagala con Mercado Pago o transferi a"
                : "Para confirmar definitivamente, transferi la sena a"}{" "}
              <strong>{professional.deposit_alias}</strong> dentro de las proximas{" "}
              {professional.deposit_window_hours} horas. Si no se recibe el pago en
              ese plazo, el turno se libera automaticamente.
            </p>
            {professional.mp_connected && (
              <>
                <button
                  type="button"
                  onClick={handlePayWithMp}
                  disabled={mpLoading}
                  className="btn btn-primary mt-3 w-full"
                >
                  {mpLoading ? "Generando link..." : "💳 Pagar sena con Mercado Pago"}
                </button>
                {mpError && <p className="mt-2 text-xs text-red-600">{mpError}</p>}
              </>
            )}
          </div>
        )}

        <p className="mt-4 text-sm text-ink/60">
          Guarda este codigo: te sirve para ver, cancelar o reprogramar tu turno
          desde &quot;Mis turnos&quot;, sin llamar al consultorio.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button onClick={handleDownloadIcs} className="btn btn-primary">
            📅 Agregar a mi calendario
          </button>
          <Link href={`/${professional.slug}/mis-turnos`} className="btn btn-outline">
            Ver mis turnos
          </Link>
          {ig && (
            <a href={ig} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
              Seguir en Instagram
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="card p-5 sm:p-6">
      <h2 className="font-serif text-xl font-bold text-ink">Reserva tu turno</h2>

      {step === "pick" && (
        <div className="mt-4">
          {loadingSlots && (
            <p className="py-8 text-center text-sm text-ink/50">Buscando horarios disponibles...</p>
          )}
          {!loadingSlots && slotsError && (
            <p className="py-8 text-center text-sm text-red-600">{slotsError}</p>
          )}
          {!loadingSlots && !slotsError && slotsByDay.length === 0 && (
            <p className="py-8 text-center text-sm text-ink/50">
              No hay horarios disponibles en los proximos dias. Proba mas tarde.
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
                <div className="mt-4">
                  <p className="mb-2 text-sm font-semibold text-ink/70 capitalize">
                    {selectedDay.label}
                  </p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {selectedDay.slots.map((slot) => (
                      <button
                        key={slot.start}
                        onClick={() => chooseSlot(slot)}
                        className="rounded-lg border border-ink/10 bg-white px-2 py-2 text-sm font-semibold text-ink hover:border-brand-500 hover:bg-brand-50"
                      >
                        {formatTime(slot.start)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {step === "form" && selectedSlot && (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <button
            type="button"
            onClick={() => setStep("pick")}
            className="text-sm font-semibold text-brand-700"
          >
            ← Cambiar horario
          </button>

          <div className="rounded-lg bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-800">
            {formatDateTime(selectedSlot.start)}
          </div>

          {submitError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {submitError}
            </div>
          )}

          <div>
            <label className="label">Nombre y apellido *</label>
            <input
              type="text"
              required
              className="input"
              value={formValues.patient_name}
              onChange={(e) => updateField("patient_name", e.target.value)}
            />
          </div>

          <div>
            <label className="label">Telefono *</label>
            <input
              type="tel"
              required
              className="input"
              placeholder="11 2345 6789"
              value={formValues.patient_phone}
              onChange={(e) => updateField("patient_phone", e.target.value)}
            />
          </div>

          {professional.form_dni && (
            <div>
              <label className="label">DNI *</label>
              <input
                type="text"
                required
                className="input"
                value={formValues.patient_dni}
                onChange={(e) => updateField("patient_dni", e.target.value)}
              />
            </div>
          )}

          {professional.form_email && (
            <div>
              <label className="label">Email</label>
              <input
                type="email"
                className="input"
                value={formValues.patient_email}
                onChange={(e) => updateField("patient_email", e.target.value)}
              />
            </div>
          )}

          {professional.form_obra_social && (
            <div>
              <label className="label">Cobertura</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => updateField("hasObraSocial", false)}
                  className={`btn flex-1 ${
                    !formValues.hasObraSocial ? "btn-primary" : "btn-outline"
                  }`}
                >
                  Particular
                </button>
                <button
                  type="button"
                  onClick={() => updateField("hasObraSocial", true)}
                  className={`btn flex-1 ${
                    formValues.hasObraSocial ? "btn-primary" : "btn-outline"
                  }`}
                >
                  Obra social
                </button>
              </div>
            </div>
          )}

          {professional.form_obra_social && formValues.hasObraSocial && (
            <div>
              <label className="label">Obra social</label>
              <input
                type="text"
                className="input"
                value={formValues.obra_social}
                onChange={(e) => updateField("obra_social", e.target.value)}
              />
            </div>
          )}

          {professional.form_obra_social &&
            professional.form_orden &&
            formValues.hasObraSocial && (
              <div>
                <label className="label">Numero de orden</label>
                <input
                  type="text"
                  className="input"
                  value={formValues.numero_orden}
                  onChange={(e) => updateField("numero_orden", e.target.value)}
                />
              </div>
            )}

          {professional.form_motivo && (
            <div>
              <label className="label">Motivo de la consulta</label>
              <textarea
                className="input"
                rows={2}
                value={formValues.motivo}
                onChange={(e) => updateField("motivo", e.target.value)}
              />
            </div>
          )}

          {professional.custom_field_label && (
            <div>
              <label className="label">{professional.custom_field_label}</label>
              <input
                type="text"
                className="input"
                value={formValues.custom_field_value}
                onChange={(e) => updateField("custom_field_value", e.target.value)}
              />
            </div>
          )}

          {showDepositNotice && (
            <div className="rounded-lg border border-clay-200 bg-clay-50 px-4 py-3 text-sm text-clay-800">
              <p className="font-semibold">
                Este turno requiere sena del {Number(professional.deposit_percent)}%
              </p>
              <p className="mt-1">
                Al confirmar vas a ver el alias para transferir. Tenes{" "}
                {professional.deposit_window_hours} horas para pagar o el turno se
                libera automaticamente.
              </p>
            </div>
          )}

          <button type="submit" disabled={submitting} className="btn btn-accent w-full py-2.5">
            {submitting ? "Confirmando..." : "Confirmar turno"}
          </button>
        </form>
      )}
    </div>
  );
}
