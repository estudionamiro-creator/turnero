"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import { createClient } from "@/lib/supabase/client";

export default function DashboardNav({ professional, userEmail }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const linkClass = (href) =>
    `rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
      pathname === href
        ? "bg-brand-700 text-white"
        : "text-ink/70 hover:bg-brand-50 hover:text-brand-800"
    }`;

  return (
    <header className="border-b border-ink/5 bg-white/80 backdrop-blur">
      <div className="container-app flex h-16 flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-6">
          <Logo href="/dashboard" size="sm" />
          {professional && (
            <nav className="flex gap-1">
              <Link href="/dashboard" className={linkClass("/dashboard")}>
                Agenda
              </Link>
              <Link href="/dashboard/pacientes" className={linkClass("/dashboard/pacientes")}>
                Pacientes
              </Link>
              <Link href="/dashboard/recordatorios" className={linkClass("/dashboard/recordatorios")}>
                Recordatorios
              </Link>
              <Link
                href="/dashboard/configuracion"
                className={linkClass("/dashboard/configuracion")}
              >
                Configuracion
              </Link>
            </nav>
          )}
        </div>
        <div className="flex items-center gap-3">
          {professional && (
            <a
              href={`/${professional.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden text-sm text-ink/50 hover:text-brand-700 sm:inline"
            >
              Ver pagina publica ↗
            </a>
          )}
          <span className="hidden text-sm text-ink/50 md:inline">{userEmail}</span>
          <button onClick={handleLogout} className="btn btn-ghost text-sm">
            Cerrar sesion
          </button>
        </div>
      </div>
    </header>
  );
}
