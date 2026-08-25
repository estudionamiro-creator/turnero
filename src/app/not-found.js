import Link from "next/link";
import Logo from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="container-app flex min-h-screen flex-col items-center justify-center text-center">
      <Logo />
      <h1 className="mt-6 font-serif text-3xl font-bold text-ink">
        No encontramos esta pagina
      </h1>
      <p className="mt-2 text-ink/60">
        Revisa el link o volve al inicio de HoraLibre!
      </p>
      <Link href="/" className="btn btn-primary mt-6">
        Volver al inicio
      </Link>
    </div>
  );
}
