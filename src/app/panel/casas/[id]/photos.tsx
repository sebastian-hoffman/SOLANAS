"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, FormMessage } from "@/components/ui";

type Photo = { id: string; url: string };

export function HousePhotos({
  photos,
  canWrite,
  upload,
  remove,
  cover,
}: {
  photos: Photo[];
  canWrite: boolean;
  upload: (formData: FormData) => Promise<{ error?: string }>;
  remove: (id: string) => Promise<void>;
  cover: (id: string) => Promise<void>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [progress, setProgress] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files);
    const errs: string[] = [];
    // De a una para no superar el límite de tamaño por envío.
    for (const [i, file] of list.entries()) {
      setProgress(`Subiendo ${i + 1} de ${list.length}…`);
      const fd = new FormData();
      fd.append("file", file);
      const res = await upload(fd);
      if (res.error) errs.push(res.error);
    }
    setProgress(null);
    setErrors(errs);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <section className="rounded-lg border border-stone-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-stone-800">Fotos ({photos.length})</h2>
        {canWrite && (
          <>
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic"
              multiple
              className="hidden"
              onChange={(e) => onFiles(e.target.files)}
            />
            <Button type="button" variant="secondary" disabled={!!progress} onClick={() => input.current?.click()}>
              {progress ?? "Subir fotos"}
            </Button>
          </>
        )}
      </div>
      {errors.map((e) => (
        <div key={e} className="mb-2">
          <FormMessage message={e} />
        </div>
      ))}
      {photos.length === 0 ? (
        <p className="text-sm text-stone-600">
          Todavía no hay fotos. La primera foto es la portada de la página pública de la casa.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.id} className="group relative overflow-hidden rounded-md border border-stone-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={`Foto ${i + 1}`} className="aspect-[4/3] w-full object-cover" loading="lazy" />
              {i === 0 && (
                <span className="absolute left-2 top-2 rounded bg-teal-700 px-2 py-0.5 text-xs font-medium text-white">
                  Portada
                </span>
              )}
              {canWrite && (
                <div className="flex justify-between gap-2 bg-white p-2 text-xs">
                  {i > 0 ? (
                    <button
                      type="button"
                      disabled={pending}
                      className="text-teal-800 hover:underline"
                      onClick={() => startTransition(() => cover(p.id))}
                    >
                      Usar de portada
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    disabled={pending}
                    className="text-red-700 hover:underline"
                    onClick={() => {
                      if (confirm("¿Eliminar esta foto?")) startTransition(() => remove(p.id));
                    }}
                  >
                    Eliminar
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
