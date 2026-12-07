"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { PROJECT_TYPES, slugify } from "@/lib/constants";
import { deleteR2Object } from "@/lib/r2";
import { triggerSiteRebuild } from "@/lib/revalidate";
import type { ProjectStatus } from "@/lib/generated/prisma/client";

const projectSchema = z.object({
  name: z.string().trim().min(2, "Escribe un nombre").max(160),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(160)
    .regex(/^[a-z0-9-]+$/, "El slug solo puede tener letras minúsculas, números y guiones"),
  type: z.enum(PROJECT_TYPES),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
  featured: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).default(0),
  client: z.string().trim().max(160).optional().nullable(),
  location: z.string().trim().min(2, "Indica la ubicación").max(160),
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
  year: z.coerce.number().int().min(1950).max(2100).optional().nullable(),
  areaM2: z.coerce.number().int().positive().max(1_000_000).optional().nullable(),
  scope: z.string().trim().max(160).optional().nullable(),
  summary: z.string().trim().min(10, "Escribe un resumen breve").max(500),
  bodyText: z.string().max(20_000).default(""),
  seoTitle: z.string().trim().max(160).optional().nullable(),
  seoDesc: z.string().trim().max(300).optional().nullable(),
  leadId: z.string().trim().optional().nullable(),
});

