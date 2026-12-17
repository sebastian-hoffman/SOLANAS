import { ButtonLink, Card } from "@/components/ui";

export default function SinAcceso() {
  return (
    <Card className="mx-auto max-w-md text-center">
      <h1 className="text-lg font-semibold">Sin acceso</h1>
      <p className="mt-2 text-sm text-stone-600">Tu rol no tiene permiso para ver esta sección.</p>
      <ButtonLink href="/panel" variant="secondary" className="mt-4">
        Volver al inicio
      </ButtonLink>
    </Card>
  );
}
