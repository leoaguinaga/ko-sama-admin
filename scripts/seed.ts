/**
 * Puebla la base de datos local con toda la data ficticia del proyecto:
 * - SiteSettings (incluyendo fotos del hero copiadas a public/uploads/seed)
 * - 6 proyectos de frontoffice/src/content/projects/*.json en estado PUBLISHED
 *   con su portada, galería completa y par antes/después
 * - 4 cotizaciones (leads) de muestra con notas y 1 propuesta
 *
 * Es idempotente: si un proyecto ya existe sin fotos, completa sus fotos y lo publica.
 *   pnpm db:seed
 */
import "dotenv/config";
import { copyFile, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "../lib/db";
import { parseProjectType } from "../lib/constants";

interface FrontProjectJson {
  name: string;
  type: string;
  location: string;
  year: number;
  areaM2?: number;
  client?: string;
  scope?: string;
  featured?: boolean;
  coords?: [number, number];
  cover?: string;
  coverAlt?: string;
  summary: string;
  body?: string[];
  gallery?: Array<{ src: string; alt: string }>;
  beforeAfter?: { before: string; after: string; alt: string; demo?: boolean };
  order?: number;
}

const BASE_URL = (process.env.BETTER_AUTH_URL ?? "http://localhost:3001").replace(/\/+$/, "");
const FRONT_ASSETS_DIR = path.resolve(process.cwd(), "../frontoffice/src/assets/temp");
const SEED_UPLOADS_DIR = path.resolve(process.cwd(), "public/uploads/seed");

async function copyTempAsset(relPath: string): Promise<{ key: string; url: string }> {
  const filename = path.basename(relPath);
  await mkdir(SEED_UPLOADS_DIR, { recursive: true });
  const src = path.join(FRONT_ASSETS_DIR, filename);
  const dest = path.join(SEED_UPLOADS_DIR, filename);
  await copyFile(src, dest);
  const key = `seed/${filename}`;
  return { key, url: `${BASE_URL}/uploads/${key}` };
}

const DEFAULT_SETTINGS = {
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
    businessName: null,
    ruc: null,
    fiscalAddress: null,
    privacyEmail: "hola@ko-sama.com",
    retentionMonths: 24,
    privacyUpdated: "2026-10-16",
  },
};

const SAMPLE_LEADS = [
  {
    name: "Familia Salazar Ríos",
    phone: "+51 979 441 210",
    email: "salazar.rios@gmail.com",
    city: "Pimentel, Chiclayo",
    projectType: "RESIDENTIAL" as const,
    service: "Construir desde cero",
    space: "Vivienda unifamiliar",
    areaRange: "200 a 400 m²",
    areaM2: 280,
    siteState: "Terreno vacío",
    timeline: "En los próximos 3 meses",
    budget: "S/ 450,000 a S/ 700,000",
    contactPref: "WhatsApp",
    source: "WEB_FORM" as const,
    status: "NEW" as const,
    message: "Tenemos lote en esquina cerca al malecón, buscamos casa de 2 pisos con patio interior y cochera doble.",
  },
  {
    name: "Clínica Dental Santa Victoria",
    phone: "+51 944 820 115",
    email: "gerencia@santavictoriadental.pe",
    city: "Chiclayo",
    projectType: "COMMERCIAL" as const,
    service: "Ampliar o remodelar",
    space: "Empresa u oficina",
    areaRange: "100 a 200 m²",
    areaM2: 165,
    siteState: "Construcción existente",
    timeline: "Lo antes posible",
    budget: "S/ 180,000 a S/ 300,000",
    contactPref: "Llamada",
    source: "WEB_FORM" as const,
    status: "VISIT_SCHEDULED" as const,
    nextAction: "Visita técnica al local para levantamiento",
    nextActionAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
    message: "Queremos habilitar 4 consultorios, sala de espera y recepción en el segundo nivel.",
  },
  {
    name: "Inversiones Hoteleras del Norte",
    phone: "+51 968 310 900",
    email: "proyectos@hotelesnorte.pe",
    city: "Máncora, Piura",
    projectType: "HOSPITALITY" as const,
    service: "Construir desde cero",
    space: "Hospedaje o restaurante",
    areaRange: "Más de 400 m²",
    areaM2: 640,
    siteState: "Terreno vacío",
    timeline: "En 3 a 6 meses",
    budget: "Prefiero conversarlo",
    contactPref: "Correo",
    source: "REFERRAL" as const,
    status: "PROPOSAL_SENT" as const,
    nextAction: "Seguimiento a propuesta v1 enviada",
    nextActionAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
    message: "Hotel boutique de 12 habitaciones con terraza y piscina.",
  },
  {
    name: "Arq. Roberto Campos (Supervisión)",
    phone: "+51 951 200 488",
    email: null,
    city: "Lambayeque",
    projectType: "RESIDENTIAL" as const,
    service: "Construir con planos existentes",
    space: "Vivienda unifamiliar",
    areaRange: "200 a 400 m²",
    areaM2: 240,
    siteState: "Ya tengo planos",
    timeline: "En 1 a 3 meses",
    budget: "S/ 300,000 a S/ 450,000",
    contactPref: "WhatsApp",
    source: "WHATSAPP" as const,
    status: "CONTACTED" as const,
    message: "Ya cuenta con licencia y planos aprobados; requiere presupuesto por partidas y ejecución.",
  },
];

