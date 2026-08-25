import Link from "next/link";
import Logo from "@/components/Logo";
import SignupForm from "@/components/auth/SignupForm";

export const metadata = {
  title: "Crear cuenta - HoraLibre!",
};

export default function SignupPage() {
  return (
    <div className="container-app flex min-h-screen flex-col items-center justify-center py-12">
      <div className="mb-6">
        <Logo />
      </div>
      <div className="w-full max-w-md">
        <h1 className="mb-1 text-center font-serif text-2xl font-bold text-ink">
          Crea tu cuenta de profesional
        </h1>
        <p className="mb-6 text-center text-sm text-ink/60">
          En dos minutos tenes tu link de reservas listo para compartir.
        </p>
        <SignupForm />
      </div>
      <Link href="/" className="mt-8 text-sm text-ink/50 hover:text-ink">
        Volver al inicio
      </Link>
    </div>
  );
}
