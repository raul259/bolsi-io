// Parser puro del importador CSV (sin React): formato por filas y tablas mensuales
import { Expense } from '../types';
import { CATEGORIES } from '../constants/categories';

export type Separator = ',' | ';' | '\t';
export type ImportFormat = 'rows' | 'monthly';

// ---------- Utilidades de texto ----------

export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function norm(s: string): string {
  return stripAccents(s).toLowerCase().replace(/\s+/g, ' ').trim();
}

// Importe tolerante: 1.090€, 91.97€, 1.250,50, 2301,13, 53,6, 1,250.50, 0€
export function parseAmount(raw: string): number {
  const s = (raw ?? '').replace(/[€$\s\u00a0]/g, '');
  if (s === '') return NaN;
  let t = s;
  const hasComma = t.includes(',');
  const hasDot = t.includes('.');
  if (hasComma && hasDot) {
    // el ultimo separador es el decimal
    const dec = t.lastIndexOf(',') > t.lastIndexOf('.') ? ',' : '.';
    const thou = dec === ',' ? '.' : ',';
    t = t.split(thou).join('').replace(dec, '.');
  } else if (hasComma) {
    t = t.replace(',', '.');
  } else if (hasDot && /^[+-]?\d{1,3}(\.\d{3})+$/.test(t)) {
    // punto seguido de exactamente 3 digitos (sin coma) = miles
    t = t.split('.').join('');
  }
  if (!/^[+-]?\d+(\.\d+)?$/.test(t)) return NaN;
  return parseFloat(t);
}

// Separador dominante en las primeras lineas (tab, punto y coma o coma)
export function detectSeparator(text: string): Separator {
  const sample = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 5).join('\n');
  const tabs = (sample.match(/\t/g) || []).length;
  const semis = (sample.match(/;/g) || []).length;
  const commas = (sample.match(/,/g) || []).length;
  if (tabs > 0 && tabs >= semis && tabs >= commas) return '\t';
  return semis >= commas && semis > 0 ? ';' : ',';
}

export function parseCSVLine(line: string, sep: Separator): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === sep && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

// ---------- Meses ----------

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

// Devuelve 1-12 si la celda es un nombre de mes (completo o 3 letras)
export function monthFromCell(cell: string): number | null {
  const n = norm(cell);
  if (!n) return null;
  const i = MONTHS.findIndex((m) => m === n || m.slice(0, 3) === n || (m === 'septiembre' && n === 'sept'));
  return i >= 0 ? i + 1 : null;
}

function splitRows(text: string): string[][] {
  const sep = detectSeparator(text);
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => parseCSVLine(l, sep));
}

export function detectFormat(text: string): ImportFormat {
  return splitRows(text).some((r) => monthFromCell(r[0] ?? '') != null) ? 'monthly' : 'rows';
}

// ---------- Categorias ----------

export function resolveCategoryId(raw: string): string {
  const n = norm(raw);
  if (!n) return 'otros';
  const byId = CATEGORIES.find((c) => c.id === n);
  if (byId) return byId.id;
  const byName = CATEGORIES.find((c) => norm(c.name) === n || norm(c.name).split(' / ').includes(n));
  return byName ? byName.id : 'otros';
}

// Sugerencia de categoria de gasto a partir del nombre de la columna
export function suggestCategoryId(name: string): string {
  const n = norm(name);
  if (/\bseguro/.test(n)) return /coche|auto|moto/.test(n) ? 'seguro_coche' : 'otros';
  if (/alquiler|\balq\b|hipoteca|\bpiso\b/.test(n)) return 'alquiler';
  if (/gasolina|combustible/.test(n)) return 'gasolina';
  if (/mercado|super|compra/.test(n)) return 'supermercado';
  if (/universidad|colegio|curso/.test(n)) return 'educacion';
  if (/gimnasio/.test(n)) return 'deporte';
  if (/\bagua\b|\bluz\b|electricidad|\bgas\b|internet|aquajet|telefono|movil/.test(n)) return 'suministros';
  // coincidencia con el nombre de alguna categoria
  const byName = CATEGORIES.find((c) => {
    const parts = norm(c.name).split(' / ');
    return parts.some((p) => p.length > 3 && (n === p || n.includes(p)));
  });
  return byName && byName.id !== 'otros' ? byName.id : 'otros';
}

// ---------- Tablas mensuales ----------

export interface MonthlyColumn {
  index: number;
  name: string;
  total: number;
  suggestedCategoryId: string;
  includeByDefault: boolean;
}

// Elemento no importado, con motivo en lenguaje claro
export interface Discard {
  label: string;
  reason: string;
}

export interface MonthlyTable {
  title: string;
  year: number | null;
  columns: MonthlyColumn[];
  rows: { month: number; values: number[]; raw: string[] }[]; // alineados con columns
}

function isBlankRow(r: string[]): boolean {
  return r.every((c) => c.trim() === '');
}

