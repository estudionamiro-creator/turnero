import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfessionalHeader from "@/components/public/ProfessionalHeader";
import BookingFlow from "@/components/public/BookingFlow";
import Logo from "@/components/Logo";
import Link from "next/link";

export const revalidate = 0;

async function getProfessional(slug) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("professionals")
    .select(
      "id, slug, name, specialty, photo_url, modality, address, whatsapp, instagram, price, deposit_percent, deposit_alias, deposit_window_hours, slot_duration_minutes, form_email, form_obra_social, form_motivo, form_orden, form_dni, custom_field_label, mp_connected"
    )
    .eq("slug", slug)
    .eq("status", "aprobado")
    .maybeSingle();

  if (error || !data) return null;
  return data;
}

export async function generateMetadata({ params }) {
  const professional = await getProfessional(params.slug);
  if (!professional) return { title: "Consultorio no encontrado - HoraLibre!" };
  return {
    title: `${professional.name} - Reservar turno`,
    description: `Reserva tu turno online con ${professional.name}${
      professional.specialty ? " - " + professional.specialty : ""
    }.`,
  };
}

export default async function ProfessionalPublicPage({ params }) {
  const professional = await getProfessional(params.slug);

  if (!professional) {
    notFound();
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-ink/5 bg-white/70 backdrop-blur">
        <div className="container-app flex h-14 items-center justify-between">
          <Logo size="sm" />
          <Link
            href={`/${professional.slug}/mis-turnos`}
            className="text-sm font-semibold text-brand-700 hover:underline"
          >
            Mis turnos
          </Link>
        </div>
      </header>

      <main className="container-app max-w-3xl py-10">
        <ProfessionalHeader professional={professional} />
        <div className="mt-8">
          <BookingFlow professional={professional} />
        </div>
      </main>

      <footer className="mt-16 border-t border-ink/5 py-6 text-center text-xs text-ink/40">
        Turnos gestionados con HoraLibre!
      </footer>
    </div>
  );
}
