import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Logo from "@/components/Logo";
import MisTurnos from "@/components/public/MisTurnos";

export const revalidate = 0;

export const metadata = {
  title: "Mis turnos - HoraLibre!",
};

async function getProfessional(slug) {
  const supabase = createClient();
  const { data } = await supabase
    .from("professionals")
    .select("id, slug, name")
    .eq("slug", slug)
    .maybeSingle();
  return data;
}

export default async function MisTurnosPage({ params }) {
  const professional = await getProfessional(params.slug);
  if (!professional) notFound();

  return (
    <div className="min-h-screen">
      <header className="border-b border-ink/5 bg-white/70 backdrop-blur">
        <div className="container-app flex h-14 items-center justify-between">
          <Logo size="sm" />
          <Link
            href={`/${professional.slug}`}
            className="text-sm font-semibold text-brand-700 hover:underline"
          >
            Volver al consultorio
          </Link>
        </div>
      </header>

      <main className="container-app max-w-xl py-10">
        <h1 className="font-serif text-2xl font-bold text-ink">Mis turnos</h1>
        <p className="mt-1 text-sm text-ink/60">
          Consulta el estado de tu turno con {professional.name}, cancela o
          reprograma usando el codigo de 6 caracteres que recibiste al reservar.
        </p>
        <div className="mt-6">
          <MisTurnos />
        </div>
      </main>
    </div>
  );
}
