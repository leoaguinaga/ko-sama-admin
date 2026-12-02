import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCorsHeaders, serializePublicProject, verifyPublicReadToken } from "@/lib/public-api";

export async function OPTIONS(request: Request) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const cors = getCorsHeaders(request, "GET, OPTIONS");
  const unauthorized = verifyPublicReadToken(request);
  if (unauthorized) return unauthorized;

  const { slug } = await context.params;
  const project = await db.project.findFirst({
    where: { slug, status: "PUBLISHED" },
    include: {
      cover: true,
      images: { orderBy: { sortOrder: "asc" } },
      beforeAfter: true,
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404, headers: cors });
  }

  return NextResponse.json(
    { project: serializePublicProject(project) },
    {
      headers: {
        ...cors,
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}
