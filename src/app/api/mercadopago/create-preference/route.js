import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Crea una "preferencia" de pago en Mercado Pago para la sena de un turno
// puntual, usando el Access Token PROPIO del profesional (guardado en
// professional_payment_credentials). Corre en el servidor: el token nunca
// llega al navegador del paciente.
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Solicitud invalida." }, { status: 400 });
  }

  const code = String(body?.code || "").trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ error: "Falta el codigo de turno." }, { status: 400 });
  }

  let supabase;
  try {
    supabase = createAdminClient();
  } catch {
    return NextResponse.json(
      { error: "El servidor no tiene configurado Mercado Pago todavia." },
      { status: 500 }
    );
  }

  const { data: appointment, error: apptError } = await supabase
    .from("appointments")
    .select("id, code, professional_id, status, payment_status")
    .eq("code", code)
    .maybeSingle();

  if (apptError || !appointment) {
    return NextResponse.json({ error: "No encontramos ese turno." }, { status: 404 });
  }
  if (!["reservado", "reprogramado"].includes(appointment.status)) {
    return NextResponse.json({ error: "Ese turno ya no esta activo." }, { status: 400 });
  }
  if (appointment.payment_status !== "pendiente") {
    return NextResponse.json(
      { error: "Ese turno no tiene una sena pendiente de pago." },
      { status: 400 }
    );
  }

  const { data: professional, error: profError } = await supabase
    .from("professionals")
    .select("id, name, slug, price, deposit_percent, mp_connected")
    .eq("id", appointment.professional_id)
    .maybeSingle();

  if (profError || !professional || !professional.mp_connected) {
    return NextResponse.json(
      { error: "Este consultorio todavia no conecto Mercado Pago." },
      { status: 400 }
    );
  }

  const { data: credentials, error: credError } = await supabase
    .from("professional_payment_credentials")
    .select("mp_access_token")
    .eq("professional_id", professional.id)
    .maybeSingle();

  if (credError || !credentials?.mp_access_token) {
    return NextResponse.json(
      { error: "No pudimos obtener las credenciales de pago de este consultorio." },
      { status: 400 }
    );
  }

  const amount = Math.round(
    ((Number(professional.price) || 0) * (Number(professional.deposit_percent) || 0)) / 100
  );
  if (!amount || amount <= 0) {
    return NextResponse.json(
      { error: "El consultorio no tiene un monto de sena valido configurado." },
      { status: 400 }
    );
  }

  const origin = request.headers.get("origin") || new URL(request.url).origin;
  const misTurnosUrl = `${origin}/${professional.slug}/mis-turnos`;
  const notificationUrl = `${origin}/api/mercadopago/webhook?code=${encodeURIComponent(code)}`;

  const preferenceBody = {
    items: [
      {
        title: `Sena turno ${code} - ${professional.name}`,
        quantity: 1,
        currency_id: "ARS",
        unit_price: amount,
      },
    ],
    external_reference: code,
    notification_url: notificationUrl,
    back_urls: {
      success: misTurnosUrl,
      pending: misTurnosUrl,
      failure: misTurnosUrl,
    },
    auto_return: "approved",
  };

  let mpResponse;
  try {
    mpResponse = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${credentials.mp_access_token}`,
      },
      body: JSON.stringify(preferenceBody),
    });
  } catch {
    return NextResponse.json(
      { error: "No pudimos conectar con Mercado Pago. Intenta de nuevo." },
      { status: 502 }
    );
  }

  const mpData = await mpResponse.json().catch(() => null);

  if (!mpResponse.ok || !mpData?.init_point) {
    return NextResponse.json(
      { error: mpData?.message || "Mercado Pago rechazo la solicitud de pago." },
      { status: 400 }
    );
  }

  return NextResponse.json({ init_point: mpData.init_point });
}