function parseBodyParagraphs(bodyText: string): string[] {
  return bodyText
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function parseOptionalNumber(val: FormDataEntryValue | null): number | null {
  if (val === null || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function extractProjectForm(formData: FormData) {
  const rawName = String(formData.get("name") ?? "");
  const rawSlug = String(formData.get("slug") ?? "").trim();
  return projectSchema.safeParse({
    name: rawName,
    slug: rawSlug ? slugify(rawSlug) : slugify(rawName),
    type: formData.get("type"),
    status: formData.get("status") || "DRAFT",
    featured: formData.get("featured") === "on" || formData.get("featured") === "true",
    sortOrder: formData.get("sortOrder") || 0,
    client: String(formData.get("client") ?? "").trim() || null,
    location: formData.get("location"),
    lat: parseOptionalNumber(formData.get("lat")),
    lng: parseOptionalNumber(formData.get("lng")),
    year: parseOptionalNumber(formData.get("year")),
    areaM2: parseOptionalNumber(formData.get("areaM2")),
    scope: String(formData.get("scope") ?? "").trim() || null,
    summary: formData.get("summary"),
    bodyText: String(formData.get("bodyText") ?? ""),
    seoTitle: String(formData.get("seoTitle") ?? "").trim() || null,
    seoDesc: String(formData.get("seoDesc") ?? "").trim() || null,
    leadId: String(formData.get("leadId") ?? "").trim() || null,
  });
}

export async function createProjectAction(formData: FormData): Promise<{ error?: string }> {
  await requireSession();
  const parsed = extractProjectForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los campos del formulario" };
  }

  const d = parsed.data;
  const existing = await db.project.findUnique({ where: { slug: d.slug }, select: { id: true } });
  if (existing) {
    return { error: `Ya existe un proyecto con el slug "${d.slug}".` };
  }

  const project = await db.project.create({
    data: {
      name: d.name,
      slug: d.slug,
      type: d.type,
      status: d.status,
      featured: d.featured,
      sortOrder: d.sortOrder,
      client: d.client,
      location: d.location,
      lat: d.lat,
      lng: d.lng,
      year: d.year,
      areaM2: d.areaM2,
      scope: d.scope,
      summary: d.summary,
      body: parseBodyParagraphs(d.bodyText),
      seoTitle: d.seoTitle,
      seoDesc: d.seoDesc,
      leadId: d.leadId,
      publishedAt: d.status === "PUBLISHED" ? new Date() : null,
    },
  });

  if (d.status === "PUBLISHED") {
    await triggerSiteRebuild();
  }

  revalidatePath("/admin/proyectos");
  revalidatePath("/admin");
  redirect(`/admin/proyectos/${project.id}`);
}

export async function updateProjectAction(id: string, formData: FormData): Promise<{ error?: string; ok?: boolean }> {
  await requireSession();
  const parsed = extractProjectForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los campos del formulario" };
  }

  const d = parsed.data;
  const conflict = await db.project.findFirst({
    where: { slug: d.slug, NOT: { id } },
    select: { id: true },
  });
  if (conflict) {
    return { error: `Ya existe otro proyecto con el slug "${d.slug}".` };
  }

  const prev = await db.project.findUnique({ where: { id }, select: { status: true, publishedAt: true } });
  if (!prev) return { error: "Proyecto no encontrado" };

  await db.project.update({
    where: { id },
    data: {
      name: d.name,
      slug: d.slug,
      type: d.type,
      status: d.status,
      featured: d.featured,
      sortOrder: d.sortOrder,
      client: d.client,
      location: d.location,
      lat: d.lat,
      lng: d.lng,
      year: d.year,
      areaM2: d.areaM2,
      scope: d.scope,
      summary: d.summary,
      body: parseBodyParagraphs(d.bodyText),
      seoTitle: d.seoTitle,
      seoDesc: d.seoDesc,
      publishedAt: d.status === "PUBLISHED" ? (prev.publishedAt ?? new Date()) : prev.publishedAt,
    },
  });

  if (d.status === "PUBLISHED" || prev.status === "PUBLISHED") {
    await triggerSiteRebuild();
  }

  revalidatePath("/admin/proyectos");
  revalidatePath(`/admin/proyectos/${id}`);
  revalidatePath("/admin");
  return { ok: true };
}

export async function deleteProjectAction(id: string) {
  await requireSession();
  const project = await db.project.findUnique({
    where: { id },
    include: { images: true, beforeAfter: true },
  });
  if (!project) return;

  const keysToDelete = [
    ...project.images.map((i) => i.r2Key),
    ...project.beforeAfter.flatMap((b) => [b.beforeKey, b.afterKey]),
  ].filter(Boolean);

  await db.project.delete({ where: { id } });
  await Promise.all(keysToDelete.map((key) => deleteR2Object(key)));

  if (project.status === "PUBLISHED") {
    await triggerSiteRebuild();
  }

  revalidatePath("/admin/proyectos");
  revalidatePath("/admin");
}

export async function toggleProjectFeaturedAction(id: string, featured: boolean) {
  await requireSession();
  const project = await db.project.update({
    where: { id },
    data: { featured },
    select: { status: true },
  });
  if (project.status === "PUBLISHED") await triggerSiteRebuild();
  revalidatePath("/admin/proyectos");
}

export async function updateProjectStatusAction(id: string, status: ProjectStatus) {
  await requireSession();
  const prev = await db.project.findUnique({ where: { id }, select: { status: true, publishedAt: true } });
  if (!prev) return;
  await db.project.update({
    where: { id },
    data: {
      status,
      publishedAt: status === "PUBLISHED" ? (prev.publishedAt ?? new Date()) : prev.publishedAt,
    },
  });
  if (status === "PUBLISHED" || prev.status === "PUBLISHED") {
    await triggerSiteRebuild();
  }
  revalidatePath("/admin/proyectos");
  revalidatePath(`/admin/proyectos/${id}`);
  revalidatePath("/admin");
}

export async function moveProjectOrderAction(id: string, direction: "up" | "down") {
  await requireSession();
  const projects = await db.project.findMany({
    orderBy: [{ sortOrder: "asc" }, { year: "desc" }],
    select: { id: true, sortOrder: true },
  });
  const index = projects.findIndex((p) => p.id === id);
  if (index === -1) return;
  const swapIndex = direction === "up" ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= projects.length) return;

  const reordered = [...projects];
  const [moved] = reordered.splice(index, 1);
  reordered.splice(swapIndex, 0, moved);

  await db.$transaction(
    reordered.map((p, idx) =>
      db.project.update({
        where: { id: p.id },
        data: { sortOrder: idx + 1 },
      }),
    ),
  );

  await triggerSiteRebuild();
  revalidatePath("/admin/proyectos");
}

