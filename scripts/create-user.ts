/**
 * Crea (o actualiza la contraseña de) un usuario del back-office.
 *   pnpm user:create --email ana@kosama.pe --name "Ana" --role ADMIN
 * La contraseña se pide por consola (o KOSAMA_PASSWORD para CI).
 */
import "dotenv/config";
import { parseArgs } from "node:util";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { hashPassword } from "better-auth/crypto";
import { db } from "../lib/db";

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    role: { type: "string", default: "EDITOR" },
  },
});

async function main() {
  const email = values.email?.trim().toLowerCase();
  const role = values.role?.toUpperCase();
  if (!email || !values.name) throw new Error("Uso: --email <correo> --name <nombre> [--role ADMIN|EDITOR]");
  if (role !== "ADMIN" && role !== "EDITOR") throw new Error("--role debe ser ADMIN o EDITOR");

  let password = process.env.KOSAMA_PASSWORD;
  if (!password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    password = await rl.question("Contraseña (mín. 10 caracteres): ");
    rl.close();
  }
  if (password.length < 10) throw new Error("La contraseña debe tener al menos 10 caracteres");
  const hash = await hashPassword(password);

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    await db.user.update({ where: { id: existing.id }, data: { name: values.name, role, active: true } });
    await db.account.updateMany({ where: { userId: existing.id, providerId: "credential" }, data: { password: hash } });
    console.log(`✓ Usuario actualizado: ${email} (${role})`);
    return;
  }

  const id = randomUUID();
  await db.user.create({
    data: {
      id,
      email,
      name: values.name,
      role,
      emailVerified: true,
      accounts: { create: { id: randomUUID(), accountId: id, providerId: "credential", password: hash } },
    },
  });
  console.log(`✓ Usuario creado: ${email} (${role})`);
}

main()
  .catch((e) => {
    console.error("✗", e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
