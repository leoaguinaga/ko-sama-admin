import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/** Para layouts/páginas/acciones protegidas: redirige a /login si no hay sesión. */
export async function requireSession(role?: "ADMIN") {
  const session = await getSession();
  if (!session) redirect("/login");
  if (role && session.user.role !== role) redirect("/admin");
  return session;
}