function findYear(...texts: string[]): number | null {
  for (const t of texts) {
    const m = t.match(/\b(19|20)\d{2}\b/);
    if (m) return parseInt(m[0], 10);
  }
  return null;
}

export function parseMonthlyTables(text: string): MonthlyTable[] {
  const rows = splitRows(text).filter((r) => !isBlankRow(r));
  const isMonthRow = (r: string[]) => monthFromCell(r[0] ?? '') != null;
  const tables: MonthlyTable[] = [];

  let i = 0;
  while (i < rows.length) {
    if (!isMonthRow(rows[i])) { i++; continue; }
    const start = i;
    while (i < rows.length && isMonthRow(rows[i])) i++;
    const block = rows.slice(start, i);

    const header = start > 0 && !isMonthRow(rows[start - 1]) ? rows[start - 1] : [];
    // Titulo: fila previa a la cabecera sin importes (si no, es ruido)
    const prev = start > 1 ? rows[start - 2] : null;
    const title =
      prev && !isMonthRow(prev) && !prev.some((c) => !isNaN(parseAmount(c)))
        ? prev.filter((c) => c).join(' · ')
        : '';
    const year = findYear(title, header.join(' '));

    const columns: MonthlyColumn[] = [];
    const colIdx: number[] = [];
    for (let c = 1; c < header.length; c++) {
      const name = header[c].replace(/\s+/g, ' ').trim();
      if (!name) continue;
      const cells = block.map((r) => (r[c] ?? '').trim()).filter((v) => v !== '');
      if (cells.length === 0) continue;
      const numeric = cells.filter((v) => !isNaN(parseAmount(v))).length;
      if (numeric / cells.length < 0.5) continue; // columna de notas
      const total = block.reduce((s, r) => {
        const v = parseAmount(r[c] ?? '');
        return s + (isNaN(v) ? 0 : v);
      }, 0);
      const n = norm(name);
      columns.push({
        index: c,
        name,
        total,
        suggestedCategoryId: suggestCategoryId(name),
        includeByDefault: !(n.includes('total') || n.includes('piso y serv')),
      });
      colIdx.push(c);
    }

    tables.push({
      title,
      year,
      columns,
      rows: block.map((r) => ({
        month: monthFromCell(r[0]) as number,
        values: colIdx.map((c) => {
          const v = parseAmount(r[c] ?? '');
          return isNaN(v) ? 0 : v;
        }),
        raw: colIdx.map((c) => (r[c] ?? '').trim()),
      })),
    });
  }

  // Tablas sin anio propio: usan el de otra tabla del mismo texto
  const fallback = tables.find((t) => t.year != null)?.year ?? null;
  for (const t of tables) if (t.year == null) t.year = fallback;
  return tables;
}

export interface MonthlyTableConfig {
  year: number;
  included: boolean[];          // por columna
  categoryIds: string[];        // por columna
}

export interface MonthlyImportConfig {
  day: number;
  tables: MonthlyTableConfig[];
}

export interface MonthlyBuildResult {
  expenses: Omit<Expense, 'id'>[];
  discarded: Discard[];
  ignoredEmpty: number; // celdas vacias o a 0 de columnas incluidas
}

const MONTH_LABELS = MONTHS.map((m) => m.charAt(0).toUpperCase() + m.slice(1));

function shorten(t: string, max = 60): string {
  return t.length > max ? t.slice(0, max - 1) + '…' : t;
}

