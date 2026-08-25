import { formatCurrencyArs, whatsappLink, instagramLink } from "@/lib/utils";

const MODALIDAD_LABELS = {
  presencial: "Atencion presencial",
  online: "Atencion online",
  ambas: "Presencial y online",
};

export default function ProfessionalHeader({ professional }) {
  const wa = whatsappLink(
    professional.whatsapp,
    `Hola! Te escribo desde tu pagina de HoraLibre!`
  );
  const ig = instagramLink(professional.instagram);

  return (
    <div className="card overflow-hidden">
      <div className="h-20 bg-gradient-to-r from-brand-700 to-brand-500" />
      <div className="px-6 pb-6">
        <div className="-mt-10 flex items-end gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-brand-100 text-2xl font-bold text-brand-700 shadow-card">
            {professional.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={professional.photo_url}
                alt={professional.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{professional.name?.charAt(0)?.toUpperCase() || "H"}</span>
            )}
          </div>
        </div>

        <div className="mt-3">
          <h1 className="font-serif text-2xl font-bold text-ink">{professional.name}</h1>
          {professional.specialty && (
            <p className="text-brand-700">{professional.specialty}</p>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-brand-50 px-3 py-1 text-brand-800">
            {MODALIDAD_LABELS[professional.modality] || professional.modality}
          </span>
          {professional.price && (
            <span className="rounded-full bg-clay-50 px-3 py-1 text-clay-800">
              Consulta: {formatCurrencyArs(professional.price)}
            </span>
          )}
        </div>

        {professional.address && professional.modality !== "online" && (
          <p className="mt-3 flex items-start gap-1.5 text-sm text-ink/70">
            <span>📍</span>
            {professional.address}
          </p>
        )}

        {(wa || ig) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {wa && (
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
              >
                WhatsApp
              </a>
            )}
            {ig && (
              <a
                href={ig}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
              >
                Instagram
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