// ── Galería y Antes/Después (R2) ───────────────────────────────

export async function addProjectImageAction(input: {
  projectId: string;
  r2Key: string;
  url: string;
  width: number | null;
  height: number | null;
  alt: string;
}) {
  await requireSession();
  const count = await db.projectImage.count({ where: { projectId: input.projectId } });
  const img = await db.projectImage.create({
    data: {
      projectId: input.projectId,
      r2Key: input.r2Key,
      url: input.url,
      width: input.width,
      height: input.height,
      alt: input.alt.trim() || "Imagen de proyecto Ko-Sama",
      sortOrder: count + 1,
    },
  });

  // Si el proyecto aún no tiene portada, asignarla automáticamente
  const project = await db.project.findUnique({
    where: { id: input.projectId },
    select: { coverId: true, status: true },
  });
  if (project && !project.coverId) {
    await db.project.update({
      where: { id: input.projectId },
      data: { coverId: img.id },
    });
  }
  if (project?.status === "PUBLISHED") await triggerSiteRebuild();

  revalidatePath(`/admin/proyectos/${input.projectId}`);
  revalidatePath("/admin/proyectos");
  return img;
}

export async function updateProjectImageAction(
  imageId: string,
  projectId: string,
  data: { alt: string; caption?: string | null },
) {
  await requireSession();
  await db.projectImage.update({
    where: { id: imageId },
    data: {
      alt: data.alt.trim() || "Imagen de proyecto Ko-Sama",
      caption: data.caption?.trim() || null,
    },
  });
  revalidatePath(`/admin/proyectos/${projectId}`);
}

export async function setProjectCoverAction(projectId: string, imageId: string) {
  await requireSession();
  const project = await db.project.update({
    where: { id: projectId },
    data: { coverId: imageId },
    select: { status: true },
  });
  if (project.status === "PUBLISHED") await triggerSiteRebuild();
  revalidatePath(`/admin/proyectos/${projectId}`);
  revalidatePath("/admin/proyectos");
}

export async function deleteProjectImageAction(imageId: string, projectId: string) {
  await requireSession();
  const img = await db.projectImage.findUnique({ where: { id: imageId } });
  if (!img) return;

  await db.projectImage.delete({ where: { id: imageId } });
  await deleteR2Object(img.r2Key);

  revalidatePath(`/admin/proyectos/${projectId}`);
  revalidatePath("/admin/proyectos");
}

export async function saveBeforeAfterAction(input: {
  projectId: string;
  id?: string;
  beforeKey: string;
  beforeUrl: string;
  afterKey: string;
  afterUrl: string;
  alt: string;
  demo: boolean;
}) {
  await requireSession();
  if (input.id) {
    await db.beforeAfter.update({
      where: { id: input.id },
      data: {
        beforeKey: input.beforeKey,
        beforeUrl: input.beforeUrl,
        afterKey: input.afterKey,
        afterUrl: input.afterUrl,
        alt: input.alt.trim() || "Comparativa antes y después",
        demo: input.demo,
      },
    });
  } else {
    await db.beforeAfter.create({
      data: {
        projectId: input.projectId,
        beforeKey: input.beforeKey,
        beforeUrl: input.beforeUrl,
        afterKey: input.afterKey,
        afterUrl: input.afterUrl,
        alt: input.alt.trim() || "Comparativa antes y después",
        demo: input.demo,
      },
    });
  }
  revalidatePath(`/admin/proyectos/${input.projectId}`);
}

export async function deleteBeforeAfterAction(id: string, projectId: string) {
  await requireSession();
  const ba = await db.beforeAfter.findUnique({ where: { id } });
  if (!ba) return;
  await db.beforeAfter.delete({ where: { id } });
  await Promise.all([deleteR2Object(ba.beforeKey), deleteR2Object(ba.afterKey)]);
  revalidatePath(`/admin/proyectos/${projectId}`);
}
