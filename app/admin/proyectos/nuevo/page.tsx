import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { ProjectForm } from "../project-form";
import type { ProjectType } from "@/lib/generated/prisma/client";

export const instant = false;

export default async function NuevoProyectoPage({
  searchParams,
}: {
  searchParams: Promise<{ leadId?: string }>;
}) {
  await requireSession();
  const { leadId } = await searchParams;

  let prefill:
    | {
        name?: string;
        location?: string;
        type?: ProjectType;
        areaM2?: number | null;
        client?: string | null;
        scope?: string | null;
        summary?: string;
        leadId?: string;
      }
    | undefined;

  if (leadId) {
    const lead = await db.lead.findUnique({ where: { id: leadId } });
    if (lead) {
      prefill = {
        name: `Proyecto ${lead.name}`,
        location: lead.city ?? "",
        type: lead.projectType ?? "HOUSE",
        areaM2: lead.areaM2,
        client: lead.name,
        scope: lead.service ?? "Diseño y construcción",
        summary: lead.message?.slice(0, 240) ?? "",
        leadId: lead.id,
      };
    }
  }

  return <ProjectForm prefill={prefill} />;
}
