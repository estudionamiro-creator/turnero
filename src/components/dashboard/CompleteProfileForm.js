"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { slugify } from "@/lib/utils";

export default function CompleteProfileForm({ user }) {
  const router = useRouter();
  const supabase = createClient();
  const meta = user.user_metadata || {};

  const [form, setForm] = useState({
    name: meta.name || "",
    specialty: meta.specialty || "",
    slug: meta.slug || "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!form.name || !form.specialty || !form.slug) {
      setError("Completa todos los campos.");
      return;
    }

    setLoading(true);
    const { error: insertError } = await supabase.from("professionals").insert({
      user_id: user.id,
      name: form.name,
      specialty: form.specialty,
      slug: form.slug,
    });
    setLoading(false);

    if (insertError) {
      if (insertError.message?.toLowerCase().includes("duplicate")) {
        setError("Ese link ya esta en uso. Elegi otro.");
      } else {
        setError(insertError.message);
      }
      return;
    }

    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 p-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      <div>
        <label className="label">Nombre del profesional / consultorio</label>
        <input
          type="text"
          required
          className="input"
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
        />
      </div>
      <div>
        <label className="label">Especialidad</label>
        <input
          type="text"
          required
          className="input"
          value={form.specialty}
          onChange={(e) => update("specialty", e.target.value)}
        />
      </div>
      <div>
        <label className="label">Tu link publico</label>
        <div className="flex items-center overflow-hidden rounded-lg border-2 border-ink/10 bg-white focus-within:border-brand-500">
          <span className="whitespace-nowrap bg-brand-50 px-3 py-2 text-sm text-brand-700">
            horalibre.app/
          </span>
          <input
            type="text"
            required
            className="w-full border-0 px-2 py-2 text-sm outline-none"
            value={form.slug}
            onChange={(e) => update("slug", slugify(e.target.value))}
          />
        </div>
      </div>
      <button type="submit" disabled={loading} className="btn btn-accent w-full py-2.5">
        {loading ? "Guardando..." : "Crear mi pagina de turnos"}
      </button>
    </form>
  );
}
