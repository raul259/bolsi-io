import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchWithTimeout } from './fetchWithTimeout';

// Misma api_key publica que ya estaba embebida en la app (identifica el
// proyecto de Firebase, no es secreta — ver auditoria de seguridad).
const API_KEY = 'AIzaSyBs8BRYirZ4f3DvmURqH7gkXEOC-KbqaJw';

const REFRESH_TOKEN_KEY = 'firebase-refresh-token';
const REFRESH_TOKEN_FALLBACK_KEY = 'firebase-refresh-token-fallback';

class AuthError extends Error {
  constructor(message: string, readonly invalidToken: boolean) {
    super(message);
  }
}

interface AuthResult {
  idToken: string;
  refreshToken: string;
  uid: string;
  expiresIn: string;
}

let cachedIdToken: string | null = null;
let cachedUid: string | null = null;
let idTokenExpiresAt = 0;
// Evita disparar varias sesiones/refrescos en paralelo si varias llamadas
// piden un token al mismo tiempo (p.ej. varias escrituras simultaneas).
let inFlight: Promise<{ idToken: string; uid: string }> | null = null;

async function getStoredRefreshToken(): Promise<string | null> {
  try {
    const SecureStore = await import('expo-secure-store');
    const value = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    if (value) return value;
  } catch {
    // expo-secure-store no disponible en este build — probar fallback
  }
  try {
    return await AsyncStorage.getItem(REFRESH_TOKEN_FALLBACK_KEY);
  } catch {
    return null;
  }
}

async function storeRefreshToken(token: string): Promise<void> {
  try {
    const SecureStore = await import('expo-secure-store');
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
    await AsyncStorage.removeItem(REFRESH_TOKEN_FALLBACK_KEY);
    return;
  } catch {
    // sin SecureStore, guardar en AsyncStorage como fallback
  }
  try {
    await AsyncStorage.setItem(REFRESH_TOKEN_FALLBACK_KEY, token);
  } catch {
    // sin persistencia disponible — el token solo vive en memoria
  }
}

async function signUpAnonymous(): Promise<AuthResult> {
  const res = await fetchWithTimeout(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ returnSecureToken: true }),
    }
  );
  if (!res.ok) throw new Error(`signUp failed: ${res.status}`);
  const json = await res.json();
  return { idToken: json.idToken, refreshToken: json.refreshToken, uid: json.localId, expiresIn: json.expiresIn };
}

async function exchangeRefreshToken(refreshToken: string): Promise<AuthResult> {
  const res = await fetchWithTimeout('https://securetoken.googleapis.com/v1/token?key=' + API_KEY, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}`,
  });
  if (!res.ok) {
    // 400 = refresh token invalido/revocado (la cuenta ya no sirve). Otro
    // codigo (5xx, 429...) es un fallo transitorio: NO debe tratarse igual.
    throw new AuthError(`token refresh failed: ${res.status}`, res.status === 400);
  }
  const json = await res.json();
  return { idToken: json.id_token, refreshToken: json.refresh_token, uid: json.user_id, expiresIn: json.expires_in };
}

/**
 * Devuelve un idToken valido (renovandolo o creando una sesion anonima
 * nueva si hace falta) y el uid estable del dispositivo. Cachea en memoria
 * hasta 1 minuto antes de la expiracion real para evitar refrescos de mas.
 */
export async function ensureIdToken(): Promise<{ idToken: string; uid: string }> {
  const now = Date.now();
  if (cachedIdToken && cachedUid && now < idTokenExpiresAt - 60_000) {
    return { idToken: cachedIdToken, uid: cachedUid };
  }
  if (inFlight) return inFlight;

  inFlight = (async () => {
    const stored = await getStoredRefreshToken();
    let result: AuthResult;
    if (stored) {
      try {
        result = await exchangeRefreshToken(stored);
      } catch (e) {
        // Solo se crea una cuenta anonima NUEVA si el refresh token es
        // invalido de verdad. Ante un fallo de red/timeout se propaga el
        // error: crear otra cuenta cambiaria el UID y el dispositivo
        // perderia su pertenencia al hogar compartido.
        if (!(e instanceof AuthError && e.invalidToken)) throw e;
        result = await signUpAnonymous();
      }
    } else {
      result = await signUpAnonymous();
    }

    cachedIdToken = result.idToken;
    cachedUid = result.uid;
    idTokenExpiresAt = Date.now() + Number(result.expiresIn) * 1000;
    await storeRefreshToken(result.refreshToken);
    return { idToken: cachedIdToken, uid: cachedUid };
  })();

  try {
    return await inFlight;
  } finally {
    inFlight = null;
  }
}

/** Descarta el idToken en cache (p.ej. tras un 401) para forzar su renovacion. */
export function invalidateIdToken(): void {
  cachedIdToken = null;
  idTokenExpiresAt = 0;
}
