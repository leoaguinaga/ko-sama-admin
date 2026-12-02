import "server-only";
import { NextResponse } from "next/server";
import type { BeforeAfter, Project, ProjectImage } from "./generated/prisma/client";
import { PROJECT_TYPE_LABELS } from "./constants";

export function getCorsHeaders(request: Request, methods: string): Record<string, string> {
  const configured = process.env.FRONT_ORIGIN?.trim();
  const reqOrigin = request.headers.get("origin");
  let allowOrigin = "*";

  if (configured) {
    const allowed = configured
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (reqOrigin && allowed.includes(reqOrigin)) {
      allowOrigin = reqOrigin;
    } else if (allowed[0]) {
      allowOrigin = allowed[0];
    }
  }

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin",
  };
}

/**
 * Si PUBLIC_API_TOKEN está definido en .env, exige `Authorization: Bearer <token>`.
 * Si no está definido (p.ej. desarrollo local), permite la lectura libremente.
 */
export function verifyPublicReadToken(request: Request): NextResponse | null {
  const expected = process.env.PUBLIC_API_TOKEN?.trim();
  if (!expected) return null;

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (token !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

type ProjectWithMedia = Project & {
  cover: ProjectImage | null;
  images: ProjectImage[];
  beforeAfter: BeforeAfter[];
};

export function serializePublicProject(p: ProjectWithMedia) {
  const cover = p.cover ?? p.images[0] ?? null;
  const firstBA = p.beforeAfter[0] ?? null;

  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    type: PROJECT_TYPE_LABELS[p.type],
    typeCode: p.type,
    location: p.location,
    year: p.year,
    areaM2: p.areaM2,
    client: p.client ?? undefined,
    scope: p.scope ?? "",
    summary: p.summary,
    body: p.body,
    order: p.sortOrder,
    featured: p.featured,
    coords: p.lng !== null && p.lat !== null ? ([p.lng, p.lat] as [number, number]) : null,
    cover: cover
      ? {
          url: cover.url,
          width: cover.width,
          height: cover.height,
          alt: cover.alt,
        }
      : null,
    coverAlt: cover?.alt ?? p.name,
    gallery: p.images.map((img) => ({
      url: img.url,
      width: img.width,
      height: img.height,
      alt: img.alt,
      caption: img.caption ?? undefined,
    })),
    beforeAfter: firstBA
      ? {
          before: firstBA.beforeUrl,
          after: firstBA.afterUrl,
          alt: firstBA.alt,
          demo: firstBA.demo,
        }
      : undefined,
    seoTitle: p.seoTitle ?? undefined,
    seoDesc: p.seoDesc ?? undefined,
    publishedAt: p.publishedAt?.toISOString() ?? null,
  };
}

// Rate limit simple en memoria por IP para POST /api/public/leads (10 envíos / 15 min)
const rateBucket = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 10;

export function checkLeadRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateBucket.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBucket.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}
