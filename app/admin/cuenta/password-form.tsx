"use client";

import { useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const MIN_LENGTH = 10;

function PasswordField({
  id,
  label,
  autoComplete,
  show,
  hint,
}: {
  id: string;
  label: string;
  autoComplete: string;
  show: boolean;
  hint?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={id}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        required
        minLength={id === "currentPassword" ? undefined : MIN_LENGTH}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

export function PasswordForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [show, setShow] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const currentPassword = String(form.get("currentPassword"));
    const newPassword = String(form.get("newPassword"));
    const confirmPassword = String(form.get("confirmPassword"));

    setError(null);
    if (newPassword.length < MIN_LENGTH) {
      setError(`La nueva contraseña debe tener al menos ${MIN_LENGTH} caracteres.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("La confirmación no coincide con la nueva contraseña.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("La nueva contraseña debe ser distinta a la actual.");
      return;
    }

    setPending(true);
    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });
    setPending(false);

    if (error) {
      if (error.status === 429) setError("Demasiados intentos. Espera un momento.");
      else if (error.code === "INVALID_PASSWORD") setError("La contraseña actual no es correcta.");
      else if (error.code === "PASSWORD_TOO_SHORT") setError(`Usa al menos ${MIN_LENGTH} caracteres.`);
      else setError(error.message ?? "No se pudo cambiar la contraseña.");
      return;
    }

    formRef.current?.reset();
    setShow(false);
    toast.success("Contraseña actualizada");
  }

  return (
    <form ref={formRef} method="post" onSubmit={onSubmit} className="space-y-5">
      <PasswordField id="currentPassword" label="Contraseña actual" autoComplete="current-password" show={show} />
      <PasswordField
        id="newPassword"
        label="Nueva contraseña"
        autoComplete="new-password"
        show={show}
        hint={`Mínimo ${MIN_LENGTH} caracteres.`}
      />
      <PasswordField id="confirmPassword" label="Repite la nueva contraseña" autoComplete="new-password" show={show} />

      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        {show ? "Ocultar contraseñas" : "Ver contraseñas"}
      </button>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : "Cambiar contraseña"}
      </Button>
    </form>
  );
}
