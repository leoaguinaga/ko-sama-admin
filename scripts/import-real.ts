/**
 * Importa los proyectos reales (scripts/data/real-projects.json + fotos de ../data)
 * a Cloudflare R2 y a la base de datos.
 *
 * - Optimiza cada foto (WebP, máx. 2400 px por lado) y la sube a R2 en
 *   projects/<slug>/<nn>.webp. Si el objeto ya existe en R2 no se vuelve a subir.
 * - Crea o actualiza cada proyecto por slug y reemplaza su galería.
 *   Se puede volver a correr sin duplicar nada.
 *
 * Uso (las variables R2_* y DATABASE_URL se leen del entorno):
 *   pnpm exec tsx --env-file=.env.production.local scripts/import-real.ts --target prod --dry-run
 *   pnpm exec tsx --env-file=.env.production.local scripts/import-real.ts --target prod
 *
 * --target local|prod es obligatorio y debe coincidir con DATABASE_URL
 * (localhost para local, otro host para prod), para no escribir en la base equivocada.
 * --only <slug> importa un solo proyecto.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";
import type { ProjectType } from "../lib/generated/prisma/client";

interface RealProject {
  slug: string;
  name: string;
  type: ProjectType;
  folder: string;
  order: number;
  location: string;
  summary: string;
  terrenoM2: number | null;
  construidaM2: number | null;
  niveles: number | string | null;
  client: string | null;
  scope: string | null;
  featured: boolean;
  draft: boolean;
}

interface PreparedImage {
  key: string;
  url: string;
  width: number;
  height: number;
  alt: string;
  source: string;
  bytes: number;
  uploaded: boolean;
}

const { values: args } = parseArgs({
  options: {
    target: { type: "string" },
    "dry-run": { type: "boolean", default: false },
    only: { type: "string" },
  },
});

const DRY_RUN = args["dry-run"] ?? false;
const DATA_DIR = path.resolve(process.cwd(), "../data");
const MANIFEST = path.resolve(process.cwd(), "scripts/data/real-projects.json");
const IMAGE_EXT = /\.(jpe?g|png|webp|avif)$/i;
const MAX_SIDE = 2400;
const CONCURRENCY = 4;

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function checkTarget() {
  const target = args.target;
  if (target !== "local" && target !== "prod") fail("Indica --target local o --target prod");
  const url = process.env.DATABASE_URL;
  if (!url) fail("Falta DATABASE_URL");
  const host = new URL(url).hostname;
  const isLocal = host === "localhost" || host === "127.0.0.1";
  if (target === "local" && !isLocal) fail(`--target local pero DATABASE_URL apunta a ${host}`);
  if (target === "prod" && isLocal) fail("--target prod pero DATABASE_URL apunta a localhost");
  return { target, host };
}

function r2() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, "");
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) {
    fail("Faltan variables R2_* (ACCOUNT_ID, ACCESS_KEY_ID, SECRET_ACCESS_KEY, BUCKET_NAME, PUBLIC_URL)");
  }
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
  return { client, bucket, publicUrl };
}

const collator = new Intl.Collator("es", { numeric: true, sensitivity: "base" });

/** Fotos de la carpeta en orden natural, con la «FOTO PRINCIPAL» primero. */
async function listPhotos(folder: string): Promise<string[]> {
  const dir = path.join(DATA_DIR, folder);
  const files = (await readdir(dir)).filter((f) => IMAGE_EXT.test(f)).sort(collator.compare);
  const main = files.findIndex((f) => /foto\s*principal/i.test(f));
  if (main > 0) files.unshift(...files.splice(main, 1));
  return files.map((f) => path.join(dir, f));
}

