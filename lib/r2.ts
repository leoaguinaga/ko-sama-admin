import "server-only";
import { randomUUID } from "node:crypto";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/avif",
  "image/webp",
  "image/jpeg",
  "image/png",
]);

export const ALLOWED_PROPOSAL_TYPES = new Set(["application/pdf"]);

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB

export type UploadFolder = "projects" | "hero" | "founder" | "proposals";

const EXT_BY_MIME: Record<string, string> = {
  "image/avif": "avif",
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, "");

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) {
    return null;
  }

  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}

export function isR2Configured(): boolean {
  return getR2Config() !== null;
}

let cachedClient: S3Client | null = null;

function getR2Client() {
  const cfg = getR2Config();
  if (!cfg) {
    throw new Error(
      "Cloudflare R2 no está configurado. Define R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME y R2_PUBLIC_URL en .env.",
    );
  }
  if (!cachedClient) {
    cachedClient = new S3Client({
      region: "auto",
      endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    });
  }
  return { client: cachedClient, cfg };
}

export function buildR2Key(folder: UploadFolder, contentType: string, filename?: string): string {
  const ext = EXT_BY_MIME[contentType] ?? "bin";
  const safeBase = (filename ?? "")
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const uid = randomUUID().slice(0, 8);
  const name = safeBase ? `${safeBase}-${uid}` : uid;
  return `${folder}/${stamp}/${name}.${ext}`;
}

export async function createPresignedUpload(params: {
  folder: UploadFolder;
  contentType: string;
  size: number;
  filename?: string;
}) {
  const { folder, contentType, size, filename } = params;
  const isProposal = folder === "proposals";
  const allowed = isProposal ? ALLOWED_PROPOSAL_TYPES : ALLOWED_IMAGE_TYPES;
  const maxBytes = isProposal ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;

  if (!allowed.has(contentType)) {
    throw new Error(`Tipo de archivo no permitido: ${contentType}`);
  }
  if (size <= 0 || size > maxBytes) {
    throw new Error(`El archivo excede el límite permitido (${Math.round(maxBytes / 1024 / 1024)} MB).`);
  }

  const { client, cfg } = getR2Client();
  const key = buildR2Key(folder, contentType, filename);

  const command = new PutObjectCommand({
    Bucket: cfg.bucket,
    Key: key,
    ContentType: contentType,
    CacheControl: isProposal
      ? "private, max-age=3600"
      : "public, max-age=31536000, immutable",
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 300 });
  const publicUrl = `${cfg.publicUrl}/${key}`;

  return { uploadUrl, key, publicUrl };
}

export async function deleteR2Object(key: string): Promise<void> {
  if (!key) return;
  if (!isR2Configured()) {
    if (process.env.NODE_ENV !== "production" && !key.includes("..")) {
      const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
      const target = path.resolve(uploadsRoot, key);
      if (target.startsWith(uploadsRoot + path.sep)) {
        await unlink(target).catch(() => {});
      }
    }
    return;
  }
  try {
    const { client, cfg } = getR2Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: cfg.bucket,
        Key: key,
      }),
    );
  } catch (err) {
    console.error("[r2] No se pudo eliminar el objeto:", key, err);
  }
}
