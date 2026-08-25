"use client";

import { createBrowserClient } from "@supabase/ssr";

// Si todavia no configuraste las variables de entorno (por ejemplo, durante
// el build inicial antes de cargar tu proyecto real de Supabase), usamos
// valores de relleno para que la app compile y renderice igual. Cualquier
// llamada real a Supabase fallara con un error de red claro hasta que
// cargues NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY.
const FALLBACK_URL = "https://placeholder.supabase.co";
const FALLBACK_ANON_KEY = "placeholder-anon-key";

/**
 * Cliente de Supabase para usar en Client Components.
 * Usa la anon key publica: toda la seguridad real vive en las
 * politicas RLS y en las funciones RPC (SECURITY DEFINER) de supabase/schema.sql.
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || FALLBACK_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || FALLBACK_ANON_KEY;

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    // eslint-disable-next-line no-console
    console.warn(
      "HoraLibre!: faltan NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY. " +
        "Configuralas en .env.local (o en Vercel) para conectar con tu proyecto real."
    );
  }

  return createBrowserClient(url, anonKey);
}
