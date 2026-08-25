"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { DIAS_SEMANA } from "@/lib/dates";

let tempId = 0;
function newBlock(dayOfWeek) {
  tempId += 1;
  return {
    _key: `new-${tempId}`,
    id: null,
    day_of_week: dayOfWeek,
    start_time: "09:00",
    end_time: "13:00",
  };
}

export default function AvailabilityEditor({ professionalId, initialAvailability }) {
  const supabase = createClient();
  const [blocks, setBlocks] = useState(
    initialAvailability.map((b) => ({
      _key: b.id,
      id: b.id,
      day_of_week: b.day_of_week,
      start_time: b.start_time?.slice(0, 5) || "09:00",
      end_time: b.end_time?.slice(0, 5) || "13:00",
    }))
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function updateBlock(key, field, value) {
    setBlocks((prev) => prev.map((b) => (b._key === key ? { ...b, [field]: value } : b)));
  }

  function addBlock(dayOfWeek) {
    setBlocks((prev) => [...prev, newBlock(dayOfWeek)]);
  }

  function removeBlock(key) {
    setBlocks((prev) => prev.filter((b) => b._key !== key));
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    setMessage("");

    for (const b of blocks) {
      if (b.start_time >= b.end_time) {
        setError("El horario de inicio debe ser anterior al de fin en todos los bloques.");
        setSaving(false);
        return;
      }
    }

    // Reemplazamos todos los bloques del profesional por los actuales.
    const { error: deleteError } = await supabase
      .from("weekly_availability")
      .delete()
      .eq("professional_id", professionalId);

    if (deleteError) {
      setError("No pudimos guardar la disponibilidad.");
      setSaving(false);
      return;
    }

    if (blocks.length > 0) {
      const rows = blocks.map((b) => ({
        professional_id: professionalId,
        day_of_week: b.day_of_week,
        start_time: `${b.start_time}:00`,
        end_time: `${b.end_time}:00`,
      }));
      const { data, error: insertError } = await supabase
        .from("weekly_availability")
        .insert(rows)
        .select();

      if (insertError) {
        setError("No pudimos guardar la disponibilidad.");
        setSaving(false);
        return;
      }

      setBlocks(
        data.map((b) => ({
          _key: b.id,
          id: b.id,
          day_of_week: b.day_of_week,
          start_time: b.start_time.slice(0, 5),
          end_time: b.end_time.slice(0, 5),
        }))
      );
    }

    setMessage("Disponibilidad guardada.");
    setSaving(false);
  }

  return (
    <div className="card space-y-5 p-6">
      <div>
        <h2 className="font-serif text-lg font-bold text-ink">Disponibilidad semanal</h2>
        <p className="mt-1 text-sm text-ink/60">
          Agrega uno o mas bloques horarios por dia. Podes tener varios bloques el
          mismo dia (por ejemplo manana y tarde).
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-800">
          {message}
        </div>
      )}

      <div className="space-y-4">
        {DIAS_SEMANA.map((dayName, dayIndex) => {
          const dayBlocks = blocks.filter((b) => b.day_of_week === dayIndex);
          return (
            <div key={dayIndex} className="rounded-lg border border-ink/10 p-3">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-ink">{dayName}</p>
                <button
                  type="button"
                  onClick={() => addBlock(dayIndex)}
                  className="text-sm font-semibold text-brand-700"
                >
                  + Agregar bloque
                </button>
              </div>

              {dayBlocks.length === 0 ? (
                <p className="mt-2 text-sm text-ink/40">Sin atencion este dia.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {dayBlocks.map((b) => (
                    <div key={b._key} className="flex items-center gap-2">
                      <input
                        type="time"
                        className="input"
                        value={b.start_time}
                        onChange={(e) => updateBlock(b._key, "start_time", e.target.value)}
                      />
                      <span className="text-ink/40">a</span>
                      <input
                        type="time"
                        className="input"
                        value={b.end_time}
                        onChange={(e) => updateBlock(b._key, "end_time", e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => removeBlock(b._key)}
                        className="text-sm font-semibold text-red-500"
                      >
                        Quitar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="btn btn-accent w-full py-2.5"
      >
        {saving ? "Guardando..." : "Guardar disponibilidad"}
      </button>
    </div>
  );
}
