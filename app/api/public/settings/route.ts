import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCorsHeaders, verifyPublicReadToken } from "@/lib/public-api";

export async function OPTIONS(request: Request) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(request: Request) {
  const cors = getCorsHeaders(request, "GET, OPTIONS");
  const unauthorized = verifyPublicReadToken(request);
  if (unauthorized) return unauthorized;

  const settings = await db.siteSettings.findUnique({ where: { id: 1 } });
  if (!settings) {
    return NextResponse.json({ error: "Settings not initialized" }, { status: 404, headers: cors });
  }

  return NextResponse.json(
    {
      site: {
        name: settings.name,
        tagline: settings.tagline,
        founded: settings.founded,
        city: settings.city,
        phone: settings.phone,
        whatsapp: settings.whatsapp,
        email: settings.email,
        address: settings.address,
        hours: settings.hours,
        instagram: settings.instagram,
      },
      stats: settings.stats,
      places: settings.places,
      clients: settings.clients,
      process: settings.process,
      founder: settings.founder,
      heroImages: settings.heroImages,
      legal: settings.legal,
      updatedAt: settings.updatedAt.toISOString(),
    },
    {
      headers: {
        ...cors,
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}
