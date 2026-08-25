import Link from "next/link";

export default function Logo({ size = "md", href = "/" }) {
  const sizes = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-3xl",
  };

  const content = (
    <span className={`inline-flex items-center gap-2 font-serif font-bold ${sizes[size]}`}>
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-700 text-paper">
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.5 2" />
        </svg>
      </span>
      <span className="text-ink">
        Hora<span className="text-clay-500">Libre!</span>
      </span>
    </span>
  );

  if (!href) return content;
  return <Link href={href}>{content}</Link>;
}
