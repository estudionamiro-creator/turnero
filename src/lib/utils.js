export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

export function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function formatCurrencyArs(value) {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  if (Number.isNaN(number)) return "";
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(number);
}

export function whatsappLink(whatsapp, message) {
  if (!whatsapp) return null;
  const digits = String(whatsapp).replace(/[^0-9]/g, "");
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function instagramLink(instagram) {
  if (!instagram) return null;
  const handle = String(instagram).replace(/^@/, "").trim();
  if (!handle) return null;
  return `https://instagram.com/${handle}`;
}

export const ESTADO_LABELS = {
  reservado: "Reservado",
  atendido: "Atendido",
  cancelado: "Cancelado",
  reprogramado: "Reprogramado",
};

export const ESTADO_COLORS = {
  reservado: "bg-brand-100 text-brand-800 border-brand-200",
  atendido: "bg-slate-100 text-slate-700 border-slate-200",
  cancelado: "bg-red-50 text-red-700 border-red-200",
  reprogramado: "bg-clay-100 text-clay-800 border-clay-200",
};

export const PAGO_LABELS = {
  no_aplica: "No aplica",
  pendiente: "Sena pendiente",
  pagado: "Pagado",
  vencido: "Vencido",
};
