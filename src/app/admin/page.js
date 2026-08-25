import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import AdminProfessionalsList from "@/components/admin/AdminProfessionalsList";

export const revalidate = 0;

export default async function AdminPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const userEmail = (user?.email || "").trim().toLowerCase();

  if (!user || !adminEmail || userEmail !== adminEmail) {
    redirect("/login?next=/admin");
  }

  const admin = createAdminClient();
  const { data: professionals } = await admin
    .from("professionals")
    .select("id, name, specialty, slug, whatsapp, price, status, created_at")
    .order("status", { ascending: true }) // "aprobado" < "pendiente" < "rechazado" alfabeticamente, asi pendientes quedan visibles arriba salvo por esto
    .order("created_at", { ascending: false });

  // Reordenamos en JS para que "pendiente" siempre aparezca primero,
  // independientemente del orden alfabetico.
  const order = { pendiente: 0, aprobado: 1, rechazado: 2 };
  const sorted = [...(professionals || [])].sort(
    (a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9)
  );

  return (
    <div className="min-h-screen bg-paper-texture">
      <header className="border-b border-ink/5 bg-white/80 backdrop-blur">
        <div className="container-app flex h-16 items-center justify-between">
          <h1 className="font-serif text-xl font-bold text-ink">HoraLibre! · Admin</h1>
          <span className="text-sm text-ink/50">{user.email}</span>
        </div>
      </header>
      <main className="container-app py-8">
        <h2 className="font-serif text-lg font-bold text-ink">Profesionales registrados</h2>
        <p className="mt-1 text-sm text-ink/60">
          Aproba o rechaza cada cuenta nueva. Mientras no este aprobada, su pagina publica
          no se muestra y no puede recibir reservas.
        </p>
        <div className="mt-6">
          <AdminProfessionalsList initialProfessionals={sorted} />
        </div>
      </main>
    </div>
  );
}
