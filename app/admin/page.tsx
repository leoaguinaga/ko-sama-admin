import Link from "next/link";
import { ArrowRight, FolderKanban, Inbox, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { formatDateShort, LEAD_STATUS_LABELS, LEAD_STATUS_ORDER } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const instant = false;

function getSevenDaysAgo() {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d;
}

export default async function AdminHome() {
  const { user } = await requireSession();
  const sevenDaysAgo = getSevenDaysAgo();

  const [
    totalLeads,
    weekLeads,
    wonLeads,
    groupedLeads,
    publishedProjects,
    totalProjects,
    recentLeads,
  ] = await Promise.all([
    db.lead.count(),
    db.lead.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    db.lead.count({ where: { status: "WON" } }),
    db.lead.groupBy({ by: ["status"], _count: true }),
    db.project.count({ where: { status: "PUBLISHED" } }),
    db.project.count(),
    db.lead.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        name: true,
        phone: true,
        service: true,
        city: true,
        budget: true,
        status: true,
        createdAt: true,
      },
    }),
  ]);

  const countsByStatus = Object.fromEntries(groupedLeads.map((g) => [g.status, g._count]));
  const conversionRate = totalLeads > 0 ? Math.round((wonLeads / totalLeads) * 100) : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-4xl font-normal tracking-tight">
            Hola, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Resumen del CMS y cotizaciones recibidas desde la landing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/leads/nuevo"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium hover:bg-muted"
          >
            <Plus className="size-4" />
            Nuevo lead
          </Link>
          <Link
            href="/admin/proyectos/nuevo"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/85"
          >
            <Plus className="size-4" />
            Nuevo proyecto
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="text-xs font-medium text-muted-foreground">Leads últimos 7 días</div>
          <div className="mt-2 font-heading text-3xl">{weekLeads}</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {countsByStatus.NEW ?? 0} sin atender
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs font-medium text-muted-foreground">Total cotizaciones</div>
          <div className="mt-2 font-heading text-3xl">{totalLeads}</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {countsByStatus.PROPOSAL_SENT ?? 0} con propuesta enviada
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs font-medium text-muted-foreground">Tasa de conversión</div>
          <div className="mt-2 font-heading text-3xl">{conversionRate}%</div>
          <div className="mt-1 text-xs text-muted-foreground">{wonLeads} ganados</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs font-medium text-muted-foreground">Proyectos publicados</div>
          <div className="mt-2 font-heading text-3xl">
            {publishedProjects}
            <span className="text-base text-muted-foreground"> / {totalProjects}</span>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Visibles en la landing</div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Últimas cotizaciones</CardTitle>
              <CardDescription>Solicitudes más recientes del formulario y manuales.</CardDescription>
            </div>
            <Link
              href="/admin/leads"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Ver todas
              <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {recentLeads.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Inbox className="size-5" />
                Todavía no hay cotizaciones registradas.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {recentLeads.map((lead) => (
                  <Link
                    key={lead.id}
                    href={`/admin/leads/${lead.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-muted/20"
                  >
                    <div>
                      <div className="text-sm font-medium">{lead.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {[lead.service, lead.city, lead.budget].filter(Boolean).join(" · ") ||
                          lead.phone}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground">
                        {formatDateShort(lead.createdAt)}
                      </span>
                      <Badge variant={lead.status === "NEW" ? "info" : "secondary"}>
                        {LEAD_STATUS_LABELS[lead.status]}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Embudo de leads</CardTitle>
            <CardDescription>Distribución por etapa comercial.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {LEAD_STATUS_ORDER.map((st) => {
              const count = countsByStatus[st] ?? 0;
              const pct = totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0;
              return (
                <div key={st} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span>{LEAD_STATUS_LABELS[st]}</span>
                    <span className="text-muted-foreground">{count}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
            <div className="pt-3">
              <Link
                href="/admin/proyectos"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <FolderKanban className="size-3.5" />
                Ir a gestionar proyectos →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
