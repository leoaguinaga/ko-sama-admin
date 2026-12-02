import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { isR2Configured } from "@/lib/r2";

const UPLOADS_ROOT = path.resolve(process.cwd(), "public", "uploads");

export async function PUT(request: Request) {
  if (process.env.NODE_ENV === "production" || isR2Configured()) {
    return NextResponse.json({ error: "No disponible en este entorno" }, { status: 403 });
  }

  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const key = searchParams.get("key")?.trim() ?? "";
  if (!key || key.includes("..") || key.startsWith("/") || !/^[a-z0-9/_.-]+$/i.test(key)) {
    return NextResponse.json({ error: "Key inválida" }, { status: 400 });
  }

  const target = path.resolve(UPLOADS_ROOT, key);
  if (!target.startsWith(UPLOADS_ROOT + path.sep)) {
    return NextResponse.json({ error: "Ruta inválida" }, { status: 400 });
  }

  const buffer = Buffer.from(await request.arrayBuffer());
  if (buffer.byteLength === 0 || buffer.byteLength > 25 * 1024 * 1024) {
    return NextResponse.json({ error: "Tamaño de archivo inválido" }, { status: 400 });
  }

  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, buffer);

  return new NextResponse(null, { status: 200 });
}
