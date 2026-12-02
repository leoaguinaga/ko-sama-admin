import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCorsHeaders, serializePublicProject, verifyPublicReadToken } from "@/lib/public-api";

export async function OPTIONS(request: Request) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(request: Request) {
  const cors = getCorsHeaders(request, "GET, OPTIONS");
  const unauthorized = verifyPublicReadToken(request);
  if (unauthorized) return unauthorized;

  const { searchParams } = new URL(request.url);
  const featuredOnly = searchParams.get("featured") === "true";

  const projects = await db.project.findMany({
    where: {
      status: "PUBLISHED",
      ...(featuredOnly ? { featured: true } : {}),
    },
    orderBy: [{ sortOrder: "asc" }, { year: "desc" }],
    include: {
      cover: true,
      images: { orderBy: { sortOrder: "asc" } },
      beforeAfter: true,
    },
  });

  return NextResponse.json(
    { projects: projects.map(serializePublicProject) },
    {
      headers: {
        ...cors,
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}
