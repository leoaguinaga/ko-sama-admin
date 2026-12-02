"use client";

import { useState, useTransition } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { R2Uploader } from "@/components/admin/r2-uploader";
import { manualRebuildSiteAction, saveSettingsAction, type SettingsPayload } from "./actions";

export function SettingsForm({ initial }: { initial: SettingsPayload }) {
  const [pending, startTransition] = useTransition();
  const [rebuilding, startRebuild] = useTransition();

  const [name, setName] = useState(initial.name);
  const [tagline, setTagline] = useState(initial.tagline);
  const [founded, setFounded] = useState(String(initial.founded));
  const [city, setCity] = useState(initial.city);
  const [phone, setPhone] = useState(initial.phone);
  const [whatsapp, setWhatsapp] = useState(initial.whatsapp);
  const [email, setEmail] = useState(initial.email);
  const [address, setAddress] = useState(initial.address);
  const [hours, setHours] = useState(initial.hours);
  const [instagram, setInstagram] = useState(initial.instagram ?? "");

  const [stats, setStats] = useState(initial.stats);
  const [placesText, setPlacesText] = useState(initial.places.join(", "));
  const [clients, setClients] = useState(initial.clients);

  const [founderName, setFounderName] = useState(initial.founder.name);
  const [founderFirstName, setFounderFirstName] = useState(initial.founder.firstName);
  const [founderTitle, setFounderTitle] = useState(initial.founder.title);
  const [founderPortraitUrl, setFounderPortraitUrl] = useState(initial.founder.portraitUrl);
  const [founderPortraitKey, setFounderPortraitKey] = useState(initial.founder.portraitKey);
  const [founderPortraitAlt, setFounderPortraitAlt] = useState(initial.founder.portraitAlt);
  const [founderBioText, setFounderBioText] = useState(initial.founder.bio.join("\n\n"));

  const [heroImages, setHeroImages] = useState(initial.heroImages);

  const [businessName, setBusinessName] = useState(initial.legal.businessName ?? "");
  const [ruc, setRuc] = useState(initial.legal.ruc ?? "");
  const [fiscalAddress, setFiscalAddress] = useState(initial.legal.fiscalAddress ?? "");
  const [privacyEmail, setPrivacyEmail] = useState(initial.legal.privacyEmail);
  const [retentionMonths, setRetentionMonths] = useState(String(initial.legal.retentionMonths));
  const [privacyUpdated, setPrivacyUpdated] = useState(initial.legal.privacyUpdated);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const payload: SettingsPayload = {
        name,
        tagline,
        founded: Number(founded) || 2014,
        city,
        phone,
        whatsapp,
        email,
        address,
        hours,
        instagram: instagram || null,
        stats: stats.filter((s) => s.label.trim() && s.value.trim()),
        places: placesText
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean),
        clients: clients
          .map((c) => ({
            group: c.group.trim(),
            names: c.names.map((n) => n.trim()).filter(Boolean),
          }))
          .filter((c) => c.group && c.names.length > 0),
        founder: {
          name: founderName,
          firstName: founderFirstName,
          title: founderTitle,
          portraitUrl: founderPortraitUrl,
          portraitKey: founderPortraitKey,
          portraitAlt: founderPortraitAlt,
          bio: founderBioText
            .split(/\n\s*\n/)
            .map((p) => p.trim())
            .filter(Boolean),
        },
        heroImages,
        legal: {
          businessName: businessName.trim() || null,
          ruc: ruc.trim() || null,
          fiscalAddress: fiscalAddress.trim() || null,
          privacyEmail: privacyEmail.trim() || email,
          retentionMonths: Number(retentionMonths) || 24,
          privacyUpdated: privacyUpdated.trim() || new Date().toISOString().slice(0, 10),
        },
      };

      const res = await saveSettingsAction(payload);
      if (res.error) toast.error(res.error);
      else toast.success("Ajustes guardados");
    });
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-normal tracking-tight">Ajustes del sitio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Información global que se sirve a la landing vía <code className="text-xs">/api/public/settings</code>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={rebuilding}
            onClick={() =>
              startRebuild(async () => {
                const res = await manualRebuildSiteAction();
                if (res.triggered) toast.success("Rebuild de la landing disparado");
                else toast.info(res.reason ?? "No se pudo disparar el rebuild");
              })
            }
          >
            <RefreshCw className={rebuilding ? "animate-spin" : ""} />
            Publicar en landing
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Guardando…" : "Guardar ajustes"}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Contacto y estudio</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tagline">Subtítulo / Razón breve</Label>
            <Input id="tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="founded">Año de fundación</Label>
            <Input id="founded" type="number" value={founded} onChange={(e) => setFounded(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Teléfono visible</Label>
            <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="whatsapp">WhatsApp (solo dígitos, con código país)</Label>
            <Input id="whatsapp" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Correo</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="city">Ciudad principal</Label>
            <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="address">Dirección</Label>
            <Input id="address" value={address} onChange={(e) => setAddress(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hours">Horario</Label>
            <Input id="hours" value={hours} onChange={(e) => setHours(e.target.value)} required />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="instagram">Instagram URL</Label>
            <Input id="instagram" value={instagram} onChange={(e) => setInstagram(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
            <Label htmlFor="places">Ciudades con obra entregada (separadas por coma)</Label>
            <Input id="places" value={placesText} onChange={(e) => setPlacesText(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Cifras del estudio</CardTitle>
              <CardDescription>Indicadores que aparecen en la sección Estudio.</CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setStats([...stats, { label: "", value: "" }])}
            >
              <Plus />
              Agregar
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {stats.map((st, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Input
                  value={st.value}
                  onChange={(e) => {
                    const next = [...stats];
                    next[idx] = { ...st, value: e.target.value };
                    setStats(next);
                  }}
                  placeholder="120"
                  className="w-28"
                />
                <Input
                  value={st.label}
                  onChange={(e) => {
                    const next = [...stats];
                    next[idx] = { ...st, label: e.target.value };
                    setStats(next);
                  }}
                  placeholder="Obras entregadas"
                />
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => setStats(stats.filter((_, i) => i !== idx))}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Fotos del Hero (R2)</CardTitle>
              <CardDescription>Imágenes para el crossfade principal de la portada.</CardDescription>
            </div>
            <R2Uploader
              folder="hero"
              multiple
              label="Subir foto"
              onUploaded={(f) =>
                setHeroImages((prev) => [
                  ...prev,
                  { key: f.key, url: f.url, alt: f.filename.replace(/\.[^.]+$/, ""), width: f.width, height: f.height },
                ])
              }
            />
          </CardHeader>
          <CardContent className="space-y-3">
            {heroImages.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin fotos cargadas en R2 (se usan las locales de fallback).</p>
            ) : (
              heroImages.map((img, idx) => (
                <div key={img.key} className="flex items-center gap-3 rounded-lg border border-border p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt={img.alt} className="h-12 w-20 rounded object-cover" />
                  <Input
                    value={img.alt}
                    onChange={(e) => {
                      const next = [...heroImages];
                      next[idx] = { ...img, alt: e.target.value };
                      setHeroImages(next);
                    }}
                    placeholder="Texto alternativo"
                    className="h-7 text-xs"
                  />
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    onClick={() => setHeroImages(heroImages.filter((_, i) => i !== idx))}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Clientes</CardTitle>
            <CardDescription>Grupos y nombres autorizados (un nombre por línea).</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => setClients([...clients, { group: "Nuevo grupo", names: [] }])}
          >
            <Plus />
            Grupo
          </Button>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          {clients.map((group, idx) => (
            <div key={idx} className="space-y-2 rounded-lg border border-border p-3">
              <div className="flex items-center gap-2">
                <Input
                  value={group.group}
                  onChange={(e) => {
                    const next = [...clients];
                    next[idx] = { ...group, group: e.target.value };
                    setClients(next);
                  }}
                  placeholder="Viviendas"
                />
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => setClients(clients.filter((_, i) => i !== idx))}
                >
                  <Trash2 />
                </Button>
              </div>
              <Textarea
                rows={5}
                value={group.names.join("\n")}
                onChange={(e) => {
                  const next = [...clients];
                  next[idx] = { ...group, names: e.target.value.split("\n") };
                  setClients(next);
                }}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Fundador</CardTitle>
            <CardDescription>Retrato en R2 y biografía (párrafos separados por línea en blanco).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Nombre completo</Label>
                <Input value={founderName} onChange={(e) => setFounderName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Primer nombre</Label>
                <Input value={founderFirstName} onChange={(e) => setFounderFirstName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Título</Label>
                <Input value={founderTitle} onChange={(e) => setFounderTitle(e.target.value)} />
              </div>
            </div>
            <div className="flex items-center gap-4">
              {founderPortraitUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={founderPortraitUrl}
                  alt={founderPortraitAlt}
                  className="size-16 rounded-md border border-border object-cover"
                />
              )}
              <div className="flex flex-wrap gap-2">
                <R2Uploader
                  folder="founder"
                  label={founderPortraitUrl ? "Cambiar retrato" : "Subir retrato"}
                  onUploaded={(f) => {
                    setFounderPortraitUrl(f.url);
                    setFounderPortraitKey(f.key);
                  }}
                />
                {founderPortraitUrl && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setFounderPortraitUrl(null);
                      setFounderPortraitKey(null);
                    }}
                  >
                    Quitar
                  </Button>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Alt del retrato</Label>
              <Input value={founderPortraitAlt} onChange={(e) => setFounderPortraitAlt(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Biografía</Label>
              <Textarea rows={5} value={founderBioText} onChange={(e) => setFounderBioText(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Datos legales (Política de Privacidad)</CardTitle>
            <CardDescription>Ley 29733 — mientras estén vacíos no se muestran en la web.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Razón social</Label>
              <Input
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="KO-SAMA ARQUITECTOS E.I.R.L."
              />
            </div>
            <div className="space-y-1.5">
              <Label>RUC</Label>
              <Input value={ruc} onChange={(e) => setRuc(e.target.value)} placeholder="20XXXXXXXXX" />
            </div>
            <div className="space-y-1.5">
              <Label>Domicilio fiscal</Label>
              <Input value={fiscalAddress} onChange={(e) => setFiscalAddress(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Correo de privacidad</Label>
                <Input value={privacyEmail} onChange={(e) => setPrivacyEmail(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Conservación (meses)</Label>
                <Input
                  type="number"
                  value={retentionMonths}
                  onChange={(e) => setRetentionMonths(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Fecha de actualización</Label>
              <Input value={privacyUpdated} onChange={(e) => setPrivacyUpdated(e.target.value)} />
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
