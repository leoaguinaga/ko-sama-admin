import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { LoginForm, LoginFormWithNext } from "./login-form";

export const metadata: Metadata = { title: "Ingresar" };

async function RedirectIfSignedIn() {
  if (await getSession()) redirect("/admin");
  return null;
}

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <div className="w-full max-w-sm">
        <Image src="/brand/logo-negro.webp" alt="Ko-Sama" width={160} height={48} priority className="mb-10 h-10 w-auto" />
        <h1 className="font-heading text-3xl font-normal tracking-tight">Panel del estudio</h1>
        <p className="mt-2 text-sm text-muted-foreground">Ingresa con la cuenta que te asignó el administrador.</p>
        <Suspense fallback={<LoginForm next="/admin" />}>
          <LoginFormWithNext />
        </Suspense>
      </div>
    </main>
  );
}
