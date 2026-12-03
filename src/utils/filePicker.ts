// Contrato del selector de archivos. Metro usa filePicker.web.ts o filePicker.native.ts;
// este archivo solo sirve de tipos y de reserva (no disponible).
export interface PickedFile {
  name: string;
  bytes: ArrayBuffer;
}

export function isFilePickerAvailable(): boolean {
  return false;
}

export async function pickSpreadsheetFile(): Promise<PickedFile | null> {
  return null;
}
