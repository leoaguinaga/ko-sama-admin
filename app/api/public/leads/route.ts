import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { parseProjectType } from "@/lib/constants";
import { checkLeadRateLimit, getCorsHeaders } from "@/lib/public-api";

const leadPayloadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40),
  email: z.string().trim().email().max(160).optional().or(z.literal("")),
  city: z.string().trim().max(120).optional(),
  areaM2: z.coerce.number().int().positive().max(1_000_000).optional(),
  message: z.string().trim().max(4000).optional(),
  service: z.string().trim().max(160).optional(),
  space: z.string().trim().max(160).optional(),
  projectType: z.string().trim().max(80).optional(),
  areaRange: z.string().trim().max(120).optional(),
  siteState: z.string().trim().max(160).optional(),
  timeline: z.string().trim().max(160).optional(),
  budget: z.string().trim().max(160).optional(),
  contactPref: z.string().trim().max(60).optional(),
  company: z.string().optional(), // honeypot
  utm: z
    .object({
      source: z.string().nullable().optional(),
      medium: z.string().nullable().optional(),
      campaign: z.string().nullable().optional(),
      referrer: z.string().nullable().optional(),
    })
    .optional(),
});

const esc = (v: unknown) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

async function notifyLeadByEmail(lead: {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  contactPref: string | null;
  service: string | null;
  space: string | null;
  areaRange: string | null;
  areaM2: number | null;
  siteState: string | null;
  timeline: string | null;
  budget: string | null;
  city: string | null;
  message: string | null;
}) {
  const key = process.env.RESEND_API_KEY?.trim();
  const to = process.env.LEADS_NOTIFY_TO?.trim();
  if (!key || !to) return;

  const rows = [
    ["Nombre", lead.name],
    ["Teléfono", lead.phone],
    ["Correo", lead.email],
    ["Prefiere", lead.contactPref],
    ["Servicio", lead.service],
    ["Lugar", lead.space],
    ["Área", lead.areaRange],
    ["Área exacta (m²)", lead.areaM2],
    ["Estado del lugar", lead.siteState],
    ["Inicio", lead.timeline],
    ["Presupuesto", lead.budget],
    ["Ubicación", lead.city],
    ["Mensaje", lead.message],
  ]
    .filter(([, value]) => value !== null && value !== undefined && value !== "")
    .map(([label, value]) => `<tr><td style="padding:4px 12px 4px 0"><b>${label}</b></td><td>${esc(value)}</td></tr>`)
    .join("");

  const subject = ["Nueva cotización", lead.name, lead.service, lead.areaRange, lead.budget]
    .filter(Boolean)
    .join(" · ");

  const adminUrl = process.env.BETTER_AUTH_URL
    ? `${process.env.BETTER_AUTH_URL.replace(/\/+$/, "")}/admin/leads/${lead.id}`
    : null;

  const html = `
    <div style="font-family:system-ui,sans-serif;line-height:1.5">
      <h2 style="margin:0 0 12px">Nueva cotización recibida</h2>
      <table>${rows}</table>
      ${adminUrl ? `<p style="margin-top:16px"><a href="${esc(adminUrl)}">Ver en el back-office →</a></p>` : ""}
    </div>
  `;

  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.LEADS_FROM ?? "Ko-Sama Web <web@kosama.pe>",
        to: to.split(",").map((s) => s.trim()),
        reply_to: lead.email || undefined,
        subject,
        html,
      }),
    });
  } catch (err) {
    console.error("[leads] Error enviando correo vía Resend:", err);
  }
}

export async function OPTIONS(request: Request) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "POST, OPTIONS") });
}

export async function POST(request: Request) {
  const cors = getCorsHeaders(request, "POST, OPTIONS");

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  if (!checkLeadRateLimit(ip)) {
    return NextResponse.json(
      { error: "Demasiadas solicitudes. Intenta nuevamente en unos minutos." },
      { status: 429, headers: cors },
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400, headers: cors });
  }

  // Honeypot: responder éxito silencioso si un bot rellena "company"
  if (raw && typeof raw === "object" && "company" in raw && (raw as { company?: unknown }).company) {
    return new NextResponse(null, { status: 204, headers: cors });
  }

  const parsed = leadPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos", details: parsed.error.flatten() },
      { status: 422, headers: cors },
    );
  }

  const data = parsed.data;
  const lead = await db.lead.create({
    data: {
      name: data.name,
      phone: data.phone,
      email: data.email || null,
      city: data.city || null,
      areaM2: data.areaM2 ?? null,
      message: data.message || null,
      service: data.service || null,
      space: data.space || null,
      projectType: parseProjectType(data.projectType ?? data.space),
      areaRange: data.areaRange || null,
      siteState: data.siteState || null,
      timeline: data.timeline || null,
      budget: data.budget || null,
      contactPref: data.contactPref || null,
      source: "WEB_FORM",
      status: "NEW",
      utm: data.utm ?? undefined,
    },
  });

  // No bloquea la respuesta si Resend falla
  await notifyLeadByEmail(lead);

  return NextResponse.json({ id: lead.id, ok: true }, { status: 201, headers: cors });
}
