import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardNav from "@/components/dashboard/DashboardNav";

export const metadata = {
  title: "Panel - HoraLibre!",
};

export default async function DashboardLayout({ children }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const { data: professional } = await supabase
    .from("professionals")
    .select("id, name, slug, status")
    .eq("user_id", user.id)
    .maybeSingle();

  const isGated = professional && professional.status !== "aprobado";

  return (
    <div className="min-h-screen bg-paper-texture">
      <DashboardNav professional={professional} userEmail={user.email} />
      <main className="container-app py-6">
        {isGated ? <AccountStatusGate status={professional.status} /> : children}
      </main>
    </div>
  );
}

function AccountStatusGate({ status }) {
  const isRejected = status === "rechazado";
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-ink/10 bg-white p-8 text-center">
      <div
        className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full text-2xl ${
          isRejected ? "bg-red-100 text-red-700" : "bg-clay-100 text-clay-700"
        }`}
      >
        {isRejected ? "✕" : "⏳"}
      </div>
      <h1 className="font-serif text-xl font-bold text-ink">
        {isRejected ? "Tu cuenta no fue aprobada" : "Tu cuenta esta pendiente de aprobacion"}
      </h1>
      <p className="mt-2 text-sm text-ink/60">
        {isRejected
          ? "Si crees que esto es un error, contacta al equipo de HoraLibre!."
          : "Ya recibimos tus datos. En cuanto el equipo de HoraLibre! apruebe tu cuenta, vas a poder usar tu panel y tu pagina publica va a quedar activa. Esto suele ser rapido."}
      </p>
    </div>
  );
}
