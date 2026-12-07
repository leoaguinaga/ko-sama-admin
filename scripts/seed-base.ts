/**
 * Seed limpio para producción (Neon) o entornos nuevos:
 * - Carga la información base del estudio (SiteSettings) sin leads ficticios.
 * - Si Cloudflare R2 está configurado en .env, sube las fotos base del hero
 *   (`frontoffice/src/assets/temp/*.avif`) al bucket de R2 bajo `hero/base-*`
 *   y las registra en `SiteSettings.heroImages` (solo si está vacío).
 *
 * Uso:
 *   pnpm db:seed:base
 *   DATABASE_URL="postgresql://..." pnpm db:seed:base
 */
import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { db } from "../lib/db";

const FRONT_ASSETS_DIR = path.resolve(process.cwd(), "../frontoffice/src/assets/temp");

const HERO_FILES = [
  { file: "hero-casa.avif", alt: "Casa de concreto y madera frente al mar en Pimentel" },
  { file: "oficinas-cover.avif", alt: "Edificio de oficinas con fachada de concreto y celosías" },
  { file: "hotel-cover.avif", alt: "Hotel boutique con patio central y vegetación costera" },
];

function getR2Client() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, "");

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) {
    return null;
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  return { client, bucket, publicUrl };
}

async function uploadBaseHeroImagesToR2() {
  const r2 = getR2Client();
  if (!r2) {
    console.warn("⚠ Variables R2_* no configuradas en .env; se omitió la subida de imágenes del hero.");
    return [];
  }

  const uploaded = [];
  for (const item of HERO_FILES) {
    const filePath = path.join(FRONT_ASSETS_DIR, item.file);
    const body = await readFile(filePath);
    const key = `hero/base-${item.file}`;

    await r2.client.send(
      new PutObjectCommand({
        Bucket: r2.bucket,
        Key: key,
        Body: body,
        ContentType: "image/avif",
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );

    uploaded.push({
      key,
      url: `${r2.publicUrl}/${key}`,
      alt: item.alt,
      width: 1600,
      height: 1067,
    });
    console.log(`  ↑ Subida a R2: ${key}`);
  }

  return uploaded;
}

const BASE_SETTINGS = {
  id: 1,
  name: "Ko-Sama",
  tagline: "Arquitectos E.I.R.L.",
  founded: 2014,
  city: "Chiclayo",
  phone: "+51 978 100 062",
  whatsapp: "51978100062",
  email: "hola@ko-sama.com",
  address: "Chiclayo, Lambayeque, Perú",
  hours: "Lunes a sábado, 9:00 a 18:00",
  instagram: "https://instagram.com/kosama.pe",
  stats: [
    { label: "Años de obra", value: "10+" },
    { label: "Obras entregadas", value: "120" },
    { label: "Metros cuadrados construidos", value: "85 000" },
    { label: "Regiones del norte", value: "4" },
  ],
  places: ["Chiclayo", "Lambayeque", "Piura", "Trujillo", "Cajamarca"],
  clients: [
    {
      group: "Viviendas",
      names: [
        "Familia Delgado",
        "Familia Urbina",
        "Residencial La Pradera",
        "Condominio Los Sauces",
        "Casa Pimentel Sur",
      ],
    },
    {
      group: "Empresas",
      names: [
        "Agroexportadora del Norte",
        "Clínica del Pacífico",
        "Hotel Costa del Sol",
        "Grupo Inmobiliario Sipán",
        "Colegio San Agustín",
      ],
    },
    {
      group: "Instituciones",
      names: [
        "Municipalidad de Pimentel",
        "Universidad del Norte",
        "Gobierno Regional de Lambayeque",
        "Parroquia Santa María",
      ],
    },
  ],
  process: [
    {
      lead: "Primero, el terreno.",
      text: "Visitamos el lugar, medimos, leemos el suelo, el sol de la tarde y lo que ya existe. Sin esto no se dibuja nada.",
    },
    {
      lead: "Después, el proyecto.",
      text: "Anteproyecto con distribución, materiales y recorridos; presupuesto por partidas y planos para que sepas qué se construye y cuánto cuesta.",
    },
    {
      lead: "Al final, la obra.",
      text: "Construimos con nuestro equipo, supervisamos cada partida y te entregamos la obra con sus planos finales y un plan de mantenimiento.",
    },
  ],
  founder: {
    name: "Jorge Guerrero",
    firstName: "Jorge",
    title: "Arquitecto",
    portraitUrl: null,
    portraitKey: null,
    portraitAlt: "Retrato de Jorge Guerrero",
    bio: [
      "Cuando en Chiclayo alguien recomienda a quién encargarle un proyecto, casi siempre dice un nombre: el de Jorge.",
      "Jorge Guerrero es arquitecto y fundó Ko-Sama en 2014. Desde entonces proyecta las casas, espacios de trabajo y espacios públicos del estudio y acompaña cada obra hasta la entrega: el criterio de la primera visita llega hasta el último detalle.",
    ],
  },
  legal: {
    businessName: "KO-SAMA ARQUITECTOS E.I.R.L.",
    ruc: null,
    fiscalAddress: null,
    privacyEmail: "hola@ko-sama.com",
    retentionMonths: 24,
    privacyUpdated: "2026-10-16",
  },
};

async function main() {
  const existing = await db.siteSettings.findUnique({ where: { id: 1 } });

  if (!existing) {
    const heroImages = await uploadBaseHeroImagesToR2();
    await db.siteSettings.create({ data: { ...BASE_SETTINGS, heroImages } });
    console.log(`✓ Info base (SiteSettings) cargada con ${heroImages.length} fotos en R2.`);
    return;
  }

  const currentHero = Array.isArray(existing.heroImages) ? existing.heroImages : [];
  if (currentHero.length === 0) {
    const heroImages = await uploadBaseHeroImagesToR2();
    if (heroImages.length > 0) {
      await db.siteSettings.update({
        where: { id: 1 },
        data: { heroImages },
      });
      console.log(`✓ SiteSettings ya existía; se cargaron ${heroImages.length} fotos base del hero en R2.`);
      return;
    }
  }

  console.log("✓ SiteSettings y sus fotos del hero ya existen (no se sobrescribieron).");
}

main()
  .catch((err) => {
    console.error("✗ Error cargando info base:", err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
