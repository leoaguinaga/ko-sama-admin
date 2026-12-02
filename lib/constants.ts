import type {
  LeadSource,
  LeadStatus,
  ProjectStatus,
  ProjectType,
  ProposalStatus,
} from "./generated/prisma/client";

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  RESIDENTIAL: "Residencial",
  COMMERCIAL: "Empresa",
  PUBLIC: "Espacio público",
  HOSPITALITY: "Hospedaje",
  OTHER: "Otro",
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  DRAFT: "Borrador",
  PUBLISHED: "Publicado",
  ARCHIVED: "Archivado",
};

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "Nuevo",
  CONTACTED: "Contactado",
  VISIT_SCHEDULED: "Visita agendada",
  PROPOSAL_SENT: "Propuesta enviada",
  WON: "Ganado",
  LOST: "Perdido",
};

export const LEAD_STATUS_ORDER: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "VISIT_SCHEDULED",
  "PROPOSAL_SENT",
  "WON",
  "LOST",
];

export const LEAD_SOURCE_LABELS: Record<LeadSource, string> = {
  WEB_FORM: "Formulario web",
  WHATSAPP: "WhatsApp",
  REFERRAL: "Referido",
  OTHER: "Otro",
};

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  DRAFT: "Borrador",
  SENT: "Enviada",
  ACCEPTED: "Aceptada",
  REJECTED: "Rechazada",
};

/** Convierte etiquetas en español del front-office al enum ProjectType de Prisma. */
export function parseProjectType(input?: string | null): ProjectType {
  const normalized = (input ?? "").trim().toLowerCase();
  if (normalized === "residential" || normalized === "residencial" || normalized === "vivienda") {
    return "RESIDENTIAL";
  }
  if (normalized === "commercial" || normalized === "empresa" || normalized === "comercial") {
    return "COMMERCIAL";
  }
  if (
    normalized === "public" ||
    normalized === "espacio público" ||
    normalized === "espacio publico" ||
    normalized === "institución" ||
    normalized === "institucion"
  ) {
    return "PUBLIC";
  }
  if (normalized === "hospitality" || normalized === "hospedaje" || normalized === "hotel") {
    return "HOSPITALITY";
  }
  return "OTHER";
}

export function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatPen(amount: number | string): string {
  const num = typeof amount === "string" ? Number(amount) : amount;
  if (Number.isNaN(num)) return "S/ 0.00";
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    minimumFractionDigits: 2,
  }).format(num);
}

export function formatDateShort(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}
