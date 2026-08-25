import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import RemindersView from "@/components/dashboard/RemindersView";

export default async function RecordatoriosPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/recordatorios");

  const { data: professional } = await supabase
    .from("professionals")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!professional) redirect("/dashboard");

  return (
    <div>
      <h1 className="font-serif text-2xl font-bold text-ink">Recordatorios</h1>
      <p className="mt-1 text-sm text-ink/60">
        Mandá un recordatorio por WhatsApp a cada paciente con un clic, sin escribir
        nada a mano.
      </p>
      <div className="mt-6">
        <RemindersView professional={professional} />
      </div>
    </div>
  );
}
