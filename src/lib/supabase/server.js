import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Ver nota en lib/supabase/client.js: usamos un valor de relleno para que la
// app compile aunque todavia no hayas cargado las variables de entorno reales.
const FALLBACK_URL = "https://placeholder.supabase.co";
const FALLBACK_ANON_KEY = "placeholder-anon-key";

/**
 * Cliente de Supabase para usar en Server Components, Server Actions y Route Handlers.
 * Lee/escribe la sesion desde las cookies de Next.js.
 */
export function createClient() {
  const cookieStore = cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || FALLBACK_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || FALLBACK_ANON_KEY;

  return createServerClient(
    url,
    anonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Se puede ignorar si se llama desde un Server Component:
            // el middleware ya se encarga de refrescar la sesion.
          }
        },
      },
    }
  );
}
