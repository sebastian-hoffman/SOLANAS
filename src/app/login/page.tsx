import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Card } from "@/components/ui";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/panel");
  const { next } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-teal-800">Solanas</h1>
          <p className="mt-1 text-sm text-stone-600">Gestión de alquileres</p>
        </div>
        <Card>
          <LoginForm next={typeof next === "string" ? next : undefined} />
        </Card>
      </div>
    </main>
  );
}
