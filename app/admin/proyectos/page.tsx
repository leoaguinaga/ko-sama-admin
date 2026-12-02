import Link from "next/link";
import { ImageIcon, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { PROJECT_STATUS_LABELS, PROJECT_TYPE_LABELS } from "@/lib/constants";
import type { ProjectStatus, ProjectType } from "@/lib/generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ProjectRowActions } from "./project-row-actions";

export const instant = false;

const STATUS_BADGE: Record<ProjectStatus, "secondary" | "success" | "outline"> = {
  DRAFT: "secondary",
  PUBLISHED: "success",
  ARCHIVED: "outline",
};

export default async function ProyectosPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; type?: string }>;
}) {
  await requireSession();
  const sp = await searchParams;
  const statusFilter =
    sp.status && ["DRAFT", "PUBLISHED", "ARCHIVED"].includes(sp.status)
      ? (sp.status as ProjectStatus)
      : undefined;
  const typeFilter =
    sp.type && ["RESIDENTIAL", "COMMERCIAL", "PUBLIC", "HOSPITALITY", "OTHER"].includes(sp.type)
      ? (sp.type as ProjectType)
      : undefined;

  const projects = await db.project.findMany({
    where: {
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(typeFilter ? { type: typeFilter } : {}),
    },
    orderBy: [{ sortOrder: "asc" }, { year: "desc" }],
    include: {
      cover: true,
      _count: { select: { images: true } },
    },
  });

  const statusTabs: Array<{ value?: ProjectStatus; label: string }> = [
    { label: "Todos" },
    { value: "PUBLISHED", label: "Publicados" },
    { value: "DRAFT", label: "Borradores" },
    { value: "ARCHIVED", label: "Archivados" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-normal tracking-tight">Proyectos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Obras que se muestran en la landing page. Solo los proyectos en estado «Publicado» salen en el API público.
          </p>
        </div>
        <Link
          href="/admin/proyectos/nuevo"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:bg-primary/85"
        >
          <Plus className="size-4" />
          Nuevo proyecto
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {statusTabs.map((tab) => {
          const active = statusFilter === tab.value;
          const href = tab.value ? `/admin/proyectos?status=${tab.value}` : "/admin/proyectos";
          return (
            <Link
              key={tab.label}
              href={href}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {projects.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-sm text-muted-foreground">No hay proyectos en esta vista.</p>
          <Link
            href="/admin/proyectos/nuevo"
            className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            <Plus className="size-4" />
            Crear primer proyecto
          </Link>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Proyecto</th>
                  <th className="px-4 py-3 font-medium">Tipo</th>
                  <th className="px-4 py-3 font-medium">Ubicación / Año</th>
                  <th className="px-4 py-3 font-medium">Fotos</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                  <th className="px-4 py-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {projects.map((p, index) => (
                  <tr key={p.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <Link href={`/admin/proyectos/${p.id}`} className="flex items-center gap-3 group">
                        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted/50">
                          {p.cover ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.cover.url} alt={p.cover.alt} className="size-full object-cover" />
                          ) : (
                            <ImageIcon className="size-4 text-muted-foreground" />
                          )}
                        </div>
                        <div>
                          <div className="font-medium group-hover:underline">{p.name}</div>
                          <div className="text-xs text-muted-foreground">/{p.slug}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{PROJECT_TYPE_LABELS[p.type]}</td>
                    <td className="px-4 py-3">
                      <div>{p.location}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.year}
                        {p.areaM2 ? ` · ${p.areaM2} m²` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{p._count.images}</td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS_BADGE[p.status]}>{PROJECT_STATUS_LABELS[p.status]}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <ProjectRowActions
                        id={p.id}
                        name={p.name}
                        status={p.status}
                        featured={p.featured}
                        isFirst={index === 0}
                        isLast={index === projects.length - 1}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
