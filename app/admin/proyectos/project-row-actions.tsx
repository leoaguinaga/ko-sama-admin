"use client";

import { useTransition } from "react";
import { ArrowDown, ArrowUp, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import type { ProjectStatus } from "@/lib/generated/prisma/client";
import {
  deleteProjectAction,
  moveProjectOrderAction,
  toggleProjectFeaturedAction,
  updateProjectStatusAction,
} from "./actions";

interface Props {
  id: string;
  name: string;
  status: ProjectStatus;
  featured: boolean;
  isFirst: boolean;
  isLast: boolean;
}

export function ProjectRowActions({ id, name, status, featured, isFirst, isLast }: Props) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex items-center justify-end gap-1.5">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={pending}
        title={featured ? "Quitar destacado" : "Marcar como destacado"}
        onClick={() =>
          startTransition(async () => {
            await toggleProjectFeaturedAction(id, !featured);
            toast.success(featured ? "Quitado de destacados" : "Marcado como destacado");
          })
        }
      >
        <Star className={featured ? "fill-amber-400 text-amber-500" : "text-muted-foreground"} />
      </Button>

      <Select
        aria-label={`Estado de ${name}`}
        value={status}
        disabled={pending}
        className="h-7 w-28 text-xs"
        onChange={(e) => {
          const next = e.target.value as ProjectStatus;
          startTransition(async () => {
            await updateProjectStatusAction(id, next);
            toast.success("Estado actualizado");
          });
        }}
      >
        <option value="DRAFT">Borrador</option>
        <option value="PUBLISHED">Publicado</option>
        <option value="ARCHIVED">Archivado</option>
      </Select>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={pending || isFirst}
        title="Subir orden"
        onClick={() =>
          startTransition(async () => {
            await moveProjectOrderAction(id, "up");
          })
        }
      >
        <ArrowUp />
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={pending || isLast}
        title="Bajar orden"
        onClick={() =>
          startTransition(async () => {
            await moveProjectOrderAction(id, "down");
          })
        }
      >
        <ArrowDown />
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={pending}
        title="Eliminar proyecto"
        className="text-muted-foreground hover:text-destructive"
        onClick={() => {
          if (!window.confirm(`¿Eliminar "${name}" y sus imágenes en R2? Esta acción no se puede deshacer.`)) {
            return;
          }
          startTransition(async () => {
            await deleteProjectAction(id);
            toast.success("Proyecto eliminado");
          });
        }}
      >
        <Trash2 />
      </Button>
    </div>
  );
}
