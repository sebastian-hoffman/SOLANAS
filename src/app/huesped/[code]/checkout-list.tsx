"use client";

import { useState } from "react";

/** Lista para tildar antes de salir (no se guarda: es solo una ayuda). */
export function CheckoutList({ tasks }: { tasks: string[] }) {
  const [done, setDone] = useState<boolean[]>(() => tasks.map(() => false));
  return (
    <ul className="flex flex-col gap-2 whitespace-normal">
      {tasks.map((t, i) => (
        <li key={i}>
          <label className="flex min-h-8 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={done[i]}
              onChange={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}
              className="h-5 w-5 shrink-0 accent-teal-700"
            />
            <span className={done[i] ? "text-stone-400 line-through" : ""}>{t}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}
