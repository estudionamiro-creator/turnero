import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const VALID_STATUSES = ["pendiente", "aprobado", "rechazado"];

// Aprueba/rechaza un profesional. Verificamos SIEMPRE del lado del servidor
// que quien llama es el email admin (nunca confiamos en nada que mande el
// navegador para decidir esto) antes de tocar la base con permisos elevados.
export async function POST(request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const userEmail = (user?.email || "").trim().toLowerCase();

  if (!user || !adminEmail || userEmail !== adminEmail) {
    return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Solicitud invalida." }, { status: 400 });
  }

  const { professionalId, status } = body || {};
  if (!professionalId || !VALID_STATUSES.includes(status)) {
    return NextResponse.json({ error: "Datos invalidos." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("professionals")
    .update({ status })
    .eq("id", professionalId)
    .select("id, status")
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json({ error: "No pudimos actualizar el estado." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, status: data.status });
}
