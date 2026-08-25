"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime } from "@/lib/dates";
import { ESTADO_COLORS, ESTADO_LABELS, PAGO_LABELS } from "@/lib/utils";

export default function AppointmentModal({ appointment, onClose, onUpdated }) {
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function updateStatus(fields) {
    setLoading(true);
    setError("");
    const { data, error: updateError } = await supabase
      .from("appointments")
      .update(fields)
      .eq("id", appointment.id)
      .select()
      .single();
    setLoading(false);

    if (updateError) {
      setError("No pudimos actualizar el turno.");
      return;
    }
    onUpdated(data);
  }

  const isActive = ["reservado", "reprogramado"].includes(appointment.status);
  const hasDeposit = appointment.payment_status && appointment.payment_status !== "no_aplica";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink/40">
              Codigo {appointment.code}
            </p>
            <h3 className="font-serif text-xl font-bold text-ink">
              {appointment.patient_name}
            </h3>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                ESTADO_COLORS[appointment.status] || ""
              }`}
            >
              {ESTADO_LABELS[appointment.status] || appointment.status}
            </span>
            {appointment.is_urgent && (
              <span className="rounded-full border border-red-300 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                🔴 Urgente
              </span>
            )}
          </div>
        </div>

        <p className="mt-3 text-ink/80">{formatDateTime(appointment.start_at)}</p>

        <dl className="mt-4 space-y-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-ink/50">Telefono</dt>
            <dd className="font-medium text-ink">{appointment.patient_phone}</dd>
          </div>
          {appointment.patient_dni && (
            <div className="flex justify-between gap-3">
              <dt className="text-ink/50">DNI</dt>
              <dd className="font-medium text-ink">{appointment.patient_dni}</dd>
            </div>
          )}
          {appointment.patient_email && (
            <div className="flex justify-between gap-3">
              <dt className="text-ink/50">Email</dt>
              <dd className="font-medium text-ink">{appointment.patient_email}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <dt className="text-ink/50">Cobertura</dt>
            <dd className="font-medium text-ink">
              {appointment.is_particular
                ? "Particular"
                : appointment.obra_social || "Obra social"}
            </dd>
          </div>
          {appointment.numero_orden && (
            <div className="flex justify-between gap-3">
              <dt className="text-ink/50">N. de orden</dt>
              <dd className="font-medium text-ink">{appointment.numero_orden}</dd>
            </div>
          )}
          {appointment.motivo && (
            <div className="flex justify-between gap-3">
              <dt className="text-ink/50">Motivo</dt>
              <dd className="text-right font-medium text-ink">{appointment.motivo}</dd>
            </div>
          )}
          {appointment.custom_field_value && (
            <div className="flex justify-between gap-3">
              <dt className="text-ink/50">Dato adicional</dt>
              <dd className="text-right font-medium text-ink">{appointment.custom_field_value}</dd>
            </div>
          )}
          {hasDeposit && (
            <div className="flex justify-between gap-3">
              <dt className="text-ink/50">Sena</dt>
              <dd className="font-medium text-ink">
                {PAGO_LABELS[appointment.payment_status] || appointment.payment_status}
              </dd>
            </div>
          )}
        </dl>

        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {isActive && (
            <button
              disabled={loading}
              onClick={() => updateStatus({ status: "atendido" })}
              className="btn btn-primary"
            >
              Marcar atendido
            </button>
          )}
          {isActive && (
            <button
              disabled={loading}
              onClick={() => updateStatus({ status: "cancelado" })}
              className="btn"
              style={{ backgroundColor: "#fee2e2", color: "#b91c1c" }}
            >
              Cancelar turno
            </button>
          )}
          {hasDeposit && appointment.payment_status !== "pagado" && (
            <button
              disabled={loading}
              onClick={() => updateStatus({ payment_status: "pagado" })}
              className="btn btn-outline"
            >
              Marcar sena pagada
            </button>
          )}
          {isActive && (
            <button
              disabled={loading}
              onClick={() => updateStatus({ is_urgent: !appointment.is_urgent })}
              className="btn btn-outline"
            >
              {appointment.is_urgent ? "Quitar urgente" : "Marcar urgente"}
            </button>
          )}
        </div>

        <button onClick={onClose} className="btn btn-ghost mt-4 w-full">
          Cerrar
        </button>
      </div>
    </div>
  );
}
