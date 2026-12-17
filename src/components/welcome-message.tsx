"use client";

import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

/** Mensaje de bienvenida con el link del portal, listo para pegar en Airbnb, Booking o WhatsApp. */
export function WelcomeMessage({
  path,
  guestName,
  houseName,
  checkIn,
  whatsapp,
}: {
  path: string;
  guestName: string | null;
  houseName: string;
  checkIn: string;
  whatsapp: string | null;
}) {
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const [copied, setCopied] = useState(false);
  const first = guestName?.split(" ")[0];
  const text = [
    `¡Hola${first ? ` ${first}` : ""}! Gracias por elegir ${houseName} en Solanas.`,
    `Acá tenés toda la info de tu estadía (cómo llegar, horarios, reglas y recomendaciones de la zona). El acceso y el Wi-Fi aparecen 2 días antes de tu llegada (${checkIn}):`,
    origin + path,
    whatsapp ? `Cualquier consulta, escribinos por WhatsApp.` : `Cualquier consulta, escribinos por acá.`,
  ].join("\n\n");
  const wa = `https://wa.me/?text=${encodeURIComponent(text)}`;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-stone-700">Mensaje de bienvenida</span>
      <textarea
        readOnly
        value={text}
        rows={6}
        className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-700"
        onFocus={(e) => e.target.select()}
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
        >
          {copied ? "Copiado" : "Copiar mensaje"}
        </button>
        <a
          href={wa}
          target="_blank"
          rel="noopener"
          className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm font-medium hover:bg-stone-50"
        >
          Enviar por WhatsApp
        </a>
        <a
          href={path}
          target="_blank"
          className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm font-medium hover:bg-stone-50"
        >
          Ver como huésped
        </a>
      </div>
    </div>
  );
}
