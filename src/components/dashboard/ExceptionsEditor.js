"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDateShort } from "@/lib/dates";

export default function ExceptionsEditor({ professionalId, initialExceptions }) {
  const supabase = createClient();
  const [exceptions, setExceptions] = useState(initialExceptions);
  const [newDate, setNewDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleAdd(e) {
    e.preventDefault();
    setError("");
    if (!newDate) return;

    setSaving(true);
    const { data, error: insertError } = await supabase
      .from("schedule_exceptions")
      .insert({ professional_id: professionalId, date: newDate, is_blocked: true })
      .select()
      .single();
    setSaving(false);

    if (insertError) {
      setError(
        insertError.message?.toLowerCase().includes("duplicate")
          ? "Esa fecha ya esta marcada como no laborable."
          : "No pudimos agregar la fecha."
      );
      return;
    }

    setExceptions((prev) => [...prev, data].sort((a, b) => (a.date < b.date ? -1 : 1)));
    setNewDate("");
  }

  async function handleRemove(id) {
    const { error: deleteError } = await supabase
      .from("schedule_exceptions")
      .delete()
      .eq("id", id);
    if (!deleteError) {
      setExceptions((prev) => prev.filter((e) => e.id !== id));
    }
  }

  return (
    <div className="card space-y-5 p-6">
      <div>
        <h2 className="font-serif text-lg font-bold text-ink">Dias no laborables</h2>
        <p className="mt-1 text-sm text-ink/60">
          Feriados, vacaciones o cualquier dia puntual en el que no atiendas, aunque
          caiga dentro de tu disponibilidad semanal habitual.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-2">
        <div>
          <label className="label">Fecha</label>
          <input
            type="date"
            required
            className="input"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
          />
        </div>
        <button type="submit" disabled={saving} className="btn btn-primary">
          Agregar
        </button>
      </form>

      {exceptions.length === 0 ? (
        <p className="text-sm text-ink/40">No cargaste dias no laborables todavia.</p>
      ) : (
        <ul className="divide-y divide-ink/10">
          {exceptions.map((exc) => (
            <li key={exc.id} className="flex items-center justify-between py-2">
              <span className="text-sm font-medium text-ink">
                {formatDateShort(`${exc.date}T12:00:00-03:00`)}
              </span>
              <button
                onClick={() => handleRemove(exc.id)}
                className="text-sm font-semibold text-red-500"
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