// Una entrada por celda con importe > 0. Nunca recurrentes (evita copias a meses futuros)
export function buildMonthlyExpenses(
  tables: MonthlyTable[],
  config: MonthlyImportConfig
): MonthlyBuildResult {
  const expenses: Omit<Expense, 'id'>[] = [];
  const discarded: Discard[] = [];
  let ignoredEmpty = 0;
  tables.forEach((t, ti) => {
    const cfg = config.tables[ti];
    if (!cfg) return;
    const hasIncluded = cfg.included.some(Boolean);
    if (cfg.year < 1900 || cfg.year > 2100) {
      if (hasIncluded) discarded.push({ label: t.title || `Tabla ${ti + 1}`, reason: 'año no válido' });
      return;
    }
    for (const row of t.rows) {
      const dim = new Date(cfg.year, row.month, 0).getDate();
      const day = Math.min(Math.max(Math.floor(config.day) || 1, 1), dim);
      const date = `${cfg.year}-${String(row.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      t.columns.forEach((col, ci) => {
        if (!cfg.included[ci]) return;
        const raw = row.raw[ci] ?? '';
        const amount = parseAmount(raw);
        if (raw === '' || amount === 0) { ignoredEmpty++; return; }
        if (isNaN(amount)) {
          discarded.push({ label: `${MONTH_LABELS[row.month - 1]} · ${col.name}: «${shorten(raw)}»`, reason: 'importe no reconocido' });
          return;
        }
        if (amount < 0) {
          discarded.push({ label: `${MONTH_LABELS[row.month - 1]} · ${col.name}: «${shorten(raw)}»`, reason: 'importe 0 o negativo' });
          return;
        }
        expenses.push({
          date,
          description: col.name.replace(/\s+/g, ' ').trim(),
          categoryId: cfg.categoryIds[ci] ?? 'otros',
          amount,
          recurrence: 'ninguna',
          isRecurring: false,
        });
      });
    }
  });
  return { expenses, discarded, ignoredEmpty };
}

// ---------- Formato por filas ----------

// Acepta yyyy-MM-dd, dd/MM/yyyy y dd-MM-yyyy
export function normalizeDate(raw: string): string | null {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  return null;
}

export function parseExpenseRows(text: string): {
  valid: Omit<Expense, 'id'>[];
  discarded: Discard[];
  invalid: number;
} {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim());
  if (lines.length === 0) return { valid: [], discarded: [], invalid: 0 };
  const sep = detectSeparator(text);
  const first = lines[0].toLowerCase();
  const hasHeader = first.includes('fecha') || first.includes('date');
  const valid: Omit<Expense, 'id'>[] = [];
  const discarded: Discard[] = [];
  lines.forEach((line, idx) => {
    if (idx === 0 && hasHeader) return;
    const cols = parseCSVLine(line, sep);
    const date = normalizeDate(cols[0] ?? '');
    const amount = parseAmount(cols[3] ?? '');
    const label = `Línea ${idx + 1}: «${shorten(line)}»`;
    if (!date) { discarded.push({ label, reason: 'fecha no reconocida' }); return; }
    if (isNaN(amount)) { discarded.push({ label, reason: 'importe no reconocido' }); return; }
    if (amount <= 0) { discarded.push({ label, reason: 'importe 0 o negativo' }); return; }
    const categoryId = resolveCategoryId(cols[2] ?? '');
    const isRecurring = norm(cols[4] ?? '') === 'si';
    const catName = CATEGORIES.find((c) => c.id === categoryId)?.name ?? categoryId;
    valid.push({
      date,
      description: cols[1]?.trim() || catName,
      categoryId,
      amount,
      recurrence: isRecurring ? 'mensual' : 'ninguna',
      isRecurring,
    });
  });
  return { valid, discarded, invalid: discarded.length };
}

// ---------- Duplicados ----------

function dupKey(e: { date: string; description: string; amount: number }): string {
  return `${e.date}|${norm(e.description)}|${Math.round(e.amount * 100)}`;
}

// Separa gastos que ya existen (misma fecha, importe y descripcion) y los repetidos dentro del lote
export function splitDuplicates(
  candidates: Omit<Expense, 'id'>[],
  existing: { date: string; description: string; amount: number }[]
): { unique: Omit<Expense, 'id'>[]; duplicates: Omit<Expense, 'id'>[] } {
  const seen = new Set(existing.map(dupKey));
  const unique: Omit<Expense, 'id'>[] = [];
  const duplicates: Omit<Expense, 'id'>[] = [];
  for (const c of candidates) {
    const k = dupKey(c);
    if (seen.has(k)) duplicates.push(c);
    else { seen.add(k); unique.push(c); }
  }
  return { unique, duplicates };
}

// ---------- Plantillas recordadas ----------

export interface ImportTemplate {
  day: number;
  columns: Record<string, { included: boolean; categoryId: string }>;
}

// Firma de una tabla: nombres de columna normalizados unidos con '|'
export function tableSignature(t: MonthlyTable): string {
  return t.columns.map((c) => norm(c.name)).join('|');
}

export function templateFromConfig(
  tables: MonthlyTable[],
  config: MonthlyImportConfig
): Record<string, ImportTemplate> {
  const out: Record<string, ImportTemplate> = {};
  tables.forEach((t, ti) => {
    const cfg = config.tables[ti];
    if (!cfg || t.columns.length === 0) return;
    const columns: ImportTemplate['columns'] = {};
    t.columns.forEach((col, ci) => {
      columns[norm(col.name)] = { included: cfg.included[ci], categoryId: cfg.categoryIds[ci] };
    });
    out[tableSignature(t)] = { day: config.day, columns };
  });
  return out;
}

// Configuracion inicial (sugerencias + plantilla recordada por nombre de columna)
export function initialMonthlyConfig(
  tables: MonthlyTable[],
  templates: Record<string, ImportTemplate>,
  currentYear: number
): MonthlyImportConfig {
  let day = 1;
  let dayFromTemplate = false;
  const cfgTables = tables.map((t) => {
    const tpl = templates[tableSignature(t)];
    if (tpl && !dayFromTemplate) { day = tpl.day; dayFromTemplate = true; }
    return {
      year: t.year ?? currentYear,
      included: t.columns.map((c) => tpl?.columns[norm(c.name)]?.included ?? c.includeByDefault),
      categoryIds: t.columns.map((c) => tpl?.columns[norm(c.name)]?.categoryId ?? c.suggestedCategoryId),
    };
  });
  return { day, tables: cfgTables };
}
