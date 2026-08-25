import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CompleteProfileForm from "@/components/dashboard/CompleteProfileForm";
import AgendaView from "@/components/dashboard/AgendaView";

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/dashboard");

  const { data: professional } = await supabase
    .from("professionals")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!professional) {
    return (
      <div className="mx-auto max-w-lg">
        <h1 className="font-serif text-2xl font-bold text-ink">
          Un ultimo paso: completa tu consultorio
        </h1>
        <p className="mt-1 text-sm text-ink/60">
          Estos datos arman tu pagina publica de reservas.
        </p>
        <div className="mt-6">
          <CompleteProfileForm user={user} />
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-serif text-2xl font-bold text-ink">Tu agenda</h1>
      <p className="mt-1 text-sm text-ink/60">
        Vista semanal de tus turnos, como tu agenda de papel.
      </p>
      <div className="mt-6">
        <AgendaView professional={professional} />
      </div>
    </div>
  );
}
