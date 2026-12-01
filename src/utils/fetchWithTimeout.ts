/**
 * fetch() con timeout real: usa AbortController para cancelar la peticion
 * de verdad en vez de solo dejar de esperarla (a diferencia de un
 * Promise.race, que abandona la promesa pero deja la peticion nativa
 * colgada intentando conectar en segundo plano).
 */
export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  ms = 15000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
