import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_PROPOSAL_TYPES,
  buildR2Key,
  createPresignedUpload,
  deleteR2Object,
  isR2Configured,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
} from "@/lib/r2";

const uploadRequestSchema = z.object({
  folder: z.enum(["projects", "hero", "founder", "proposals"]),
  contentType: z.string().min(3).max(120),
  size: z.number().int().positive(),
  filename: z.string().max(200).optional(),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const parsed = uploadRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Parámetros inválidos", details: parsed.error.flatten() }, { status: 422 });
  }

  if (!isR2Configured()) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        {
          error:
            "Cloudflare R2 no está configurado. Agrega R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME y R2_PUBLIC_URL en .env.",
        },
        { status: 503 },
      );
    }

    const { folder, contentType, size, filename } = parsed.data;
    const isProposal = folder === "proposals";
    const allowed = isProposal ? ALLOWED_PROPOSAL_TYPES : ALLOWED_IMAGE_TYPES;
    const maxBytes = isProposal ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
    if (!allowed.has(contentType)) {
      return NextResponse.json({ error: `Tipo de archivo no permitido: ${contentType}` }, { status: 400 });
    }
    if (size <= 0 || size > maxBytes) {
      return NextResponse.json({ error: "El archivo excede el límite permitido" }, { status: 400 });
    }

    const key = buildR2Key(folder, contentType, filename);
    const origin = new URL(request.url).origin;
    return NextResponse.json({
      uploadUrl: `${origin}/api/admin/upload/local?key=${encodeURIComponent(key)}`,
      key,
      publicUrl: `${origin}/uploads/${key}`,
    });
  }

  try {
    const result = await createPresignedUpload(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error generando URL de subida";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

const deleteRequestSchema = z.object({
  key: z.string().min(3).max(400),
});

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const parsed = deleteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Key inválida" }, { status: 422 });
  }

  await deleteR2Object(parsed.data.key);
  return new NextResponse(null, { status: 204 });
}
