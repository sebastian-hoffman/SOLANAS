"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-50 print:hidden"
    >
      Imprimir / guardar PDF
    </button>
  );
}
