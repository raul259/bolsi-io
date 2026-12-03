// Conversion de archivos (CSV/TSV/TXT, Excel, ODS) a texto CSV por hoja. Puro, sin React.
import * as XLSX from 'xlsx';

export interface SheetCsv {
  sheetName: string;
  csv: string;
}

function decodeUtf8(bytes: ArrayBuffer): string {
  let text = new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  return text;
}

const pad = (n: number) => String(n).padStart(2, '0');

function cellToText(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) {
    // margen de 12h para absorber desfases de zona horaria de SheetJS
    const d = new Date(v.getTime() + 12 * 3600 * 1000);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  const s = String(v);
  return /[",;\t\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function fileToSheets(name: string, bytes: ArrayBuffer): SheetCsv[] {
  if (/\.(csv|tsv|txt)$/i.test(name)) {
    const csv = decodeUtf8(bytes);
    return csv.trim() ? [{ sheetName: name, csv }] : [];
  }
  const wb = XLSX.read(bytes, { type: 'array', cellDates: true });
  const out: SheetCsv[] = [];
  for (const sheetName of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheetName], {
      header: 1,
      raw: true,
      defval: '',
    });
    const lines = rows.map((r) => r.map(cellToText).join(','));
    // descarta hojas vacias (solo comas/espacios)
    if (lines.every((l) => l.replace(/,/g, '').trim() === '')) continue;
    out.push({ sheetName, csv: lines.join('\n') });
  }
  return out;
}
