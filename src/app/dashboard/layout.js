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
    .select("id, name, slug")
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    <div className="min-h-screen bg-paper-texture">
      <DashboardNav professional={professional} userEmail={user.email} />
      <main className="container-app py-6">{children}</main>
    </div>
  );
}
