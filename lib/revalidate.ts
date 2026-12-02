import "server-only";

let lastTriggeredAt = 0;
const DEBOUNCE_MS = 60_000;

/**
 * Dispara el Deploy Hook de Vercel del front-office (Astro) cuando se publica o edita contenido.
 * Incluye debounce de 60 s para evitar rebuilds en cascada durante ediciones seguidas.
 */
export async function triggerSiteRebuild(force = false): Promise<{ triggered: boolean; reason?: string }> {
  const hookUrl = process.env.VERCEL_DEPLOY_HOOK_URL?.trim();
  if (!hookUrl) {
    return { triggered: false, reason: "VERCEL_DEPLOY_HOOK_URL no configurado" };
  }

  const now = Date.now();
  if (!force && now - lastTriggeredAt < DEBOUNCE_MS) {
    return { triggered: false, reason: "Debounce activo (60 s)" };
  }

  lastTriggeredAt = now;
  try {
    const res = await fetch(hookUrl, { method: "POST" });
    if (!res.ok) {
      console.error("[revalidate] Deploy hook respondió", res.status);
      return { triggered: false, reason: `HTTP ${res.status}` };
    }
    return { triggered: true };
  } catch (err) {
    console.error("[revalidate] Error al disparar deploy hook:", err);
    return { triggered: false, reason: "Error de red" };
  }
}
