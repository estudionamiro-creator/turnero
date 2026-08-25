import Link from "next/link";
import Logo from "@/components/Logo";

const FEATURES = [
  {
    title: "Tu agenda, siempre al dia",
    desc: "Configura tus dias y horarios de atencion una sola vez. HoraLibre! se encarga de mostrar solo los turnos realmente disponibles.",
    icon: "calendar",
  },
  {
    title: "Reservas sin llamados",
    desc: "Tus pacientes reservan solos desde tu link personal (horalibre.app/tu-consultorio), eligen dia y horario, y reciben un codigo de turno.",
    icon: "click",
  },
  {
    title: "Senas para particulares",
    desc: "Definí un porcentaje de sena y tu alias. Si el paciente particular no paga dentro de la ventana horaria que elijas, el turno se libera solo.",
    icon: "coin",
  },
  {
    title: "Sin llamar al consultorio",
    desc: "Con el codigo de 6 caracteres, cualquier paciente puede consultar, cancelar o reprogramar su turno desde 'Mis turnos', sin depender de vos.",
    icon: "code",
  },
];

const STEPS = [
  {
    n: "1",
    title: "Creá tu cuenta",
    desc: "Cargá el nombre de tu consultorio, tu especialidad y elegí tu link publico (ej: horalibre.app/dra-perez).",
  },
  {
    n: "2",
    title: "Configurá tu disponibilidad",
    desc: "Dias, horarios, duracion del turno, precio, sena y que datos pedirle al paciente.",
  },
  {
    n: "3",
    title: "Compartí tu link",
    desc: "Mandalo por WhatsApp, Instagram o donde quieras. Tus pacientes reservan solos, 24/7.",
  },
];

function Icon({ name, className }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
  };
  switch (name) {
    case "calendar":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M8 3v4M16 3v4M3 10h18" />
        </svg>
      );
    case "click":
      return (
        <svg {...common}>
          <path d="M9 4v2M4 9h2M6 6l1.5 1.5M14.5 14.5 20 20M12 12l7-2-2 7-2-2-2 2-1-3-2-2z" />
        </svg>
      );
    case "coin":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M9.5 15c.5 1 1.5 1.5 2.7 1.5 1.7 0 2.8-.9 2.8-2.1 0-3-5.5-1.4-5.5-4.3 0-1.2 1.1-2.1 2.7-2.1 1.2 0 2.2.5 2.7 1.5" />
        </svg>
      );
    case "code":
      return (
        <svg {...common}>
          <rect x="3" y="7" width="18" height="12" rx="2" />
          <path d="M8 3h8M8 12h8M8 16h5" />
        </svg>
      );
    default:
      return null;
  }
}

export default function LandingPage() {
  return (
    <div>
      <header className="border-b border-ink/5 bg-paper/80 backdrop-blur">
        <div className="container-app flex h-16 items-center justify-between">
          <Logo />
          <nav className="flex items-center gap-2">
            <Link href="/login" className="btn btn-ghost">
              Iniciar sesion
            </Link>
            <Link href="/signup" className="btn btn-primary">
              Crear mi cuenta
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="container-app py-16 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-block rounded-full bg-clay-100 px-3 py-1 text-sm font-semibold text-clay-700">
              Hecho para consultorios argentinos
            </span>
            <h1 className="mt-5 font-serif text-4xl font-bold leading-tight text-ink sm:text-5xl">
              Tus turnos, organizados sin llamados ni WhatsApp interminables
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-lg text-ink/70">
              HoraLibre! le da a tu consultorio una pagina propia donde tus pacientes
              reservan, cancelan y reprograman turnos solos. Vos manejas todo desde
              un panel simple, como tu agenda de papel de toda la vida.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link href="/signup" className="btn btn-accent px-6 py-3 text-base">
                Crear mi cuenta gratis
              </Link>
              <Link href="/login" className="btn btn-outline px-6 py-3 text-base">
                Ya tengo cuenta
              </Link>
            </div>
            <p className="mt-4 text-sm text-ink/50">
              Sin tarjeta de credito. Tu consultorio, tu link, tu agenda.
            </p>
          </div>
        </section>

        <section className="border-y border-ink/5 bg-white/60 py-16">
          <div className="container-app">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f) => (
                <div key={f.title} className="card p-5">
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <Icon name={f.icon} className="h-5 w-5" />
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-ink">
                    {f.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-ink/65">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="container-app py-16 sm:py-24">
          <h2 className="text-center font-serif text-3xl font-bold text-ink">
            Como funciona
          </h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-brand-700 font-serif text-lg font-bold text-white">
                  {s.n}
                </div>
                <h3 className="mt-3 font-semibold text-ink">{s.title}</h3>
                <p className="mt-1 text-sm text-ink/65">{s.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 flex justify-center">
            <Link href="/signup" className="btn btn-primary px-6 py-3 text-base">
              Empezar ahora
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-ink/5 py-8">
        <div className="container-app flex flex-col items-center justify-between gap-3 text-sm text-ink/50 sm:flex-row">
          <Logo size="sm" />
          <p>HoraLibre! - Gestion de turnos para consultorios de Argentina.</p>
        </div>
      </footer>
    </div>
  );
}
