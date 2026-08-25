import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente de Supabase con la Service Role Key (bypassea RLS por completo).
 *
 * USO EXCLUSIVO en Route Handlers (src/app/api/.../route.js), que corren
 * siempre del lado del servidor en Vercel. NUNCA lo importes desde un
 * componente con "use client", y NUNCA expongas SUPABASE_SERVICE_ROLE_KEY
 * con el prefijo NEXT_PUBLIC_ (eso la mandaria al navegador).
 *
 * Se usa puntualmente para leer/escribir tablas que a proposito no tienen
 * lectura publica (ej: professional_payment_credentials) desde flujos que
 * corren sin sesion de usuario (el paciente pagando, o el webhook de
 * Mercado Pago).
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno."
    );
  }

  return createSupabaseClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