async function objectExists(client: S3Client, bucket: string, key: string) {
  try {
    await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (err) {
    const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 404) return false;
    throw err;
  }
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>) {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

async function prepareImages(p: RealProject, storage: ReturnType<typeof r2>): Promise<PreparedImage[]> {
  const photos = await listPhotos(p.folder);
  if (photos.length === 0) fail(`${p.slug}: la carpeta ${p.folder} no tiene fotos`);

  return mapLimit(photos, CONCURRENCY, async (source, i) => {
    const key = `projects/${p.slug}/${String(i + 1).padStart(2, "0")}.webp`;
    const { data, info } = await sharp(await readFile(source), { limitInputPixels: false })
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });

    let uploaded = false;
    if (!DRY_RUN && !(await objectExists(storage.client, storage.bucket, key))) {
      await storage.client.send(
        new PutObjectCommand({
          Bucket: storage.bucket,
          Key: key,
          Body: data,
          ContentType: "image/webp",
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
      uploaded = true;
    }

    return {
      key,
      url: `${storage.publicUrl}/${key}`,
      width: info.width,
      height: info.height,
      alt: i === 0 ? `${p.name}, vista principal` : `${p.name}, foto ${i + 1}`,
      source: path.relative(DATA_DIR, source),
      bytes: data.length,
      uploaded,
    };
  });
}

const fmt = (n: number) => n.toLocaleString("es-PE", { maximumFractionDigits: 2 });

function bodyFor(p: RealProject): string[] {
  const parts: string[] = [];
  if (p.terrenoM2) parts.push(`Terreno de ${fmt(p.terrenoM2)} m²`);
  if (p.construidaM2) {
    const niveles =
      typeof p.niveles === "number" ? ` en ${p.niveles} niveles` : p.niveles ? ` en ${p.niveles}` : "";
    parts.push(`${fmt(p.construidaM2)} m² construidos${niveles}`);
  }
  return parts.length ? [`${parts.join(", ")}.`] : [];
}

async function main() {
  const { target, host } = checkTarget();
  const storage = r2();
  let projects: RealProject[] = JSON.parse(await readFile(MANIFEST, "utf8"));
  if (args.only) projects = projects.filter((p) => p.slug === args.only);
  if (projects.length === 0) fail("No hay proyectos que importar");

  console.log(
    `${DRY_RUN ? "[PRUEBA] " : ""}Destino: ${target} (${host}) · bucket ${storage.bucket} · ${projects.length} proyectos\n`,
  );

  // La base se importa después de validar el entorno, porque lib/db lee DATABASE_URL al cargar.
  const { db } = await import("../lib/db");
  let totalImages = 0;
  let totalBytes = 0;
  let totalUploaded = 0;

  try {
    for (const p of projects) {
      const images = await prepareImages(p, storage);
      const bytes = images.reduce((s, img) => s + img.bytes, 0);
      totalImages += images.length;
      totalBytes += bytes;
      totalUploaded += images.filter((img) => img.uploaded).length;

      const status = p.draft ? "DRAFT" : "PUBLISHED";
      console.log(
        `• ${p.slug.padEnd(36)} ${p.type.padEnd(13)} ${status.padEnd(9)} ${String(images.length).padStart(2)} fotos ` +
          `${(bytes / 1e6).toFixed(1).padStart(5)} MB  ← ${p.folder}`,
      );
      if (DRY_RUN) continue;

      const data = {
        name: p.name,
        type: p.type,
        status,
        featured: p.featured,
        sortOrder: p.order,
        client: p.client,
        location: p.location,
        year: null,
        areaM2: p.construidaM2 ? Math.round(p.construidaM2) : null,
        scope: p.scope,
        summary: p.summary,
        body: bodyFor(p),
      } as const;

      await db.$transaction(async (tx) => {
        const existing = await tx.project.findUnique({ where: { slug: p.slug }, select: { id: true, publishedAt: true } });
        const project = existing
          ? await tx.project.update({
              where: { id: existing.id },
              data: { ...data, coverId: null, publishedAt: p.draft ? null : (existing.publishedAt ?? new Date()) },
            })
          : await tx.project.create({
              data: { ...data, slug: p.slug, publishedAt: p.draft ? null : new Date() },
            });

        await tx.projectImage.deleteMany({ where: { projectId: project.id } });
        const created = [];
        for (const [i, img] of images.entries()) {
          created.push(
            await tx.projectImage.create({
              data: {
                projectId: project.id,
                r2Key: img.key,
                url: img.url,
                width: img.width,
                height: img.height,
                alt: img.alt,
                sortOrder: i,
              },
            }),
          );
        }
        await tx.project.update({ where: { id: project.id }, data: { coverId: created[0].id } });
      }, { timeout: 60_000 });
    }
  } finally {
    await db.$disconnect();
  }

  console.log(
    `\n${DRY_RUN ? "[PRUEBA] Nada escrito. " : "✓ Listo. "}${projects.length} proyectos, ${totalImages} fotos, ` +
      `${(totalBytes / 1e6).toFixed(0)} MB optimizados` +
      (DRY_RUN ? "." : `, ${totalUploaded} subidas nuevas a R2 (el resto ya existía).`),
  );
}

main().catch((err) => {
  console.error("✗", err);
  process.exitCode = 1;
});
