"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { LayoutGrid, List, MessageSquare, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  formatDateShort,
  LEAD_SOURCE_LABELS,
  LEAD_STATUS_LABELS,
  LEAD_STATUS_ORDER,
} from "@/lib/constants";
import type { LeadSource, LeadStatus } from "@/lib/generated/prisma/client";
import { updateLeadStatusAction } from "./actions";

export interface LeadListItem {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  city: string | null;
  service: string | null;
  space: string | null;
  areaRange: string | null;
  budget: string | null;
  source: LeadSource;
  status: LeadStatus;
  createdAt: string;
  notesCount: number;
  proposalsCount: number;
}

const STATUS_BADGE: Record<LeadStatus, "info" | "warning" | "secondary" | "success" | "destructive"> = {
  NEW: "info",
  CONTACTED: "secondary",
  VISIT_SCHEDULED: "warning",
  PROPOSAL_SENT: "warning",
  WON: "success",
  LOST: "destructive",
};

export function LeadsBoard({ leads }: { leads: LeadListItem[] }) {
  const [view, setView] = useState<"table" | "kanban">("table");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [pending, startTransition] = useTransition();

  const filtered = leads.filter((l) => {
    if (statusFilter !== "ALL" && l.status !== statusFilter) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      l.name.toLowerCase().includes(q) ||
      l.phone.toLowerCase().includes(q) ||
      (l.city ?? "").toLowerCase().includes(q) ||
      (l.service ?? "").toLowerCase().includes(q)
    );
  });

  function changeStatus(id: string, status: LeadStatus) {
    startTransition(async () => {
      await updateLeadStatusAction(id, status);
      toast.success(`Estado actualizado a ${LEAD_STATUS_LABELS[status]}`);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-52 max-w-sm">
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, teléfono, ciudad…"
            className="pl-8"
          />
        </div>

        <Select
          aria-label="Filtrar por estado"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-44"
        >
          <option value="ALL">Todos los estados</option>
          {LEAD_STATUS_ORDER.map((st) => (
            <option key={st} value={st}>
              {LEAD_STATUS_LABELS[st]}
            </option>
          ))}
        </Select>

        <div className="ml-auto flex items-center gap-1 rounded-lg border border-border bg-card p-0.5">
          <Button
            type="button"
            size="xs"
            variant={view === "table" ? "default" : "ghost"}
            onClick={() => setView("table")}
          >
            <List />
            Tabla
          </Button>
          <Button
            type="button"
            size="xs"
            variant={view === "kanban" ? "default" : "ghost"}
            onClick={() => setView("kanban")}
          >
            <LayoutGrid />
            Kanban
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          No hay cotizaciones que coincidan con el filtro actual.
        </Card>
      ) : view === "table" ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Contacto</th>
                  <th className="px-4 py-3 font-medium">Servicio / Lugar</th>
                  <th className="px-4 py-3 font-medium">Presupuesto / Área</th>
                  <th className="px-4 py-3 font-medium">Origen</th>
                  <th className="px-4 py-3 font-medium">Fecha</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((lead) => (
                  <tr key={lead.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <Link href={`/admin/leads/${lead.id}`} className="font-medium hover:underline">
                        {lead.name}
                      </Link>
                      <div className="text-xs text-muted-foreground">
                        {lead.phone}
                        {lead.city ? ` · ${lead.city}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{lead.service ?? "Sin especificar"}</div>
                      {lead.space && <div className="text-xs text-muted-foreground">{lead.space}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <div>{lead.budget ?? "—"}</div>
                      {lead.areaRange && <div className="text-xs text-muted-foreground">{lead.areaRange}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {LEAD_SOURCE_LABELS[lead.source]}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatDateShort(lead.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Select
                        aria-label={`Estado de ${lead.name}`}
                        value={lead.status}
                        disabled={pending}
                        className="h-7 w-40 text-xs"
                        onChange={(e) => changeStatus(lead.id, e.target.value as LeadStatus)}
                      >
                        {LEAD_STATUS_ORDER.map((st) => (
                          <option key={st} value={st}>
                            {LEAD_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {LEAD_STATUS_ORDER.map((st) => {
            const items = filtered.filter((l) => l.status === st);
            return (
              <div key={st} className="flex flex-col rounded-xl border border-border bg-muted/25 p-3">
                <div className="mb-3 flex items-center justify-between px-1">
                  <Badge variant={STATUS_BADGE[st]}>{LEAD_STATUS_LABELS[st]}</Badge>
                  <span className="text-xs text-muted-foreground">{items.length}</span>
                </div>
                <div className="space-y-2.5">
                  {items.map((lead) => (
                    <Card key={lead.id} className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/admin/leads/${lead.id}`} className="text-sm font-medium hover:underline">
                          {lead.name}
                        </Link>
                        <span className="text-[11px] text-muted-foreground">
                          {formatDateShort(lead.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {[lead.service, lead.city].filter(Boolean).join(" · ") || lead.phone}
                      </p>
                      {lead.budget && (
                        <p className="mt-1 text-xs font-medium text-foreground">{lead.budget}</p>
                      )}
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <MessageSquare className="size-3" />
                          {lead.notesCount}
                        </span>
                        <Select
                          value={lead.status}
                          disabled={pending}
                          className="h-6 w-36 text-[11px]"
                          onChange={(e) => changeStatus(lead.id, e.target.value as LeadStatus)}
                        >
                          {LEAD_STATUS_ORDER.map((opt) => (
                            <option key={opt} value={opt}>
                              {LEAD_STATUS_LABELS[opt]}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </Card>
                  ))}
                  {items.length === 0 && (
                    <p className="py-4 text-center text-xs text-muted-foreground">Sin leads</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
