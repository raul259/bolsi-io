import { Platform, Share, Clipboard } from 'react-native';

// Share.share de react-native no funciona en todos los navegadores (en web
// depende de navigator.share). Este helper unifica compartir en nativo y web,
// con descarga de fichero o copia al portapapeles como alternativa.
export async function shareText(opts: {
  title: string;
  message: string;
  filename?: string;
  mimeType?: string;
}): Promise<'shared' | 'downloaded' | 'copied' | 'failed'> {
  const { title, message, filename, mimeType = 'text/plain' } = opts;

  if (Platform.OS !== 'web') {
    try {
      await Share.share({ title, message });
      return 'shared';
    } catch {
      return 'failed';
    }
  }

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: message });
      } catch (e: any) {
        if (e?.name !== 'AbortError') return 'failed';
      }
      return 'shared';
    }

    if (filename && typeof document !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([message], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return 'downloaded';
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(message);
      return 'copied';
    }
    return 'failed';
  } catch {
    return 'failed';
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      if (typeof navigator === 'undefined' || !navigator.clipboard) return false;
      await navigator.clipboard.writeText(text);
      return true;
    }
    Clipboard.setString(text);
    return true;
  } catch {
    return false;
  }
}
