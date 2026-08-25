"use client";

import { useState } from "react";
import { formatDateShort } from "@/lib/dates";
import { formatCurrencyArs } from "@/lib/utils";

const STATUS_LABELS = {
  pendiente: "Pendiente",
  aprobado: "Aprobado",
  rechazado: "Rechazado",
};

const STATUS_STYLES = {
  pendiente: "border-clay-300 bg-clay-50 text-clay-800",
  aprobado: "border-brand-200 bg-brand-50 text-brand-800",
  rechazado: "border-red-200 bg-red-50 text-red-700",
};

export default function AdminProfessionalsList({ initialProfessionals }) {
  const [professionals, setProfessionals] = useState(initialProfessionals);
  const [loadingId, setLoadingId] = useState(null);
  const [error, setError] = useState("");

  async function setStatus(professionalId, status) {
    setLoadingId(professionalId);
    setError("");
    try {
      const res = await fetch("/api/admin/set-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ professionalId, status }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "No pudimos actualizar el estado.");
        setLoadingId(null);
        return;
      }
      setProfessionals((prev) =>
        prev.map((p) => (p.id === professionalId ? { ...p, status } : p))
      );
    } catch {
      setError("No pudimos conectar con el servidor.");
    }
    setLoadingId(null);
  }

  if (professionals.length === 0) {
    return <p className="text-sm text-ink/40">Todavia no hay profesionales registrados.</p>;
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {professionals.map((p) => (
        <div key={p.id} className="card flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <p className="font-semibold text-ink">{p.name}</p>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  STATUS_STYLES[p.status] || ""
                }`}
              >
                {STATUS_LABELS[p.status] || p.status}
              </span>
            </div>
            <p className="text-sm text-ink/50">
              {p.specialty} · /{p.slug}
              {p.whatsapp && ` · ${p.whatsapp}`}
              {p.price != null && ` · ${formatCurrencyArs(p.price)}`}
            </p>
            <p className="text-xs text-ink/40">Registrado el {formatDateShort(p.created_at)}</p>
          </div>

          <div className="flex gap-2">
            {p.status !== "aprobado" && (
              <button
                disabled={loadingId === p.id}
                onClick={() => setStatus(p.id, "aprobado")}
                className="btn btn-primary px-3 py-1.5 text-sm"
              >
                Aprobar
              </button>
            )}
            {p.status !== "rechazado" && (
              <button
                disabled={loadingId === p.id}
                onClick={() => setStatus(p.id, "rechazado")}
                className="btn px-3 py-1.5 text-sm"
                style={{ backgroundColor: "#fee2e2", color: "#b91c1c" }}
              >
                Rechazar
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
