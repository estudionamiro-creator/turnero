"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function MercadoPagoForm({ professional }) {
  const supabase = createClient();
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [connected, setConnected] = useState(Boolean(professional.mp_connected));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (!token.trim()) {
      setError("Pega tu Access Token de Mercado Pago.");
      return;
    }

    setSaving(true);
    const { error: upsertError } = await supabase.from("professional_payment_credentials").upsert(
      {
        professional_id: professional.id,
        mp_access_token: token.trim(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "professional_id" }
    );

    if (!upsertError) {
      await supabase.from("professionals").update({ mp_connected: true }).eq("id", professional.id);
    }
    setSaving(false);

    if (upsertError) {
      setError("No pudimos guardar el token. Revisalo e intenta de nuevo.");
      return;
    }
    setToken("");
    setConnected(true);
    setMessage("Mercado Pago conectado.");
  }

  async function handleDisconnect() {
    if (!confirm("¿Desconectar Mercado Pago? Los pacientes van a volver a ver el alias manual.")) {
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    await supabase.from("professional_payment_credentials").delete().eq("professional_id", professional.id);
    const { error: updateError } = await supabase
      .from("professionals")
      .update({ mp_connected: false })
      .eq("id", professional.id);
    setSaving(false);

    if (updateError) {
      setError("No pudimos desconectar. Intenta de nuevo.");
      return;
    }
    setConnected(false);
    setMessage("Mercado Pago desconectado.");
  }

  return (
    <div className="card space-y-4 p-6">
      <div>
        <h2 className="font-serif text-lg font-bold text-ink">Mercado Pago</h2>
        <p className="mt-1 text-sm text-ink/60">
          Conecta tu cuenta para que la sena se cobre sola con un link de pago, en vez
          de pedirle al paciente que transfiera a mano. La plata llega directo a tu
          cuenta de Mercado Pago, HoraLibre! no la toca en ningun momento.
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

      {connected ? (
        <div className="flex items-center justify-between rounded-lg border border-brand-200 bg-brand-50 px-4 py-3">
          <span className="text-sm font-semibold text-brand-800">✅ Conectado</span>
          <button
            type="button"
            onClick={handleDisconnect}
            disabled={saving}
            className="btn btn-outline px-3 py-1.5 text-sm"
          >
            Desconectar
          </button>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="label">Access Token de produccion</label>
            <input
              type="password"
              className="input"
              placeholder="APP_USR-..."
              value={token}
              onChange={(e) => setToken(e.target.value)}
              autoComplete="off"
            />
            <p className="mt-1 text-xs text-ink/50">
              Lo encontras en{" "}
              <a
                href="https://www.mercadopago.com.ar/developers/panel/app"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                tu panel de Mercado Pago para desarrolladores
              </a>
              , dentro de tu aplicacion → Credenciales de produccion → Access Token.
              Nunca lo compartas fuera de aca.
            </p>
          </div>
          <button type="submit" disabled={saving} className="btn btn-primary">
            {saving ? "Guardando..." : "Conectar Mercado Pago"}
          </button>
        </form>
      )}
    </div>
  );
}
