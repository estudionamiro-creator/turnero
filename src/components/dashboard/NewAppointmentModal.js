"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { arDateTimeToIso, todayIsoDate } from "@/lib/dates";

export default function NewAppointmentModal({ professional, onClose, onCreated }) {
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    patient_name: "",
    patient_phone: "",
    patient_email: "",
    patient_dni: "",
    obra_social: "",
    numero_orden: "",
    motivo: "",
    custom_field_value: "",
    is_particular: true,
    is_urgent: false,
    date: todayIsoDate(),
    time: "09:00",
  });

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!form.patient_name.trim() || !form.patient_phone.trim()) {
      setError("Nombre y telefono son obligatorios.");
      return;
    }
    if (!form.date || !form.time) {
      setError("Elegi fecha y hora.");
      return;
    }

    setLoading(true);
    const startAtIso = arDateTimeToIso(form.date, form.time);
    const endAtIso = new Date(
      new Date(startAtIso).getTime() + (professional.slot_duration_minutes || 30) * 60000
    ).toISOString();

    const { data, error: rpcError } = await supabase.rpc("create_manual_appointment", {
      p_start_at: startAtIso,
      p_end_at: endAtIso,
      p_patient_name: form.patient_name.trim(),
      p_patient_phone: form.patient_phone.trim(),
      p_patient_email: form.patient_email.trim() || null,
      p_patient_dni: form.patient_dni.trim() || null,
      p_obra_social: form.is_particular ? null : form.obra_social.trim() || null,
      p_numero_orden: form.numero_orden.trim() || null,
      p_motivo: form.motivo.trim() || null,
      p_custom_field_value: form.custom_field_value.trim() || null,
      p_is_particular: form.is_particular,
      p_is_urgent: form.is_urgent,
    });

    setLoading(false);

    if (rpcError) {
      setError(rpcError.message || "No pudimos cargar el turno.");
      return;
    }
    onCreated(data);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-serif text-xl font-bold text-ink">Agregar turno</h3>
        <p className="mt-1 text-sm text-ink/60">
          Para pacientes que reservaron por telefono, WhatsApp o en persona.
        </p>

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink/70">Fecha</span>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => update("date", e.target.value)}
                className="input w-full"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink/70">Hora</span>
              <input
                type="time"
                required
                value={form.time}
                onChange={(e) => update("time", e.target.value)}
                className="input w-full"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">Nombre del paciente</span>
            <input
              type="text"
              required
              value={form.patient_name}
              onChange={(e) => update("patient_name", e.target.value)}
              className="input w-full"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">Telefono</span>
            <input
              type="tel"
              required
              value={form.patient_phone}
              onChange={(e) => update("patient_phone", e.target.value)}
              className="input w-full"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">DNI (opcional)</span>
            <input
              type="text"
              value={form.patient_dni}
              onChange={(e) => update("patient_dni", e.target.value)}
              className="input w-full"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">Email (opcional)</span>
            <input
              type="email"
              value={form.patient_email}
              onChange={(e) => update("patient_email", e.target.value)}
              className="input w-full"
            />
          </label>

          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                checked={form.is_particular}
                onChange={() => update("is_particular", true)}
              />
              Particular
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                checked={!form.is_particular}
                onChange={() => update("is_particular", false)}
              />
              Obra social
            </label>
          </div>

          {!form.is_particular && (
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink/70">Obra social</span>
              <input
                type="text"
                value={form.obra_social}
                onChange={(e) => update("obra_social", e.target.value)}
                className="input w-full"
              />
            </label>
          )}

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink/70">Motivo (opcional)</span>
            <input
              type="text"
              value={form.motivo}
              onChange={(e) => update("motivo", e.target.value)}
              className="input w-full"
            />
          </label>

          {professional.custom_field_label && (
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink/70">
                {professional.custom_field_label} (opcional)
              </span>
              <input
                type="text"
                value={form.custom_field_value}
                onChange={(e) => update("custom_field_value", e.target.value)}
                className="input w-full"
              />
            </label>
          )}

          <label className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800">
            <input
              type="checkbox"
              checked={form.is_urgent}
              onChange={(e) => update("is_urgent", e.target.checked)}
            />
            Marcar como urgente
          </label>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-5 flex gap-2">
          <button type="submit" disabled={loading} className="btn btn-primary flex-1">
            {loading ? "Guardando..." : "Guardar turno"}
          </button>
          <button type="button" onClick={onClose} className="btn btn-ghost">
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
