// Crea (o actualiza) el usuario administrador inicial a partir de variables de entorno.
// Uso: ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run db:seed
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME ?? "Administrador";
  if (!email || !password) {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD no definidos: no se crea administrador.");
    return;
  }
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`El administrador ${email} ya existe; no se modifica.`);
    return;
  }
  if (password.length < 8) throw new Error("ADMIN_PASSWORD debe tener al menos 8 caracteres");
  await db.user.create({
    data: { email, name, role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) },
  });
  console.log(`Administrador ${email} creado.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