async function main() {
  // 1. Hero images + SiteSettings
  const heroFiles = [
    { file: "hero-casa.avif", alt: "Casa de concreto y madera frente al mar en Pimentel" },
    { file: "oficinas-cover.avif", alt: "Edificio de oficinas con fachada de concreto y celosías" },
    { file: "hotel-cover.avif", alt: "Hotel boutique con patio central y vegetación costera" },
  ];
  const heroImages = [];
  for (const h of heroFiles) {
    try {
      const copied = await copyTempAsset(h.file);
      heroImages.push({ key: copied.key, url: copied.url, alt: h.alt, width: 1600, height: 1067 });
    } catch {
      // Si el archivo no existe, omitir
    }
  }

  await db.siteSettings.upsert({
    where: { id: 1 },
    create: { ...DEFAULT_SETTINGS, heroImages },
    update: { heroImages },
  });
  console.log(`✓ SiteSettings actualizado (${heroImages.length} fotos de hero)`);

  // 2. Proyectos semilla + imágenes
  const projectsDir = path.resolve(process.cwd(), "../frontoffice/src/content/projects");
  const files = (await readdir(projectsDir)).filter((f) => f.endsWith(".json")).sort();

  let created = 0;
  let hydrated = 0;

  for (const file of files) {
    const slug = file.replace(/\.json$/, "");
    const raw = await readFile(path.join(projectsDir, file), "utf8");
    const data = JSON.parse(raw) as FrontProjectJson;

    let project = await db.project.findUnique({
      where: { slug },
      include: { images: true, beforeAfter: true },
    });

    if (!project) {
      project = await db.project.create({
        data: {
          slug,
          name: data.name,
          type: parseProjectType(data.type),
          status: "PUBLISHED",
          featured: Boolean(data.featured),
          sortOrder: data.order ?? 0,
          client: data.client ?? null,
          location: data.location,
          lng: data.coords?.[0] ?? null,
          lat: data.coords?.[1] ?? null,
          year: data.year,
          areaM2: data.areaM2 ?? null,
          scope: data.scope ?? null,
          summary: data.summary,
          body: data.body ?? [],
          publishedAt: new Date(),
        },
        include: { images: true, beforeAfter: true },
      });
      created++;
    } else if (project.status === "DRAFT") {
      await db.project.update({
        where: { id: project.id },
        data: { status: "PUBLISHED", publishedAt: project.publishedAt ?? new Date() },
      });
    }

    // Backfill galería y portada si aún no tiene imágenes
    if (project.images.length === 0) {
      const galleryEntries = data.gallery?.length
        ? data.gallery
        : data.cover
          ? [{ src: data.cover, alt: data.coverAlt ?? data.name }]
          : [];

      const coverBasename = data.cover ? path.basename(data.cover) : null;
      let coverImageId: string | null = null;

      for (let i = 0; i < galleryEntries.length; i++) {
        const entry = galleryEntries[i];
        const copied = await copyTempAsset(entry.src);
        const img = await db.projectImage.create({
          data: {
            projectId: project.id,
            r2Key: copied.key,
            url: copied.url,
            alt: entry.alt,
            sortOrder: i + 1,
          },
        });
        if (!coverImageId || (coverBasename && path.basename(entry.src) === coverBasename)) {
          coverImageId = img.id;
        }
      }

      if (coverImageId) {
        await db.project.update({
          where: { id: project.id },
          data: { coverId: coverImageId },
        });
      }
      hydrated++;
    }

    // Backfill Antes/Después si el JSON lo trae y no existe en BD
    if (data.beforeAfter && project.beforeAfter.length === 0) {
      const before = await copyTempAsset(data.beforeAfter.before);
      const after = await copyTempAsset(data.beforeAfter.after);
      await db.beforeAfter.create({
        data: {
          projectId: project.id,
          beforeKey: before.key,
          beforeUrl: before.url,
          afterKey: after.key,
          afterUrl: after.url,
          alt: data.beforeAfter.alt,
          demo: Boolean(data.beforeAfter.demo),
        },
      });
    }
  }

  console.log(`✓ Proyectos: ${created} creados, ${hydrated} completados con imágenes y publicados.`);

  // 3. Leads ficticios de muestra (solo si la tabla está vacía)
  const existingLeads = await db.lead.count();
  if (existingLeads === 0) {
    const admin = await db.user.findFirst({ orderBy: { createdAt: "asc" } });
    for (const sample of SAMPLE_LEADS) {
      const lead = await db.lead.create({ data: sample });
      if (sample.status === "PROPOSAL_SENT") {
        await db.proposal.create({
          data: {
            leadId: lead.id,
            version: 1,
            title: "Anteproyecto + Presupuesto referencial",
            amountPen: 85000,
            status: "SENT",
            sentAt: new Date(),
            notes: "Incluye levantamiento topográfico, anteproyecto arquitectónico y metrado preliminar.",
          },
        });
      }
      if (admin && sample.status === "VISIT_SCHEDULED") {
        await db.leadNote.create({
          data: {
            leadId: lead.id,
            authorId: admin.id,
            body: "Se coordinó visita con la Dra. Morales para revisar instalaciones sanitarias existentes.",
          },
        });
      }
    }
    console.log(`✓ Leads ficticios: ${SAMPLE_LEADS.length} creados.`);
  } else {
    console.log(`✓ Leads ya existentes (${existingLeads}), se omite seed de leads.`);
  }
}

main()
  .catch((err) => {
    console.error("✗ Error en seed:", err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
