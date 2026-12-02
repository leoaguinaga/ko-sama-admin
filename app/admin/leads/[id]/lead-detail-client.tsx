"use client";

import { useState, useTransition } from "react";
import { FileText, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { R2Uploader } from "@/components/admin/r2-uploader";
import {
  formatDateShort,
  formatPen,
  LEAD_STATUS_LABELS,
  LEAD_STATUS_ORDER,
  PROPOSAL_STATUS_LABELS,
} from "@/lib/constants";
import type { LeadStatus, ProposalStatus } from "@/lib/generated/prisma/client";
import {
  addLeadNoteAction,
  createProposalAction,
  deleteLeadAction,
  deleteProposalAction,
  updateLeadFollowUpAction,
  updateProposalStatusAction,
} from "../actions";

interface NoteItem {
  id: string;
  body: string;
  authorName: string;
  createdAt: string;
}

interface ProposalItem {
  id: string;
  version: number;
  title: string | null;
  amountPen: string;
  fileUrl: string | null;
  notes: string | null;
  status: ProposalStatus;
  sentAt: string | null;
  createdAt: string;
}

interface Props {
  leadId: string;
  leadName: string;
  status: LeadStatus;
  nextAction: string | null;
  nextActionAt: string | null;
  lostReason: string | null;
  notes: NoteItem[];
  proposals: ProposalItem[];
}

const PROPOSAL_BADGE: Record<ProposalStatus, "secondary" | "info" | "success" | "destructive"> = {
  DRAFT: "secondary",
  SENT: "info",
  ACCEPTED: "success",
  REJECTED: "destructive",
};

export function LeadDetailClient({
  leadId,
  leadName,
  status: initialStatus,
  nextAction: initialNextAction,
  nextActionAt: initialNextActionAt,
  lostReason: initialLostReason,
  notes,
  proposals,
}: Props) {
  const [pending, startTransition] = useTransition();

  // Seguimiento
  const [status, setStatus] = useState<LeadStatus>(initialStatus);
  const [nextAction, setNextAction] = useState(initialNextAction ?? "");
  const [nextActionAt, setNextActionAt] = useState(
    initialNextActionAt ? initialNextActionAt.slice(0, 10) : "",
  );
  const [lostReason, setLostReason] = useState(initialLostReason ?? "");

  // Nueva nota
  const [noteBody, setNoteBody] = useState("");

  // Nueva propuesta
  const [showProposalForm, setShowProposalForm] = useState(false);
  const [propTitle, setPropTitle] = useState("");
  const [propAmount, setPropAmount] = useState("");
  const [propNotes, setPropNotes] = useState("");
  const [propStatus, setPropStatus] = useState<ProposalStatus>("DRAFT");
  const [propFile, setPropFile] = useState<{ key: string; url: string; filename: string } | null>(null);

  function saveFollowUp(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      await updateLeadFollowUpAction(leadId, { status, nextAction, nextActionAt, lostReason });
      toast.success("Seguimiento actualizado");
    });
  }

  function submitNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteBody.trim()) return;
    startTransition(async () => {
      const res = await addLeadNoteAction(leadId, noteBody);
      if (res.error) toast.error(res.error);
      else {
        setNoteBody("");
        toast.success("Nota agregada");
      }
    });
  }

  function submitProposal(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createProposalAction({
        leadId,
        title: propTitle,
        amountPen: Number(propAmount),
        fileKey: propFile?.key ?? null,
        fileUrl: propFile?.url ?? null,
        notes: propNotes,
        status: propStatus,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        setPropTitle("");
        setPropAmount("");
        setPropNotes("");
        setPropFile(null);
        setShowProposalForm(false);
        toast.success("Propuesta registrada");
      }
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Seguimiento</CardTitle>
          <CardDescription>Actualiza el estado del embudo y define el próximo paso.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveFollowUp} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="lead-status">Estado</Label>
              <Select
                id="lead-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as LeadStatus)}
              >
                {LEAD_STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {LEAD_STATUS_LABELS[st]}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="next-action-at">Fecha próxima acción</Label>
              <Input
                id="next-action-at"
                type="date"
                value={nextActionAt}
                onChange={(e) => setNextActionAt(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="next-action">Próxima acción</Label>
              <Input
                id="next-action"
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="Ej. Visita al terreno en Pimentel, enviar anteproyecto..."
              />
            </div>

            {status === "LOST" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="lost-reason">Motivo de pérdida</Label>
                <Input
                  id="lost-reason"
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                  placeholder="Ej. Presupuesto fuera de rango, postergó obra..."
                />
              </div>
            )}

            <div className="flex items-center justify-between sm:col-span-2">
              <Button type="submit" disabled={pending}>
                {pending ? "Guardando…" : "Guardar seguimiento"}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={pending}
                onClick={() => {
                  if (!window.confirm(`¿Eliminar el lead de ${leadName}?`)) return;
                  startTransition(async () => {
                    await deleteLeadAction(leadId);
                  });
                }}
              >
                <Trash2 />
                Eliminar lead
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Propuestas / Cotizaciones ({proposals.length})</CardTitle>
            <CardDescription>
              Al marcar una propuesta como «Aceptada», el lead pasa automáticamente a Ganado.
            </CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowProposalForm((v) => !v)}
          >
            <Plus />
            Nueva propuesta
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showProposalForm && (
            <form
              onSubmit={submitProposal}
              className="space-y-3 rounded-lg border border-border bg-muted/20 p-4"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Título (opcional)</Label>
                  <Input
                    value={propTitle}
                    onChange={(e) => setPropTitle(e.target.value)}
                    placeholder="Propuesta diseño + obra"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Monto (PEN) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={propAmount}
                    onChange={(e) => setPropAmount(e.target.value)}
                    placeholder="45000"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Estado inicial</Label>
                  <Select
                    value={propStatus}
                    onChange={(e) => setPropStatus(e.target.value as ProposalStatus)}
                  >
                    <option value="DRAFT">Borrador</option>
                    <option value="SENT">Enviada</option>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Notas de la propuesta</Label>
                <Textarea
                  rows={2}
                  value={propNotes}
                  onChange={(e) => setPropNotes(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <R2Uploader
                    folder="proposals"
                    accept="application/pdf"
                    label={propFile ? "Cambiar PDF" : "Adjuntar PDF (R2)"}
                    onUploaded={(f) => setPropFile({ key: f.key, url: f.url, filename: f.filename })}
                  />
                  {propFile && (
                    <span className="text-xs text-muted-foreground">{propFile.filename}</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowProposalForm(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" size="sm" disabled={pending}>
                    Guardar propuesta
                  </Button>
                </div>
              </div>
            </form>
          )}

          {proposals.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no hay propuestas registradas.</p>
          ) : (
            <div className="space-y-3">
              {proposals.map((prop) => (
                <div
                  key={prop.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        v{prop.version}
                        {prop.title ? ` · ${prop.title}` : ""}
                      </span>
                      <Badge variant={PROPOSAL_BADGE[prop.status]}>
                        {PROPOSAL_STATUS_LABELS[prop.status]}
                      </Badge>
                    </div>
                    <div className="mt-1 text-sm font-medium">{formatPen(prop.amountPen)}</div>
                    {prop.notes && <p className="mt-1 text-xs text-muted-foreground">{prop.notes}</p>}
                    <div className="mt-1 text-xs text-muted-foreground">
                      Creada {formatDateShort(prop.createdAt)}
                      {prop.sentAt ? ` · Enviada ${formatDateShort(prop.sentAt)}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {prop.fileUrl && (
                      <a
                        href={prop.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2.5 text-xs hover:bg-muted"
                      >
                        <FileText className="size-3.5" />
                        PDF
                      </a>
                    )}
                    <Select
                      value={prop.status}
                      disabled={pending}
                      className="h-7 w-28 text-xs"
                      onChange={(e) => {
                        const next = e.target.value as ProposalStatus;
                        startTransition(async () => {
                          await updateProposalStatusAction(prop.id, leadId, next);
                          toast.success(
                            next === "ACCEPTED"
                              ? "Propuesta aceptada y lead marcado como Ganado"
                              : "Estado de propuesta actualizado",
                          );
                        });
                      }}
                    >
                      <option value="DRAFT">Borrador</option>
                      <option value="SENT">Enviada</option>
                      <option value="ACCEPTED">Aceptada</option>
                      <option value="REJECTED">Rechazada</option>
                    </Select>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      disabled={pending}
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() =>
                        startTransition(async () => {
                          await deleteProposalAction(prop.id, leadId);
                          toast.success("Propuesta eliminada");
                        })
                      }
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Notas internas ({notes.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={submitNote} className="space-y-2">
            <Textarea
              rows={2}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Anota acuerdos de la llamada, visita a terreno o requisitos del cliente…"
            />
            <Button type="submit" size="sm" disabled={pending || !noteBody.trim()}>
              <Send />
              Agregar nota
            </Button>
          </form>

          {notes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin notas todavía.</p>
          ) : (
            <div className="space-y-3">
              {notes.map((n) => (
                <div key={n.id} className="rounded-lg border border-border bg-muted/20 p-3 text-sm">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{n.authorName}</span>
                    <span>{formatDateShort(n.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap">{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
