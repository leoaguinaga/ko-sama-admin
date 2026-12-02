import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FolderPlus, MessageCircle } from "lucide-react";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import {
  formatDateShort,
  LEAD_SOURCE_LABELS,
  LEAD_STATUS_LABELS,
  PROJECT_TYPE_LABELS,
} from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LeadDetailClient } from "./lead-detail-client";

export const instant = false;

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSession();
  const { id } = await params;

  const lead = await db.lead.findUnique({
    where: { id },
    include: {
      notes: {
        orderBy: { createdAt: "desc" },
        include: { author: { select: { name: true } } },
      },
      proposals: {
        orderBy: { version: "desc" },
      },
    },
  });

  if (!lead) notFound();

  const cleanPhone = lead.phone.replace(/\D/g, "");
  const waPhone = cleanPhone.startsWith("51") ? cleanPhone : `51${cleanPhone}`;
  const waText = `Hola ${lead.name.split(" ")[0]}, te escribimos de Ko-Sama Arquitectos respecto a tu consulta${
    lead.service ? ` (${lead.service})` : ""
  }.`;
  const waHref = `https://wa.me/${waPhone}?text=${encodeURIComponent(waText)}`;

  const details: Array<[string, string | null | undefined]> = [
    ["Teléfono", lead.phone],
    ["Correo", lead.email],
    ["Prefiere contacto", lead.contactPref],
    ["Ciudad / Ubicación", lead.city],
    ["Servicio", lead.service],
    ["Tipo de lugar", lead.space],
    ["Categoría CRM", lead.projectType ? PROJECT_TYPE_LABELS[lead.projectType] : null],
    ["Rango de área", lead.areaRange],
    ["Área exacta", lead.areaM2 ? `${lead.areaM2} m²` : null],
    ["Estado del lugar", lead.siteState],
    ["Plazo", lead.timeline],
    ["Presupuesto", lead.budget],
    ["Origen", LEAD_SOURCE_LABELS[lead.source]],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/leads"
            className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-3xl font-normal tracking-tight">{lead.name}</h1>
              <Badge variant={lead.status === "WON" ? "success" : "info"}>
                {LEAD_STATUS_LABELS[lead.status]}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Recibido el {formatDateShort(lead.createdAt)} · {LEAD_SOURCE_LABELS[lead.source]}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
          >
            <MessageCircle className="size-4" />
            Abrir WhatsApp
          </a>
          {lead.status === "WON" && (
            <Link
              href={`/admin/proyectos/nuevo?leadId=${lead.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/85"
            >
              <FolderPlus className="size-4" />
              Crear proyecto borrador
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Ficha de calificación</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <dl className="divide-y divide-border">
                {details
                  .filter(([, val]) => Boolean(val))
                  .map(([label, val]) => (
                    <div key={label} className="flex justify-between gap-4 py-2">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="text-right font-medium">{val}</dd>
                    </div>
                  ))}
              </dl>

              {lead.message && (
                <div className="pt-2">
                  <div className="text-xs font-medium text-muted-foreground">Mensaje</div>
                  <p className="mt-1 whitespace-pre-wrap rounded-md bg-muted/30 p-3 text-sm">
                    {lead.message}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <LeadDetailClient
            leadId={lead.id}
            leadName={lead.name}
            status={lead.status}
            nextAction={lead.nextAction}
            nextActionAt={lead.nextActionAt?.toISOString() ?? null}
            lostReason={lead.lostReason}
            notes={lead.notes.map((n) => ({
              id: n.id,
              body: n.body,
              authorName: n.author.name,
              createdAt: n.createdAt.toISOString(),
            }))}
            proposals={lead.proposals.map((p) => ({
              id: p.id,
              version: p.version,
              title: p.title,
              amountPen: p.amountPen.toString(),
              fileUrl: p.fileUrl,
              notes: p.notes,
              status: p.status,
              sentAt: p.sentAt?.toISOString() ?? null,
              createdAt: p.createdAt.toISOString(),
            }))}
          />
        </div>
      </div>
    </div>
  );
}
