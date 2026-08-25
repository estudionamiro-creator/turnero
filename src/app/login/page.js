import { Suspense } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import LoginForm from "@/components/auth/LoginForm";

export const metadata = {
  title: "Iniciar sesion - HoraLibre!",
};

export default function LoginPage() {
  return (
    <div className="container-app flex min-h-screen flex-col items-center justify-center py-12">
      <div className="mb-6">
        <Logo />
      </div>
      <div className="w-full max-w-md">
        <h1 className="mb-6 text-center font-serif text-2xl font-bold text-ink">
          Iniciar sesion
        </h1>
        <Suspense fallback={<div className="card p-6 text-center text-sm text-ink/50">Cargando...</div>}>
          <LoginForm />
        </Suspense>
      </div>
      <Link href="/" className="mt-8 text-sm text-ink/50 hover:text-ink">
        Volver al inicio
      </Link>
    </div>
  );
}
