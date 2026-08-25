"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { slugify } from "@/lib/utils";

const MODALIDADES = [
  { value: "presencial", label: "Presencial" },
  { value: "online", label: "Online" },
  { value: "ambas", label: "Presencial y online" },
];

export default function GeneralForm({ professional }) {
  const router = useRouter();
  const supabase = createClient();

  const [form, setForm] = useState({
    name: professional.name || "",
    specialty: professional.specialty || "",
    slug: professional.slug || "",
    photo_url: professional.photo_url || "",
    modality: professional.modality || "presencial",
    address: professional.address || "",
    whatsapp: professional.whatsapp || "",
    instagram: professional.instagram || "",
    price: professional.price ?? "",
    deposit_percent: professional.deposit_percent ?? 50,
    deposit_alias: professional.deposit_alias || "",
    deposit_window_hours: professional.deposit_window_hours ?? 12,
    slot_duration_minutes: professional.slot_duration_minutes ?? 30,
    form_email: professional.form_email || false,
    form_obra_social: professional.form_obra_social || false,
    form_motivo: professional.form_motivo || false,
    form_orden: professional.form_orden || false,
    form_dni: professional.form_dni ?? true,
    custom_field_label: professional.custom_field_label || "",
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);

    const payload = {
      name: form.name,
      specialty: form.specialty,
      slug: form.slug,
      photo_url: form.photo_url || null,
      modality: form.modality,
      address: form.address || null,
      whatsapp: form.whatsapp || null,
      instagram: form.instagram || null,
      price: form.price === "" ? null : Number(form.price),
      deposit_percent: Number(form.deposit_percent) || 0,
      deposit_alias: form.deposit_alias || null,
      deposit_window_hours: Number(form.deposit_window_hours) || 12,
      slot_duration_minutes: Number(form.slot_duration_minutes) || 30,
      form_email: form.form_email,
      form_obra_social: form.form_obra_social,
      form_motivo: form.form_motivo,
      form_orden: form.form_orden,
      form_dni: form.form_dni,
      custom_field_label: form.custom_field_label.trim() || null,
    };

    const { error: updateError } = await supabase
      .from("professionals")
      .update(payload)
      .eq("id", professional.id);

    setSaving(false);

    if (updateError) {
      setError(
        updateError.message?.toLowerCase().includes("duplicate")
          ? "Ese link publico ya esta en uso por otro consultorio."
          : updateError.message
      );
      return;
    }

    setMessage("Datos guardados.");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-5 p-6">
      <h2 className="font-serif text-lg font-bold text-ink">Datos del consultorio</h2>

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

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Nombre</label>
          <input
            className="input"
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label">Especialidad</label>
          <input
            className="input"
            value={form.specialty}
            onChange={(e) => update("specialty", e.target.value)}
            required
          />
        </div>
      </div>

      <div>
        <label className="label">Link publico</label>
        <div className="flex items-center overflow-hidden rounded-lg border-2 border-ink/10 bg-white focus-within:border-brand-500">
          <span className="whitespace-nowrap bg-brand-50 px-3 py-2 text-sm text-brand-700">
            horalibre.app/
          </span>
          <input
            className="w-full border-0 px-2 py-2 text-sm outline-none"
            value={form.slug}
            onChange={(e) => update("slug", slugify(e.target.value))}
            required
          />
        </div>
      </div>

      <div>
        <label className="label">URL de foto (opcional)</label>
        <input
          className="input"
          value={form.photo_url}
          onChange={(e) => update("photo_url", e.target.value)}
          placeholder="https://..."
        />
      </div>

      <div>
        <label className="label">Modalidad</label>
        <div className="flex gap-2">
          {MODALIDADES.map((m) => (
            <button
              type="button"
              key={m.value}
              onClick={() => update("modality", m.value)}
              className={`btn flex-1 ${form.modality === m.value ? "btn-primary" : "btn-outline"}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Direccion</label>
          <input
            className="input"
            value={form.address}
            onChange={(e) => update("address", e.target.value)}
          />
        </div>
        <div>
          <label className="label">WhatsApp (con codigo de pais)</label>
          <input
            className="input"
            placeholder="5491123456789"
            value={form.whatsapp}
            onChange={(e) => update("whatsapp", e.target.value)}
          />
        </div>
        <div>
          <label className="label">Instagram (@usuario)</label>
          <input
            className="input"
            placeholder="@tuconsultorio"
            value={form.instagram}
            onChange={(e) => update("instagram", e.target.value)}
          />
        </div>
        <div>
          <label className="label">Precio de la consulta (ARS)</label>
          <input
            type="number"
            min="0"
            className="input"
            value={form.price}
            onChange={(e) => update("price", e.target.value)}
          />
        </div>
      </div>

      <hr className="border-ink/10" />

      <h3 className="font-semibold text-ink">Sena para pacientes particulares</h3>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label">Porcentaje de sena</label>
          <input
            type="number"
            min="0"
            max="100"
            className="input"
            value={form.deposit_percent}
            onChange={(e) => update("deposit_percent", e.target.value)}
          />
        </div>
        <div>
          <label className="label">Alias para transferir</label>
          <input
            className="input"
            placeholder="tu.alias.mp"
            value={form.deposit_alias}
            onChange={(e) => update("deposit_alias", e.target.value)}
          />
        </div>
        <div>
          <label className="label">Ventana de pago (horas)</label>
          <input
            type="number"
            min="1"
            className="input"
            value={form.deposit_window_hours}
            onChange={(e) => update("deposit_window_hours", e.target.value)}
          />
        </div>
      </div>
      <p className="text-xs text-ink/50">
        Si dejas el alias vacio, los turnos particulares no van a pedir sena. Si lo
        cargas, el sistema libera automaticamente el turno si no se confirma el
        pago dentro de la ventana de horas indicada.
      </p>

      <hr className="border-ink/10" />

      <h3 className="font-semibold text-ink">Turnos</h3>
      <div>
        <label className="label">Duracion de cada turno (minutos)</label>
        <input
          type="number"
          min="5"
          step="5"
          className="input max-w-[160px]"
          value={form.slot_duration_minutes}
          onChange={(e) => update("slot_duration_minutes", e.target.value)}
        />
      </div>

      <hr className="border-ink/10" />

      <h3 className="font-semibold text-ink">Datos que pide el formulario de reserva</h3>
      <p className="text-xs text-ink/50">
        Nombre y telefono siempre se piden. Elegi que mas necesitas.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {[
          ["form_dni", "DNI del paciente"],
          ["form_email", "Email del paciente"],
          ["form_obra_social", "Obra social / particular"],
          ["form_orden", "Numero de orden (si tiene obra social)"],
          ["form_motivo", "Motivo de la consulta"],
        ].map(([field, label]) => (
          <label
            key={field}
            className="flex items-center gap-2 rounded-lg border border-ink/10 px-3 py-2 text-sm"
          >
            <input
              type="checkbox"
              checked={form[field]}
              onChange={(e) => update(field, e.target.checked)}
            />
            {label}
          </label>
        ))}
      </div>

      <div>
        <label className="label">Campo adicional para tu especialidad (opcional)</label>
        <input
          className="input"
          placeholder='Ej: "Zona a tratar", "Peso actual", "Motivo del control"...'
          value={form.custom_field_label}
          onChange={(e) => update("custom_field_label", e.target.value)}
        />
        <p className="mt-1 text-xs text-ink/50">
          Si completas esto, va a aparecer como un campo mas en el formulario de
          reserva, con el nombre que le pongas aca. Dejalo vacio si no lo necesitas.
        </p>
      </div>

      <button type="submit" disabled={saving} className="btn btn-accent w-full py-2.5">
        {saving ? "Guardando..." : "Guardar cambios"}
      </button>
    </form>
  );
}
