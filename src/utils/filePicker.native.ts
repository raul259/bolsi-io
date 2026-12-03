import type { PickedFile } from './filePicker';

export type { PickedFile };

// Usa File.pickFileAsync de expo-file-system (ya incluido en Expo, sin modulo nativo nuevo)
function getFileClass(): any | null {
  try {
    const FS = require('expo-file-system');
    return typeof FS?.File?.pickFileAsync === 'function' ? FS.File : null;
  } catch {
    return null;
  }
}

export function isFilePickerAvailable(): boolean {
  return getFileClass() != null;
}

export async function pickSpreadsheetFile(): Promise<PickedFile | null> {
  try {
    const File = getFileClass();
    if (!File) return null;
    const picked = await File.pickFileAsync();
    const file = Array.isArray(picked) ? picked[0] : picked;
    if (!file) return null;
    const u8: Uint8Array = await file.bytes();
    const bytes = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;
    return { name: String(file.name ?? 'archivo'), bytes };
  } catch {
    return null;
  }
}
