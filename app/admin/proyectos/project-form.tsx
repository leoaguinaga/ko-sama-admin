"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PROJECT_TYPE_LABELS, PROJECT_TYPES } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { R2Uploader, type UploadedFile } from "@/components/admin/r2-uploader";
import { slugify } from "@/lib/constants";
import type { BeforeAfter, Project, ProjectImage } from "@/lib/generated/prisma/client";
import {
  addProjectImageAction,
  createProjectAction,
  deleteBeforeAfterAction,
  deleteProjectImageAction,
  saveBeforeAfterAction,
  setProjectCoverAction,
  updateProjectAction,
  updateProjectImageAction,
} from "./actions";

export type ProjectWithMedia = Project & {
  images: ProjectImage[];
  beforeAfter: BeforeAfter[];
};

interface Props {
  project?: ProjectWithMedia;
  prefill?: {
    name?: string;
    location?: string;
    type?: Project["type"];
    areaM2?: number | null;
    client?: string | null;
    scope?: string | null;
    summary?: string;
    leadId?: string;
  };
}

export function ProjectForm({ project, prefill }: Props) {
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(project?.name ?? prefill?.name ?? "");
  const [slug, setSlug] = useState(project?.slug ?? (prefill?.name ? slugify(prefill.name) : ""));
  const [slugTouched, setSlugTouched] = useState(Boolean(project));

  // Before/After local state (for editing existing project)
  const firstBA = project?.beforeAfter[0];
  const [baBefore, setBaBefore] = useState<{ key: string; url: string } | null>(
    firstBA ? { key: firstBA.beforeKey, url: firstBA.beforeUrl } : null,
  );
  const [baAfter, setBaAfter] = useState<{ key: string; url: string } | null>(
    firstBA ? { key: firstBA.afterKey, url: firstBA.afterUrl } : null,
  );
  const [baAlt, setBaAlt] = useState(firstBA?.alt ?? "");
  const [baDemo, setBaDemo] = useState(firstBA?.demo ?? false);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  function onSubmit(formData: FormData) {
    startTransition(async () => {
      if (project) {
        const res = await updateProjectAction(project.id, formData);
        if (res.error) toast.error(res.error);
        else toast.success("Proyecto guardado");
      } else {
        const res = await createProjectAction(formData);
        if (res?.error) toast.error(res.error);
      }
    });
  }

  async function handleGalleryUploaded(file: UploadedFile) {
    if (!project) return;
    await addProjectImageAction({
      projectId: project.id,
      r2Key: file.key,
      url: file.url,
      width: file.width,
      height: file.height,
      alt: file.filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "),
    });
  }

  function handleSaveBeforeAfter() {
    if (!project || !baBefore || !baAfter) {
      toast.error("Sube ambas imágenes (antes y después) primero");
      return;
    }
    startTransition(async () => {
      await saveBeforeAfterAction({
        projectId: project.id,
        id: firstBA?.id,
        beforeKey: baBefore.key,
        beforeUrl: baBefore.url,
        afterKey: baAfter.key,
        afterUrl: baAfter.url,
        alt: baAlt || `${project.name}: antes y después`,
        demo: baDemo,
      });
      toast.success("Comparativa antes/después guardada");
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/proyectos"
            className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <h1 className="font-heading text-3xl font-normal tracking-tight">
              {project ? project.name : "Nuevo proyecto"}
            </h1>
            <p className="text-xs text-muted-foreground">
              {project ? `Editando /${project.slug}` : "Crea la ficha base y luego sube su galería a R2."}
            </p>
          </div>
        </div>
        {project && (
          <Badge variant={project.status === "PUBLISHED" ? "success" : "secondary"}>
            {project.status === "PUBLISHED" ? "Publicado" : project.status === "ARCHIVED" ? "Archivado" : "Borrador"}
          </Badge>
        )}
      </div>

      <form action={onSubmit} className="grid gap-6 lg:grid-cols-3">
        {prefill?.leadId && <input type="hidden" name="leadId" value={prefill.leadId} />}

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Datos principales</CardTitle>
              <CardDescription>Información visible en la ficha del proyecto en la landing.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="name">Nombre de la obra *</Label>
                <Input
                  id="name"
                  name="name"
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Ej. Casa Los Algarrobos"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="slug">Slug (URL) *</Label>
                <Input
                  id="slug"
                  name="slug"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="casa-los-algarrobos"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="type">Tipo de obra *</Label>
                <Select id="type" name="type" defaultValue={project?.type ?? prefill?.type ?? "HOUSE"}>
                  {PROJECT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {PROJECT_TYPE_LABELS[t]}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="location">Ubicación *</Label>
                <Input
                  id="location"
                  name="location"
                  required
                  defaultValue={project?.location ?? prefill?.location ?? ""}
                  placeholder="Pimentel, Chiclayo"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="year">Año</Label>
                <Input
                  id="year"
                  name="year"
                  type="number"
                  min={1950}
                  max={2100}
                  defaultValue={project?.year ?? ""}
                  placeholder={String(new Date().getFullYear())}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="areaM2">Área construida (m²)</Label>
                <Input
                  id="areaM2"
                  name="areaM2"
                  type="number"
                  defaultValue={project?.areaM2 ?? prefill?.areaM2 ?? ""}
                  placeholder="320"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="scope">Alcance</Label>
                <Input
                  id="scope"
                  name="scope"
                  defaultValue={project?.scope ?? prefill?.scope ?? "Diseño y construcción"}
                  placeholder="Diseño y construcción"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="client">Cliente (opcional)</Label>
                <Input
                  id="client"
                  name="client"
                  defaultValue={project?.client ?? prefill?.client ?? ""}
                  placeholder="Solo si está autorizado a mostrarse"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lng">Longitud (mapa)</Label>
                <Input
                  id="lng"
                  name="lng"
                  type="number"
                  step="any"
                  defaultValue={project?.lng ?? ""}
                  placeholder="-79.934"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lat">Latitud (mapa)</Label>
                <Input
                  id="lat"
                  name="lat"
                  type="number"
                  step="any"
                  defaultValue={project?.lat ?? ""}
                  placeholder="-6.836"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Narrativa del proyecto</CardTitle>
              <CardDescription>Separa los párrafos del cuerpo con una línea en blanco.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="summary">Resumen (una línea) *</Label>
                <Textarea
                  id="summary"
                  name="summary"
                  required
                  rows={2}
                  defaultValue={project?.summary ?? prefill?.summary ?? ""}
                  placeholder="Una casa de playa de concreto y madera que se abre al mar..."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bodyText">Descripción completa</Label>
                <Textarea
                  id="bodyText"
                  name="bodyText"
                  rows={7}
                  defaultValue={project?.body.join("\n\n") ?? ""}
                  placeholder="Párrafo 1 sobre el proyecto y el terreno.&#10;&#10;Párrafo 2 sobre la construcción y los materiales."
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>SEO (opcional)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="seoTitle">Título SEO</Label>
                <Input id="seoTitle" name="seoTitle" defaultValue={project?.seoTitle ?? ""} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="seoDesc">Meta descripción</Label>
                <Textarea id="seoDesc" name="seoDesc" rows={2} defaultValue={project?.seoDesc ?? ""} />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Publicación</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="status">Estado</Label>
                <Select id="status" name="status" defaultValue={project?.status ?? "DRAFT"}>
                  <option value="DRAFT">Borrador</option>
                  <option value="PUBLISHED">Publicado</option>
                  <option value="ARCHIVED">Archivado</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sortOrder">Orden en listado</Label>
                <Input id="sortOrder" name="sortOrder" type="number" min={0} defaultValue={project?.sortOrder ?? 0} />
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="featured"
                  defaultChecked={project?.featured ?? false}
                  className="size-4 rounded border-input"
                />
                Mostrar como proyecto destacado
              </label>

              <Button type="submit" disabled={pending} className="w-full">
                {pending ? "Guardando…" : project ? "Guardar cambios" : "Crear proyecto"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>

      {project && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>Galería de imágenes (Cloudflare R2)</CardTitle>
                <CardDescription>
                  Sube fotos AVIF/WebP/JPG/PNG. Selecciona una como portada y completa su texto alternativo (alt).
                </CardDescription>
              </div>
              <R2Uploader
                folder="projects"
                multiple
                label="Subir fotos"
                onUploaded={handleGalleryUploaded}
              />
            </CardHeader>
            <CardContent>
              {project.images.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Aún no hay fotos subidas para este proyecto.
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {project.images.map((img) => {
                    const isCover = project.coverId === img.id;
                    return (
                      <GalleryItemCard
                        key={img.id}
                        img={img}
                        projectId={project.id}
                        isCover={isCover}
                      />
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Antes y Después (R2)</CardTitle>
              <CardDescription>Par opcional para el deslizador interactivo en la landing.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Foto «Antes»</Label>
                {baBefore && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={baBefore.url}
                    alt="Antes"
                    className="h-28 w-full rounded-md border border-border object-cover"
                  />
                )}
                <R2Uploader
                  folder="projects"
                  label={baBefore ? "Cambiar «Antes»" : "Subir «Antes»"}
                  onUploaded={(f) => setBaBefore({ key: f.key, url: f.url })}
                />
              </div>

              <div className="space-y-2">
                <Label>Foto «Después»</Label>
                {baAfter && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={baAfter.url}
                    alt="Después"
                    className="h-28 w-full rounded-md border border-border object-cover"
                  />
                )}
                <R2Uploader
                  folder="projects"
                  label={baAfter ? "Cambiar «Después»" : "Subir «Después»"}
                  onUploaded={(f) => setBaAfter({ key: f.key, url: f.url })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ba-alt">Texto alternativo</Label>
                <Input
                  id="ba-alt"
                  value={baAlt}
                  onChange={(e) => setBaAlt(e.target.value)}
                  placeholder="Ej. La casa en obra gris y terminada"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={baDemo}
                  onChange={(e) => setBaDemo(e.target.checked)}
                  className="size-3.5 rounded border-input"
                />
                Marcar como demo (referencial)
              </label>

              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={pending || !baBefore || !baAfter}
                  onClick={handleSaveBeforeAfter}
                  className="flex-1"
                >
                  Guardar par
                </Button>
                {firstBA && (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={pending}
                    onClick={() =>
                      startTransition(async () => {
                        await deleteBeforeAfterAction(firstBA.id, project.id);
                        setBaBefore(null);
                        setBaAfter(null);
                        setBaAlt("");
                        toast.success("Comparativa eliminada");
                      })
                    }
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function GalleryItemCard({
  img,
  projectId,
  isCover,
}: {
  img: ProjectImage;
  projectId: string;
  isCover: boolean;
}) {
  const [alt, setAlt] = useState(img.alt);
  const [pending, startTransition] = useTransition();

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background">
      <div className="relative aspect-16/10 bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img.url} alt={alt} className="size-full object-cover" />
        {isCover && (
          <Badge variant="default" className="absolute top-2 left-2">
            Portada
          </Badge>
        )}
      </div>
      <div className="space-y-2 p-3">
        <Input
          value={alt}
          onChange={(e) => setAlt(e.target.value)}
          placeholder="Texto alternativo (alt)"
          className="h-7 text-xs"
        />
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex gap-1">
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  await updateProjectImageAction(img.id, projectId, { alt });
                  toast.success("Alt actualizado");
                })
              }
            >
              <Check />
              Guardar alt
            </Button>
            {!isCover && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    await setProjectCoverAction(projectId, img.id);
                    toast.success("Portada actualizada");
                  })
                }
              >
                <Star />
                Portada
              </Button>
            )}
          </div>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            disabled={pending}
            className="text-muted-foreground hover:text-destructive"
            onClick={() =>
              startTransition(async () => {
                await deleteProjectImageAction(img.id, projectId);
                toast.success("Imagen eliminada");
              })
            }
          >
            <Trash2 />
          </Button>
        </div>
      </div>
    </div>
  );
}
