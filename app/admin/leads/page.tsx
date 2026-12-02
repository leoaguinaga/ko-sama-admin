import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { LeadsBoard, type LeadListItem } from "./leads-board";

export const instant = false;

export default async function LeadsPage() {
  await requireSession();

  const rows = await db.lead.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { notes: true, proposals: true } },
    },
  });

  const leads: LeadListItem[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    phone: r.phone,
    email: r.email,
    city: r.city,
    service: r.service,
    space: r.space,
    areaRange: r.areaRange,
    budget: r.budget,
    source: r.source,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    notesCount: r._count.notes,
    proposalsCount: r._count.proposals,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-normal tracking-tight">Cotizaciones y Leads</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Solicitudes recibidas desde el formulario de la landing y contactos registrados manualmente.
          </p>
        </div>
        <Link
          href="/admin/leads/nuevo"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:bg-primary/85"
        >
          <Plus className="size-4" />
          Nuevo lead manual
        </Link>
      </div>

      <LeadsBoard leads={leads} />
    </div>
  );
}
