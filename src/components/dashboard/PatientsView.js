"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDateShort } from "@/lib/dates";
import { exportPatientsToExcel } from "@/lib/exportExcel";

export default function PatientsView({ professional }) {
  const supabase = useMemo(() => createClient(), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [appointments, setAppointments] = useState([]);
  const [notesByPhone, setNotesByPhone] = useState({});
  const [search, setSearch] = useState("");
  const [openPhone, setOpenPhone] = useState(null);
  const [draftNotes, setDraftNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");

      const [{ data: appts, error: apptsError }, { data: patientRows, error: patientsError }] =
        await Promise.all([
          supabase
            .from("appointments")
            .select(
              "patient_name, patient_phone, patient_email, patient_dni, obra_social, is_particular, status, start_at"
            )
            .eq("professional_id", professional.id)
            .order("start_at", { ascending: true }),
          supabase.from("patients").select("*").eq("professional_id", professional.id),
        ]);

      if (!active) return;

      if (apptsError || patientsError) {
        setError("No pudimos cargar el fichero de pacientes.");
        setLoading(false);
        return;
      }

      setAppointments(appts || []);
      const notesMap = {};
      (patientRows || []).forEach((p) => {
        notesMap[p.phone] = p.notes || "";
      });
      setNotesByPhone(notesMap);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [professional.id]);

  const patients = useMemo(() => {
    const map = new Map();
    appointments.forEach((a) => {
      const phone = a.patient_phone;
      if (!phone) return;
      if (!map.has(phone)) {
        map.set(phone, {
          phone,
          name: a.patient_name,
          email: a.patient_email || "",
          dni: a.patient_dni || "",
          lastCoverage: a.is_particular ? "Particular" : a.obra_social || "Obra social",
          visitCount: 0,
          firstVisit: a.start_at,
          lastVisit: a.start_at,
        });
      }
      const entry = map.get(phone);
      // Los datos mas recientes ganan (nombre, email, dni, cobertura pueden cambiar).
      if (new Date(a.start_at) >= new Date(entry.lastVisit)) {
        entry.name = a.patient_name || entry.name;
        entry.email = a.patient_email || entry.email;
        entry.dni = a.patient_dni || entry.dni;
        entry.lastCoverage = a.is_particular ? "Particular" : a.obra_social || "Obra social";
        entry.lastVisit = a.start_at;
      }
      if (new Date(a.start_at) < new Date(entry.firstVisit)) {
        entry.firstVisit = a.start_at;
      }
      if (a.status !== "cancelado") {
        entry.visitCount += 1;
      }
    });

    return Array.from(map.values())
      .map((p) => ({ ...p, notes: notesByPhone[p.phone] || "" }))
      .sort((a, b) => new Date(b.lastVisit) - new Date(a.lastVisit));
  }, [appointments, notesByPhone]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) => p.name?.toLowerCase().includes(q) || p.phone.includes(q)
    );
  }, [patients, search]);

  function openNotes(patient) {
    setOpenPhone(patient.phone === openPhone ? null : patient.phone);
    setDraftNotes(patient.notes || "");
  }

  async function saveNotes(patient) {
    setSaving(true);
    const { error: upsertError } = await supabase
      .from("patients")
      .upsert(
        {
          professional_id: professional.id,
          phone: patient.phone,
          name: patient.name,
          notes: draftNotes,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "professional_id,phone" }
      );
    setSaving(false);
    if (!upsertError) {
      setNotesByPhone((prev) => ({ ...prev, [patient.phone]: draftNotes }));
      setOpenPhone(null);
    }
  }

  if (loading) return <p className="text-sm text-ink/40">Cargando pacientes...</p>;
  if (error)
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
        {error}
      </div>
    );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          placeholder="Buscar por nombre o telefono..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input max-w-xs"
        />
        <button
          onClick={() => exportPatientsToExcel(filtered)}
          disabled={filtered.length === 0}
          className="btn btn-outline px-3 py-1.5"
        >
          ⬇ Exportar pacientes a Excel
        </button>
      </div>

      {filtered.length === 0 && (
        <p className="text-sm text-ink/40">Todavia no hay pacientes cargados.</p>
      )}

      <div className="space-y-2">
        {filtered.map((p) => (
          <div key={p.phone} className="card">
            <button
              onClick={() => openNotes(p)}
              className="flex w-full flex-wrap items-center justify-between gap-3 text-left"
            >
              <div>
                <p className="font-semibold text-ink">{p.name || "(sin nombre)"}</p>
                <p className="text-sm text-ink/50">
                  {p.phone} · {p.lastCoverage}
                  {p.dni && ` · DNI ${p.dni}`}
                </p>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span
                  className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    p.visitCount > 1
                      ? "border-brand-200 bg-brand-50 text-brand-800"
                      : "border-clay-200 bg-clay-50 text-clay-800"
                  }`}
                >
                  {p.visitCount > 1 ? "Habitual" : "Nuevo"}
                </span>
                <span className="text-ink/50">
                  {p.visitCount} {p.visitCount === 1 ? "turno" : "turnos"}
                </span>
                <span className="hidden text-ink/40 sm:inline">
                  Ultima visita: {formatDateShort(p.lastVisit)}
                </span>
              </div>
            </button>

            {openPhone === p.phone && (
              <div className="mt-3 border-t border-ink/10 pt-3">
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-ink/70">
                    Notas / ficha (privado, solo vos lo ves)
                  </span>
                  <textarea
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    rows={3}
                    className="input w-full"
                    placeholder="Ej: alergica a la penicilina, prefiere turnos por la manana..."
                  />
                </label>
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={() => saveNotes(p)}
                    disabled={saving}
                    className="btn btn-primary px-3 py-1.5"
                  >
                    {saving ? "Guardando..." : "Guardar nota"}
                  </button>
                  <button onClick={() => setOpenPhone(null)} className="btn btn-ghost px-3 py-1.5">
                    Cerrar
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
