"use client";

import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

/** Muestra una URL absoluta (armada con el dominio actual) con botón para copiarla. */
export function CopyLink({ path, label }: { path: string; label: string }) {
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const [copied, setCopied] = useState(false);
  const url = origin + path;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium text-stone-700">{label}</span>
      <div className="flex gap-2">
        <input
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
          className="w-full min-w-0 rounded-md border border-stone-300 bg-stone-50 px-3 py-2 font-mono text-xs text-stone-700"
        />
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="shrink-0 rounded-md border border-stone-300 bg-white px-3 text-sm hover:bg-stone-50"
        >
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>
    </div>
  );
}
