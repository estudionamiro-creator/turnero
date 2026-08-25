"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { slugify } from "@/lib/utils";

export default function SignupForm() {
  const router = useRouter();
  const supabase = createClient();

  const [form, setForm] = useState({
    email: "",
    password: "",
    name: "",
    specialty: "",
    slug: "",
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pendingConfirmation, setPendingConfirmation] = useState(false);

  function update(field, value) {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "name" && !slugTouched) {
        next.slug = slugify(value);
      }
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!form.email || !form.password || !form.name || !form.specialty || !form.slug) {
      setError("Completa todos los campos.");
      return;
    }
    if (form.password.length < 6) {
      setError("La contrasena debe tener al menos 6 caracteres.");
      return;
    }

    setLoading(true);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          data: {
            name: form.name,
            specialty: form.specialty,
            slug: form.slug,
          },
          emailRedirectTo: origin ? `${origin}/dashboard` : undefined,
        },
      });

      if (signUpError) {
        if (signUpError.message?.toLowerCase().includes("already registered")) {
          setError("Ese email ya tiene una cuenta. Proba iniciar sesion.");
        } else {
          setError(signUpError.message || "No se pudo crear la cuenta.");
        }
        setLoading(false);
        return;
      }

      if (data.session) {
        // Confirmacion de email deshabilitada en el proyecto: ya tenemos sesion,
        // creamos el consultorio de una.
        const { error: insertError } = await supabase.from("professionals").insert({
          user_id: data.user.id,
          name: form.name,
          specialty: form.specialty,
          slug: form.slug,
        });

        if (insertError) {
          if (insertError.message?.toLowerCase().includes("duplicate")) {
            setError(
              "Ese link (" + form.slug + ") ya esta en uso. Elegi otro y volve a intentar desde tu panel."
            );
          } else {
            setError(insertError.message);
          }
          setLoading(false);
          router.push("/dashboard");
          return;
        }

        router.push("/dashboard");
        return;
      }

      // El proyecto tiene confirmacion de email activada: no hay sesion todavia.
      setPendingConfirmation(true);
      setLoading(false);
    } catch (err) {
      setError(err.message || "Ocurrio un error inesperado.");
      setLoading(false);
    }
  }

  if (pendingConfirmation) {
    return (
      <div className="card p-6 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-brand-700">
          ✉️
        </div>
        <h2 className="font-serif text-xl font-bold text-ink">Revisa tu email</h2>
        <p className="mt-2 text-sm text-ink/70">
          Te enviamos un correo a <strong>{form.email}</strong> para confirmar tu
          cuenta. Una vez confirmada, iniciá sesión y vamos a terminar de armar tu
          consultorio automaticamente.
        </p>
        <Link href="/login" className="btn btn-primary mt-5 w-full">
          Ir a iniciar sesion
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4 p-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div>
        <label className="label">Email</label>
        <input
          type="email"
          required
          className="input"
          value={form.email}
          onChange={(e) => update("email", e.target.value)}
          placeholder="vos@ejemplo.com"
        />
      </div>

      <div>
        <label className="label">Contrasena</label>
        <input
          type="password"
          required
          minLength={6}
          className="input"
          value={form.password}
          onChange={(e) => update("password", e.target.value)}
          placeholder="Minimo 6 caracteres"
        />
      </div>

      <hr className="border-ink/10" />

      <div>
        <label className="label">Nombre del profesional / consultorio</label>
        <input
          type="text"
          required
          className="input"
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
          placeholder="Dra. Ana Perez"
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
          placeholder="Dermatologia"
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
            onChange={(e) => {
              setSlugTouched(true);
              update("slug", slugify(e.target.value));
            }}
            placeholder="dra-perez"
          />
        </div>
      </div>

      <button type="submit" disabled={loading} className="btn btn-accent w-full py-2.5">
        {loading ? "Creando cuenta..." : "Crear mi cuenta"}
      </button>

      <p className="text-center text-sm text-ink/60">
        Ya tenes cuenta?{" "}
        <Link href="/login" className="font-semibold text-brand-700">
          Iniciar sesion
        </Link>
      </p>
    </form>
  );
}
