import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireSession } from "@/lib/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { createManualLeadAction } from "../actions";

export const instant = false;

export default async function NuevoLeadPage() {
  await requireSession();

  async function handleSubmit(formData: FormData) {
    "use server";
    await createManualLeadAction(formData);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/leads"
          className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h1 className="font-heading text-3xl font-normal tracking-tight">Registrar lead manual</h1>
          <p className="text-xs text-muted-foreground">
            Para consultas que llegaron por WhatsApp, llamada o referido.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Datos del contacto</CardTitle>
          <CardDescription>Solo nombre y teléfono son obligatorios.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">Nombre *</Label>
              <Input id="name" name="name" required placeholder="Ej. Carlos Mendoza" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Teléfono / WhatsApp *</Label>
              <Input id="phone" name="phone" required placeholder="+51 9XX XXX XXX" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">Correo</Label>
              <Input id="email" name="email" type="email" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="city">Ciudad / Ubicación</Label>
              <Input id="city" name="city" placeholder="Chiclayo" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="source">Origen</Label>
              <Select id="source" name="source" defaultValue="WHATSAPP">
                <option value="WHATSAPP">WhatsApp</option>
                <option value="REFERRAL">Referido</option>
                <option value="WEB_FORM">Formulario web</option>
                <option value="OTHER">Otro</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="projectType">Tipo de obra</Label>
              <Select id="projectType" name="projectType" defaultValue="RESIDENTIAL">
                <option value="RESIDENTIAL">Residencial</option>
                <option value="COMMERCIAL">Empresa</option>
                <option value="PUBLIC">Espacio público</option>
                <option value="HOSPITALITY">Hospedaje</option>
                <option value="OTHER">Otro</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="service">Servicio</Label>
              <Input id="service" name="service" placeholder="Construir desde cero" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="areaM2">Área aproximada (m²)</Label>
              <Input id="areaM2" name="areaM2" type="number" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="budget">Presupuesto estimado</Label>
              <Input id="budget" name="budget" placeholder="Ej. S/ 250,000 - S/ 400,000" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="timeline">Plazo deseado</Label>
              <Input id="timeline" name="timeline" placeholder="En 3 a 6 meses" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="message">Comentarios</Label>
              <Textarea id="message" name="message" rows={3} />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit">Registrar lead</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
