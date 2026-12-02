import { db } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { SettingsForm } from "./settings-form";
import type { SettingsPayload } from "./actions";

export const instant = false;

export default async function AjustesPage() {
  await requireSession();
  const row = await db.siteSettings.findUnique({ where: { id: 1 } });

  const initial: SettingsPayload = {
    name: row?.name ?? "Ko-Sama",
    tagline: row?.tagline ?? "Arquitectos E.I.R.L.",
    founded: row?.founded ?? 2014,
    city: row?.city ?? "Chiclayo",
    phone: row?.phone ?? "+51 978 100 062",
    whatsapp: row?.whatsapp ?? "51978100062",
    email: row?.email ?? "hola@ko-sama.com",
    address: row?.address ?? "Chiclayo, Lambayeque, Perú",
    hours: row?.hours ?? "Lunes a sábado, 9:00 a 18:00",
    instagram: row?.instagram ?? "",
    stats: Array.isArray(row?.stats) ? (row.stats as SettingsPayload["stats"]) : [],
    places: Array.isArray(row?.places) ? (row.places as string[]) : [],
    clients: Array.isArray(row?.clients) ? (row.clients as SettingsPayload["clients"]) : [],
    founder:
      row?.founder && typeof row.founder === "object" && !Array.isArray(row.founder)
        ? {
            name: "Jorge Guerrero",
            firstName: "Jorge",
            title: "Arquitecto",
            portraitUrl: null,
            portraitKey: null,
            portraitAlt: "Retrato de Jorge Guerrero",
            bio: [],
            ...(row.founder as Partial<SettingsPayload["founder"]>),
          }
        : {
            name: "Jorge Guerrero",
            firstName: "Jorge",
            title: "Arquitecto",
            portraitUrl: null,
            portraitKey: null,
            portraitAlt: "Retrato de Jorge Guerrero",
            bio: [],
          },
    heroImages: Array.isArray(row?.heroImages) ? (row.heroImages as SettingsPayload["heroImages"]) : [],
    legal:
      row?.legal && typeof row.legal === "object" && !Array.isArray(row.legal)
        ? {
            businessName: null,
            ruc: null,
            fiscalAddress: null,
            privacyEmail: row.email,
            retentionMonths: 24,
            privacyUpdated: "2026-10-16",
            ...(row.legal as Partial<SettingsPayload["legal"]>),
          }
        : {
            businessName: null,
            ruc: null,
            fiscalAddress: null,
            privacyEmail: row?.email ?? "hola@ko-sama.com",
            retentionMonths: 24,
            privacyUpdated: "2026-10-16",
          },
  };

  return <SettingsForm initial={initial} />;
}
