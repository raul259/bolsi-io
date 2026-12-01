import { ensureIdToken, invalidateIdToken } from '../utils/firebaseAuthRest';
import { fetchWithTimeout } from '../utils/fetchWithTimeout';

// Cliente minimo de la API REST de Firestore (fetch normal, sin SDK).
//
// Motivo: tanto el SDK web de Firebase como el nativo (@react-native-firebase)
// dejaban las operaciones de Firestore colgadas en timeout de forma
// persistente en este dispositivo/red (probado con forceLongPolling,
// autoDetectLongPolling, y el SDK nativo con auth anonima — los 3 fallan
// igual). Es un problema documentado y sin resolver del propio SDK de
// Firebase (ver github.com/firebase/firebase-js-sdk/issues/8490): "todo lo
// demas funciona (paginas cargan, otras APIs responden), pero las
// peticiones de Firebase concretamente se cuelgan" en ciertos dispositivos/
// redes/operadores. La API REST usa peticiones HTTP normales (las mismas
// que ya confirmamos que SI funcionan en este dispositivo via navegador),
// sin las conexiones persistentes (gRPC/long-polling) que causan el bloqueo.
//
// Las reglas de seguridad (firestore.rules) se aplican igual via REST que
// via SDK — Firestore evalua las reglas server-side basandose en el
// documento resultante y el token de auth, no en el protocolo de acceso.

const PROJECT_ID = 'bolsi-io';
// La base de datos de Firestore se creo con el ID "bolsi-io" (no el
// habitual "(default)") porque el proyecto nunca habia tenido una base de
// datos Firestore provisionada de verdad — de ahi el error 404 "The
// database (default) does not exist" que llevaba meses causando el
// "timeout" (el SDK reintentaba en bucle en vez de mostrar el 404 real).
const DATABASE_ID = 'bolsi-io';
const BASE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;
const DEFAULT_TIMEOUT_MS = 15000;

export interface DocRef {
  path: string;
}
export interface CollectionRef {
  path: string;
}

export function doc(...segments: string[]): DocRef {
  return { path: segments.join('/') };
}
export function collection(...segments: string[]): CollectionRef {
  return { path: segments.join('/') };
}

// ---- Codificacion/decodificacion del formato tipado de Firestore ----

function encodeValue(v: unknown): Record<string, unknown> {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') {
    if (Number.isInteger(v)) return { integerValue: String(v) };
    // JSON.stringify convierte NaN/Infinity en null y Firestore rechazaria la
    // peticion entera (400); el mapeo JSON de protobuf los admite como texto.
    return { doubleValue: Number.isFinite(v) ? v : String(v) };
  }
  if (Array.isArray(v)) {
    return { arrayValue: { values: v.map(encodeValue) } };
  }
  if (typeof v === 'object') {
    return { mapValue: { fields: encodeFields(v as Record<string, unknown>) } };
  }
  return { stringValue: String(v) };
}

function decodeValue(fv: any): any {
  if (!fv || typeof fv !== 'object') return null;
  if ('stringValue' in fv) return fv.stringValue;
  if ('integerValue' in fv) return Number(fv.integerValue);
  if ('doubleValue' in fv) return fv.doubleValue;
  if ('booleanValue' in fv) return fv.booleanValue;
  if ('nullValue' in fv) return null;
  if ('timestampValue' in fv) return fv.timestampValue;
  if ('mapValue' in fv) return decodeFields(fv.mapValue?.fields ?? {});
  if ('arrayValue' in fv) return (fv.arrayValue?.values ?? []).map(decodeValue);
  return null;
}

export function encodeFields(obj: object): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue; // Firestore rechaza undefined; se omite (igual que el sanitize() anterior)
    fields[k] = encodeValue(v);
  }
  return fields;
}

export function decodeFields(fields: Record<string, unknown> | undefined): Record<string, any> {
  const obj: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields ?? {})) {
    obj[k] = decodeValue(v);
  }
  return obj;
}

/**
 * Peticion autenticada con timeout. Si el servidor responde 401 (token
 * caducado o revocado antes de lo que creiamos), invalida el token en cache
 * y reintenta UNA vez con uno nuevo.
 */
async function request(url: string, init: RequestInit = {}): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const { idToken } = await ensureIdToken();
    const res = await fetchWithTimeout(
      url,
      {
        ...init,
        headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
      },
      DEFAULT_TIMEOUT_MS
    );
    if (res.status !== 401 || attempt > 0) return res;
    invalidateIdToken();
  }
}

async function failure(op: string, path: string, res: Response): Promise<Error> {
  const body = await res.text().catch(() => '');
  return new Error(`${op} ${path} failed: ${res.status} ${body}`.trim());
}

