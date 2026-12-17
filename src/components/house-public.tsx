import type { ReactNode } from "react";
import { fileUrl } from "@/lib/storage";

export function whatsappLink(phone: string | null | undefined, text?: string) {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function Gallery({ photos, name }: { photos: { id: string; key: string }[]; name: string }) {
  if (!photos.length) return <div className="h-48 w-full bg-gradient-to-br from-teal-100 to-stone-200 sm:h-72" />;
  const [cover, ...rest] = photos;
  return (
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={fileUrl(cover.key)} alt={name} className="h-64 w-full object-cover sm:h-96" />
      {rest.length > 0 && (
        <div className="flex snap-x gap-2 overflow-x-auto p-2">
          {rest.map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={p.id}
              src={fileUrl(p.key)}
              alt={`${name}, foto ${i + 2}`}
              loading="lazy"
              className="h-28 w-40 shrink-0 snap-start rounded-md object-cover sm:h-36 sm:w-52"
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="mb-2 text-base font-semibold">{title}</h2>
      <div className="whitespace-pre-line text-sm leading-relaxed text-stone-700">{children}</div>
    </section>
  );
}

export function WhatsAppButton({ href, label = "Escribinos por WhatsApp" }: { href: string; label?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#1F8A4C] px-4 text-base font-semibold text-white hover:bg-[#19733f]"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 11.5a8.4 8.4 0 0 1-12.6 7.3L3 21l2.3-5.2A8.4 8.4 0 1 1 21 11.5z" />
      </svg>
      {label}
    </a>
  );
}
