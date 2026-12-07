import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { requireSession } from "@/lib/session";
import { SignOutButton } from "./sign-out-button";

// Todo /admin depende de la sesión (lectura por request): sin validación de navegación instantánea.
export const instant = false;

const nav = [
  { href: "/admin", label: "Panel" },
  { href: "/admin/proyectos", label: "Proyectos" },
  { href: "/admin/leads", label: "Leads" },
  { href: "/admin/ajustes", label: "Ajustes" },
];

async function CurrentUser() {
  const { user } = await requireSession();
  return (
    <Link
      href="/admin/cuenta"
      title="Mi cuenta"
      className="max-w-40 truncate rounded-md px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      {user.name}
    </Link>
  );
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link href="/admin" className="shrink-0">
            <Image src="/brand/iso-negro.png" alt="Ko-Sama" width={28} height={28} className="size-7" />
          </Link>
          <nav className="flex gap-1 overflow-x-auto text-sm">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="rounded-md px-3 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <Suspense fallback={null}>
              <CurrentUser />
            </Suspense>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <Suspense fallback={null}>{children}</Suspense>
      </main>
    </div>
  );
}
