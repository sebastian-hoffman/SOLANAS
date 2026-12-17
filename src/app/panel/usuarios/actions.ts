"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { ROLES } from "@/lib/roles";

export type UserFormState =
  | {
      errors?: Record<string, string[] | undefined>;
      message?: string;
      values?: Record<string, string>;
    }
  | undefined;

const baseSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio"),
  email: z.string().trim().toLowerCase().email("Email inválido"),
  phone: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v)),
  role: z.enum(ROLES as [string, ...string[]], { message: "Elegí un rol" }),
  active: z.boolean(),
});

const passwordSchema = z.string().min(8, "Mínimo 8 caracteres");

function read(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    role: String(formData.get("role") ?? ""),
    active: formData.get("active") === "on" ? "on" : "",
    password: String(formData.get("password") ?? ""),
  };
}

export async function saveUser(
  id: string | null,
  _prev: UserFormState,
  formData: FormData,
): Promise<UserFormState> {
  const me = await requirePermission("users:manage");
  const values = read(formData);
  const houseIds = formData.getAll("houseIds").map(String);

  const parsed = baseSchema.safeParse({ ...values, active: values.active === "on" });
  const errors: Record<string, string[] | undefined> = parsed.success
    ? {}
    : z.flattenError(parsed.error).fieldErrors;

  const needsPassword = !id || values.password !== "";
  if (needsPassword) {
    const p = passwordSchema.safeParse(values.password);
    if (!p.success) errors.password = [p.error.issues[0].message];
  }
  if (!parsed.success || errors.password) return { errors, values: { ...values, password: "" } };

  const data = parsed.data;
  if (id === me.id && (data.role !== "ADMIN" || !data.active)) {
    return {
      errors: { role: ["No podés quitarte el rol de administrador ni desactivarte"] },
      values: { ...values, password: "" },
    };
  }

  const clash = await db.user.findFirst({
    where: { email: data.email, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (clash) return { errors: { email: ["Ya existe un usuario con ese email"] }, values: { ...values, password: "" } };

  const fields = {
    name: data.name,
    email: data.email,
    phone: data.phone,
    role: data.role as (typeof ROLES)[number],
    active: data.active,
    ...(needsPassword ? { passwordHash: await bcrypt.hash(values.password, 12) } : {}),
  };
  const investments = data.role === "INVERSOR" ? houseIds.map((houseId) => ({ houseId })) : [];

  if (id) {
    await db.user.update({
      where: { id },
      data: { ...fields, investments: { deleteMany: {}, create: investments } },
    });
    revalidatePath("/panel/usuarios");
    return { message: "Cambios guardados", values: { ...values, password: "" } };
  }

  const created = await db.user.create({
    data: { ...fields, passwordHash: fields.passwordHash!, investments: { create: investments } },
  });
  revalidatePath("/panel/usuarios");
  redirect(`/panel/usuarios/${created.id}`);
}
