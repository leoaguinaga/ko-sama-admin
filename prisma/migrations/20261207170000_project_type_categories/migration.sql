-- Reemplaza los tipos de proyecto por las 4 categorías reales del estudio:
-- Viviendas, Casas de campo y playa, Edificios, Interiores (+ Otro).
-- Los valores antiguos se convierten para no perder filas existentes.

ALTER TYPE "ProjectType" RENAME TO "ProjectType_old";

CREATE TYPE "ProjectType" AS ENUM ('HOUSE', 'COUNTRY_HOUSE', 'BUILDING', 'INTERIOR', 'OTHER');

ALTER TABLE "Project" ALTER COLUMN "type" TYPE "ProjectType" USING (
  CASE "type"::text
    WHEN 'RESIDENTIAL' THEN 'HOUSE'
    WHEN 'COMMERCIAL'  THEN 'BUILDING'
    WHEN 'PUBLIC'      THEN 'BUILDING'
    WHEN 'HOSPITALITY' THEN 'BUILDING'
    ELSE 'OTHER'
  END
)::"ProjectType";

ALTER TABLE "Lead" ALTER COLUMN "projectType" TYPE "ProjectType" USING (
  CASE
    WHEN "projectType" IS NULL THEN NULL
    WHEN "projectType"::text = 'RESIDENTIAL' THEN 'HOUSE'
    WHEN "projectType"::text IN ('COMMERCIAL', 'PUBLIC', 'HOSPITALITY') THEN 'BUILDING'
    ELSE 'OTHER'
  END
)::"ProjectType";

DROP TYPE "ProjectType_old";
