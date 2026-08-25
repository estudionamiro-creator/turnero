import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import GeneralForm from "@/components/dashboard/GeneralForm";
import AvailabilityEditor from "@/components/dashboard/AvailabilityEditor";
import ExceptionsEditor from "@/components/dashboard/ExceptionsEditor";
import MercadoPagoForm from "@/components/dashboard/MercadoPagoForm";

export default async function ConfiguracionPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/configuracion");

  const { data: professional } = await supabase
    .from("professionals")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!professional) redirect("/dashboard");

  const { data: availability } = await supabase
    .from("weekly_availability")
    .select("*")
    .eq("professional_id", professional.id)
    .order("day_of_week", { ascending: true })
    .order("start_time", { ascending: true });

  const { data: exceptions } = await supabase
    .from("schedule_exceptions")
    .select("*")
    .eq("professional_id", professional.id)
    .order("date", { ascending: true });

  return (
    <div className="mx-auto max-w-3xl space-y-10 pb-16">
      <div>
        <h1 className="font-serif text-2xl font-bold text-ink">Configuracion</h1>
        <p className="mt-1 text-sm text-ink/60">
          Estos datos se muestran en tu pagina publica: horalibre.app/{professional.slug}
        </p>
      </div>

      <GeneralForm professional={professional} />
      <MercadoPagoForm professional={professional} />
      <AvailabilityEditor professionalId={professional.id} initialAvailability={availability || []} />
      <ExceptionsEditor professionalId={professional.id} initialExceptions={exceptions || []} />
    </div>
  );
}
