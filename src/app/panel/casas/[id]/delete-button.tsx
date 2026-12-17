"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

export function DeleteHouseButton({ action, name }: { action: () => Promise<void>; name: string }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button variant="secondary" onClick={() => setConfirming(true)}>
        Eliminar casa
      </Button>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <p className="text-sm text-stone-700">
        ¿Eliminar <strong>{name}</strong>? Esta acción no se puede deshacer. Si solo dejó de
        alquilarse, conviene marcarla como <em>Inactiva</em>.
      </p>
      <Button type="submit" variant="danger">
        Sí, eliminar
      </Button>
      <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
        Cancelar
      </Button>
    </form>
  );
}
