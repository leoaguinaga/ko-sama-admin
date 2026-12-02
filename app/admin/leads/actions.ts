"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { deleteR2Object } from "@/lib/r2";
import type { LeadSource, LeadStatus, ProjectType, ProposalStatus } from "@/lib/generated/prisma/client";

const manualLeadSchema = z.object({
  name: z.string().trim().min(2, "Escribe el nombre").max(120),
  phone: z.string().trim().min(6, "Escribe un teléfono válido").max(40),
  email: z.string().trim().email("Correo inválido").max(160).optional().or(z.literal("")),
  city: z.string().trim().max(120).optional(),
  projectType: z.enum(["RESIDENTIAL", "COMMERCIAL", "PUBLIC", "HOSPITALITY", "OTHER"]).optional(),
  service: z.string().trim().max(160).optional(),
  space: z.string().trim().max(160).optional(),
  areaM2: z.coerce.number().int().positive().max(1_000_000).optional(),
  budget: z.string().trim().max(160).optional(),
  timeline: z.string().trim().max(160).optional(),
  source: z.enum(["WEB_FORM", "WHATSAPP", "REFERRAL", "OTHER"]).default("WHATSAPP"),
  message: z.string().trim().max(4000).optional(),
});

export async function createManualLeadAction(formData: FormData): Promise<{ error?: string }> {
  await requireSession();
  const areaRaw = formData.get("areaM2");
  const parsed = manualLeadSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone"),
    email: formData.get("email") || "",
    city: formData.get("city") || undefined,
    projectType: (formData.get("projectType") as ProjectType) || undefined,
    service: formData.get("service") || undefined,
    space: formData.get("space") || undefined,
    areaM2: areaRaw && String(areaRaw).trim() !== "" ? Number(areaRaw) : undefined,
    budget: formData.get("budget") || undefined,
    timeline: formData.get("timeline") || undefined,
    source: (formData.get("source") as LeadSource) || "WHATSAPP",
    message: formData.get("message") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los campos del formulario" };
  }

  const d = parsed.data;
  const lead = await db.lead.create({
    data: {
      name: d.name,
      phone: d.phone,
      email: d.email || null,
      city: d.city || null,
      projectType: d.projectType ?? null,
      service: d.service || null,
      space: d.space || null,
      areaM2: d.areaM2 ?? null,
      budget: d.budget || null,
      timeline: d.timeline || null,
      source: d.source,
      status: "NEW",
      message: d.message || null,
    },
  });

  revalidatePath("/admin/leads");
  revalidatePath("/admin");
  redirect(`/admin/leads/${lead.id}`);
}

export async function updateLeadStatusAction(id: string, status: LeadStatus) {
  await requireSession();
  await db.lead.update({
    where: { id },
    data: { status },
  });
  revalidatePath("/admin/leads");
  revalidatePath(`/admin/leads/${id}`);
  revalidatePath("/admin");
}

export async function updateLeadFollowUpAction(
  id: string,
  data: {
    status: LeadStatus;
    nextAction: string;
    nextActionAt: string;
    lostReason: string;
  },
) {
  await requireSession();
  await db.lead.update({
    where: { id },
    data: {
      status: data.status,
      nextAction: data.nextAction.trim() || null,
      nextActionAt: data.nextActionAt ? new Date(data.nextActionAt) : null,
      lostReason: data.status === "LOST" ? data.lostReason.trim() || null : null,
    },
  });
  revalidatePath("/admin/leads");
  revalidatePath(`/admin/leads/${id}`);
  revalidatePath("/admin");
}

export async function addLeadNoteAction(leadId: string, body: string): Promise<{ error?: string }> {
  const { user } = await requireSession();
  const clean = body.trim();
  if (!clean) return { error: "Escribe una nota" };

  await db.leadNote.create({
    data: {
      leadId,
      authorId: user.id,
      body: clean,
    },
  });

  revalidatePath(`/admin/leads/${leadId}`);
  return {};
}

export async function deleteLeadAction(id: string) {
  await requireSession();
  const proposals = await db.proposal.findMany({ where: { leadId: id }, select: { fileKey: true } });
  await db.lead.delete({ where: { id } });
  await Promise.all(proposals.map((p) => (p.fileKey ? deleteR2Object(p.fileKey) : Promise.resolve())));

  revalidatePath("/admin/leads");
  revalidatePath("/admin");
  redirect("/admin/leads");
}

// ── Propuestas ─────────────────────────────────────────────────

export async function createProposalAction(input: {
  leadId: string;
  title?: string;
  amountPen: number;
  fileKey?: string | null;
  fileUrl?: string | null;
  notes?: string;
  status?: ProposalStatus;
}): Promise<{ error?: string }> {
  await requireSession();
  if (!Number.isFinite(input.amountPen) || input.amountPen <= 0) {
    return { error: "Ingresa un monto válido en soles (PEN)" };
  }

  const last = await db.proposal.findFirst({
    where: { leadId: input.leadId },
    orderBy: { version: "desc" },
    select: { version: true },
  });

  const status = input.status ?? "DRAFT";
  await db.proposal.create({
    data: {
      leadId: input.leadId,
      version: (last?.version ?? 0) + 1,
      title: input.title?.trim() || null,
      amountPen: input.amountPen,
      fileKey: input.fileKey || null,
      fileUrl: input.fileUrl || null,
      notes: input.notes?.trim() || null,
      status,
      sentAt: status === "SENT" ? new Date() : null,
    },
  });

  if (status === "SENT") {
    await db.lead.update({
      where: { id: input.leadId },
      data: { status: "PROPOSAL_SENT" },
    });
  }

  revalidatePath(`/admin/leads/${input.leadId}`);
  revalidatePath("/admin/leads");
  revalidatePath("/admin");
  return {};
}

export async function updateProposalStatusAction(
  proposalId: string,
  leadId: string,
  status: ProposalStatus,
) {
  await requireSession();
  await db.proposal.update({
    where: { id: proposalId },
    data: {
      status,
      ...(status === "SENT" ? { sentAt: new Date() } : {}),
    },
  });

  if (status === "ACCEPTED") {
    await db.lead.update({
      where: { id: leadId },
      data: { status: "WON" },
    });
  } else if (status === "SENT") {
    await db.lead.update({
      where: { id: leadId },
      data: { status: "PROPOSAL_SENT" },
    });
  }

  revalidatePath(`/admin/leads/${leadId}`);
  revalidatePath("/admin/leads");
  revalidatePath("/admin");
}

export async function deleteProposalAction(proposalId: string, leadId: string) {
  await requireSession();
  const prop = await db.proposal.findUnique({ where: { id: proposalId } });
  if (!prop) return;
  await db.proposal.delete({ where: { id: proposalId } });
  if (prop.fileKey) await deleteR2Object(prop.fileKey);
  revalidatePath(`/admin/leads/${leadId}`);
}