function docUrl(path: string): string {
  return `${BASE_URL}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

export async function getDoc(ref: DocRef): Promise<{ exists: boolean; data: () => any }> {
  const res = await request(docUrl(ref.path));
  if (res.status === 404) return { exists: false, data: () => undefined };
  if (!res.ok) throw await failure('getDoc', ref.path, res);
  const json = await res.json();
  return { exists: true, data: () => decodeFields(json.fields) };
}

// Maximo que admite listDocuments por pagina. Sin paginar, solo llegaba la
// primera pagina y el resto de documentos "desaparecia" del otro dispositivo.
const PAGE_SIZE = 300;

export async function getDocs(ref: CollectionRef): Promise<{ docs: Array<{ data: () => any }> }> {
  const all: any[] = [];
  let pageToken: string | undefined;
  do {
    const params = [`pageSize=${PAGE_SIZE}`];
    if (pageToken) params.push(`pageToken=${encodeURIComponent(pageToken)}`);
    const res = await request(`${docUrl(ref.path)}?${params.join('&')}`);
    if (res.status === 404) break;
    if (!res.ok) throw await failure('getDocs', ref.path, res);
    const json = await res.json();
    all.push(...(json.documents ?? []));
    pageToken = json.nextPageToken || undefined;
  } while (pageToken);
  return { docs: all.map((d) => ({ data: () => decodeFields(d.fields) })) };
}

/** Escribe el documento completo (lo crea o lo sustituye). */
export async function setDoc(ref: DocRef, data: object): Promise<void> {
  const res = await request(docUrl(ref.path), {
    method: 'PATCH',
    body: JSON.stringify({ fields: encodeFields(data) }),
  });
  if (!res.ok) throw await failure('setDoc', ref.path, res);
}

/**
 * Crea el documento solo si NO existe. Devuelve false si ya existia (en vez
 * de sobrescribirlo, que es lo que haria setDoc).
 */
export async function createDoc(ref: DocRef, data: object): Promise<boolean> {
  const slash = ref.path.lastIndexOf('/');
  const parent = ref.path.slice(0, slash);
  const id = ref.path.slice(slash + 1);
  const res = await request(`${docUrl(parent)}?documentId=${encodeURIComponent(id)}`, {
    method: 'POST',
    body: JSON.stringify({ fields: encodeFields(data) }),
  });
  if (res.status === 409) return false; // ALREADY_EXISTS
  if (!res.ok) throw await failure('createDoc', ref.path, res);
  return true;
}

/**
 * Actualiza SOLO los campos indicados, sin leer ni reescribir el resto del
 * documento (evita carreras de "leer-modificar-escribir"). Cada clave es una
 * ruta de campo ya escapada (ver fieldPath); si la ruta esta en `fields` se
 * escribe, si no esta se BORRA ese campo del documento.
 */
export async function updateFields(
  ref: DocRef,
  fields: Record<string, unknown>,
  deletePaths: string[] = []
): Promise<void> {
  const paths = [...Object.keys(fields), ...deletePaths];
  const mask = paths.map((p) => `updateMask.fieldPaths=${encodeURIComponent(p)}`).join('&');
  const body: Record<string, unknown> = {};
  for (const [path, value] of Object.entries(fields)) {
    setNested(body, splitFieldPath(path), value);
  }
  const res = await request(`${docUrl(ref.path)}?${mask}&currentDocument.exists=true`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: encodeFields(body) }),
  });
  if (!res.ok) throw await failure('updateFields', ref.path, res);
}

/** Construye una ruta de campo escapando cada segmento con backticks. */
export function fieldPath(...segments: string[]): string {
  return segments.map((s) => '`' + s.replace(/\\/g, '\\\\').replace(/`/g, '\\`') + '`').join('.');
}

function splitFieldPath(path: string): string[] {
  return (path.match(/`(?:[^`\\]|\\.)*`|[^.]+/g) ?? []).map((s) =>
    s.startsWith('`') ? s.slice(1, -1).replace(/\\(.)/g, '$1') : s
  );
}

function setNested(target: Record<string, any>, segments: string[], value: unknown): void {
  let node = target;
  for (const seg of segments.slice(0, -1)) {
    node[seg] = node[seg] ?? {};
    node = node[seg];
  }
  node[segments[segments.length - 1]] = value;
}

export async function deleteDoc(ref: DocRef): Promise<void> {
  const res = await request(docUrl(ref.path), { method: 'DELETE' });
  if (!res.ok && res.status !== 404) throw await failure('deleteDoc', ref.path, res);
}
