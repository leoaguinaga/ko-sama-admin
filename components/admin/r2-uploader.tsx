"use client";

import { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export interface UploadedFile {
  key: string;
  url: string;
  width: number | null;
  height: number | null;
  filename: string;
}

interface Props {
  folder: "projects" | "hero" | "founder" | "proposals";
  accept?: string;
  multiple?: boolean;
  label?: string;
  onUploaded: (file: UploadedFile) => void | Promise<void>;
}

async function readImageDimensions(file: File): Promise<{ width: number | null; height: number | null }> {
  if (!file.type.startsWith("image/")) return { width: null, height: null };
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth || null, height: img.naturalHeight || null };
      URL.revokeObjectURL(objectUrl);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ width: null, height: null });
    };
    img.src = objectUrl;
  });
}

export function R2Uploader({
  folder,
  accept = "image/avif,image/webp,image/jpeg,image/png",
  multiple = false,
  label = "Subir a R2",
  onUploaded,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            folder,
            contentType: file.type,
            size: file.size,
            filename: file.name,
          }),
        });
        const data = (await res.json()) as {
          uploadUrl?: string;
          key?: string;
          publicUrl?: string;
          error?: string;
        };
        if (!res.ok || !data.uploadUrl || !data.key || !data.publicUrl) {
          throw new Error(data.error ?? "No se pudo obtener la URL firmada de R2");
        }

        const putRes = await fetch(data.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type },
          body: file,
        });
        if (!putRes.ok) {
          throw new Error(`Error al subir ${file.name} a R2 (HTTP ${putRes.status})`);
        }

        const dims = await readImageDimensions(file);
        await onUploaded({
          key: data.key,
          url: data.publicUrl,
          width: dims.width,
          height: dims.height,
          filename: file.name,
        });
      }
      toast.success(files.length > 1 ? "Archivos subidos a R2" : "Archivo subido a R2");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error subiendo archivo");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? <Loader2 className="animate-spin" /> : <Upload />}
        {uploading ? "Subiendo…" : label}
      </Button>
    </>
  );
}
