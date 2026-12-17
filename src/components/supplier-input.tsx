"use client";

import { useState } from "react";
import { Input } from "@/components/ui";

export type SupplierChoice = { id: string; name: string; category: string; subcategory: string; currency: string };

/**
 * Campo "Proveedor" con autocompletado. Al elegir un proveedor existente completa categoría, tipo y moneda
 * del mismo formulario (campos category, subcategory, currency). Si el nombre no existe, avisa que se va a dar de alta.
 */
export function SupplierInput({
  id,
  suppliers,
  defaultValue,
}: {
  id: string;
  suppliers: SupplierChoice[];
  defaultValue?: string;
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const match = suppliers.find((s) => s.name.toLowerCase() === value.trim().toLowerCase());

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    setValue(e.target.value);
    const s = suppliers.find((x) => x.name.toLowerCase() === e.target.value.trim().toLowerCase());
    const form = e.target.form;
    if (!s || !form) return;
    const set = (name: string, v: string) => {
      const el = form.elements.namedItem(name);
      if (v && (el instanceof HTMLInputElement || el instanceof HTMLSelectElement)) el.value = v;
    };
    set("category", s.category);
    set("subcategory", s.subcategory);
    set("currency", s.currency);
  }

  return (
    <>
      <Input
        id={id}
        name="provider"
        list={`${id}-list`}
        value={value}
        onChange={onChange}
        autoComplete="off"
        placeholder="UTE, OSE, Antel…"
      />
      <datalist id={`${id}-list`}>
        {suppliers.map((s) => (
          <option key={s.id} value={s.name} />
        ))}
      </datalist>
      {value.trim() && (
        <p className="text-xs text-stone-500">
          {match ? "Proveedor registrado: se completaron sus datos habituales." : "Proveedor nuevo: se da de alta al guardar."}
        </p>
      )}
    </>
  );
}
