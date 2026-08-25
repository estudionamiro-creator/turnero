import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PatientsView from "@/components/dashboard/PatientsView";

export default async function PacientesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/pacientes");

  const { data: professional } = await supabase
    .from("professionals")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!professional) redirect("/dashboard");

  return (
    <div>
      <h1 className="font-serif text-2xl font-bold text-ink">Pacientes</h1>
      <p className="mt-1 text-sm text-ink/60">
        Fichero armado a partir de tus turnos: quien es nuevo, quien es habitual, y tus notas
        sobre cada uno.
      </p>
      <div className="mt-6">
        <PatientsView professional={professional} />
      </div>
    </div>
  );
}
