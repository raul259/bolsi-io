import type { PickedFile } from './filePicker';

export type { PickedFile };

export function isFilePickerAvailable(): boolean {
  return typeof document !== 'undefined';
}

// Abre un input de archivo temporal y lee el elegido
export function pickSpreadsheetFile(): Promise<PickedFile | null> {
  return new Promise((resolve) => {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.csv,.tsv,.txt,.xlsx,.xls,.ods';
      input.style.display = 'none';
      const done = (v: PickedFile | null) => {
        input.remove();
        resolve(v);
      };
      input.addEventListener('change', async () => {
        const file = input.files?.[0];
        if (!file) return done(null);
        try {
          done({ name: file.name, bytes: await file.arrayBuffer() });
        } catch {
          done(null);
        }
      });
      input.addEventListener('cancel', () => done(null));
      document.body.appendChild(input);
      input.click();
    } catch {
      resolve(null);
    }
  });
}
