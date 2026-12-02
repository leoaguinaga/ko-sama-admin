"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { triggerSiteRebuild } from "@/lib/revalidate";
import type { Prisma } from "@/lib/generated/prisma/client";

const settingsSchema = z.object({
  name: z.string().trim().min(1).max(80),
  tagline: z.string().trim().min(1).max(120),
  founded: z.coerce.number().int().min(1950).max(2100),
  city: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(6).max(40),
  whatsapp: z.string().trim().min(6).max(30),
  email: z.string().trim().email().max(160),
  address: z.string().trim().min(2).max(240),
  hours: z.string().trim().min(2).max(160),
  instagram: z.string().trim().max(240).optional().nullable(),
  stats: z.array(z.object({ label: z.string().trim().min(1), value: z.string().trim().min(1) })),
  places: z.array(z.string().trim().min(1)),
  clients: z.array(z.object({ group: z.string().trim().min(1), names: z.array(z.string().trim().min(1)) })),
  founder: z.object({
    name: z.string().trim().min(1),
    firstName: z.string().trim().min(1),
    title: z.string().trim().min(1),
    portraitUrl: z.string().nullable(),
    portraitKey: z.string().nullable(),
    portraitAlt: z.string().trim(),
    bio: z.array(z.string().trim().min(1)),
  }),
  heroImages: z.array(
    z.object({
      key: z.string().min(1),
      url: z.string().url(),
      alt: z.string().trim(),
      width: z.number().nullable().optional(),
      height: z.number().nullable().optional(),
    }),
  ),
  legal: z.object({
    businessName: z.string().trim().nullable(),
    ruc: z.string().trim().nullable(),
    fiscalAddress: z.string().trim().nullable(),
    privacyEmail: z.string().trim(),
    retentionMonths: z.coerce.number().int().min(1).max(120),
    privacyUpdated: z.string().trim(),
  }),
});

export type SettingsPayload = z.infer<typeof settingsSchema>;

export async function saveSettingsAction(payload: SettingsPayload): Promise<{ ok?: boolean; error?: string }> {
  await requireSession();
  const parsed = settingsSchema.safeParse(payload);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los campos de ajustes" };
  }
  const d = parsed.data;

  await db.siteSettings.upsert({
    where: { id: 1 },
    create: {
      id: 1,
      name: d.name,
      tagline: d.tagline,
      founded: d.founded,
      city: d.city,
      phone: d.phone,
      whatsapp: d.whatsapp,
      email: d.email,
      address: d.address,
      hours: d.hours,
      instagram: d.instagram || null,
      stats: d.stats as Prisma.InputJsonValue,
      places: d.places as Prisma.InputJsonValue,
      clients: d.clients as Prisma.InputJsonValue,
      founder: d.founder as Prisma.InputJsonValue,
      heroImages: d.heroImages as Prisma.InputJsonValue,
      legal: d.legal as Prisma.InputJsonValue,
    },
    update: {
      name: d.name,
      tagline: d.tagline,
      founded: d.founded,
      city: d.city,
      phone: d.phone,
      whatsapp: d.whatsapp,
      email: d.email,
      address: d.address,
      hours: d.hours,
      instagram: d.instagram || null,
      stats: d.stats as Prisma.InputJsonValue,
      places: d.places as Prisma.InputJsonValue,
      clients: d.clients as Prisma.InputJsonValue,
      founder: d.founder as Prisma.InputJsonValue,
      heroImages: d.heroImages as Prisma.InputJsonValue,
      legal: d.legal as Prisma.InputJsonValue,
    },
  });

  await triggerSiteRebuild();
  revalidatePath("/admin/ajustes");
  return { ok: true };
}

export async function manualRebuildSiteAction(): Promise<{ triggered: boolean; reason?: string }> {
  await requireSession();
  return triggerSiteRebuild(true);
}
