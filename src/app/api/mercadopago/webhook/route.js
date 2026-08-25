import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Mercado Pago llama a esta URL cuando cambia el estado de un pago.
// Le pasamos el codigo de turno como query param al crear la preferencia
// (?code=ABC123), asi sabemos siempre a que profesional pertenece sin
// tener que "adivinar" con que token consultar el pago.
export async function POST(request) {
  return handleNotification(request);
}

export async function GET(request) {
  return handleNotification(request);
}

async function handleNotification(request) {
  const url = new URL(request.url);
  const code = (url.searchParams.get("code") || "").trim().toUpperCase();

  let paymentId = url.searchParams.get("data.id") || url.searchParams.get("id");
  let topic = url.searchParams.get("type") || url.searchParams.get("topic");

  if (!paymentId && request.method === "POST") {
    try {
      const body = await request.json();
      paymentId = body?.data?.id || body?.id || null;
      topic = topic || body?.type || body?.topic;
    } catch {
      // Sin body o no es JSON: seguimos solo con lo que haya en la URL.
    }
  }

  // Solo nos interesan las notificaciones de pagos (Mercado Pago tambien
  // manda otras, ej "merchant_order"). Respondemos 200 igual para que MP
  // no reintente de mas.
  if (topic && topic !== "payment") {
    return NextResponse.json({ ok: true });
  }
  if (!paymentId || !code) {
    return NextResponse.json({ ok: true });
  }

  let supabase;
  try {
    supabase = createAdminClient();
  } catch {
    return NextResponse.json({ ok: true });
  }

  const { data: appointment } = await supabase
    .from("appointments")
    .select("id, professional_id, status, payment_status")
    .eq("code", code)
    .maybeSingle();

  if (!appointment) {
    return NextResponse.json({ ok: true });
  }

  const { data: credentials } = await supabase
    .from("professional_payment_credentials")
    .select("mp_access_token")
    .eq("professional_id", appointment.professional_id)
    .maybeSingle();

  if (!credentials?.mp_access_token) {
    return NextResponse.json({ ok: true });
  }

  let payment;
  try {
    const paymentRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${credentials.mp_access_token}` },
    });
    if (!paymentRes.ok) return NextResponse.json({ ok: true });
    payment = await paymentRes.json();
  } catch {
    return NextResponse.json({ ok: true });
  }

  const referenceMatches = String(payment.external_reference || "").toUpperCase() === code;
  const stillPending =
    ["reservado", "reprogramado"].includes(appointment.status) &&
    appointment.payment_status === "pendiente";

  if (payment.status === "approved" && referenceMatches && stillPending) {
    await supabase.from("appointments").update({ payment_status: "pagado" }).eq("id", appointment.id);
  }

  return NextResponse.json({ ok: true });
}
