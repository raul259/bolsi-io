// ============================================================
// TIPOS PRINCIPALES DE LA APLICACION GASTOS
// ============================================================

export type CategoryGroup =
  | 'vivienda'
  | 'vehiculo'
  | 'alimentacion'
  | 'ocio'
  | 'salud'
  | 'ropa'
  | 'tecnologia'
  | 'otros';

export interface Category {
  id: string;
  name: string;
  group: CategoryGroup;
  icon: string;       // nombre del icono de @expo/vector-icons (Ionicons)
  color: string;      // hex color
  subcategories?: SubCategory[];
}

export interface SubCategory {
  id: string;
  name: string;
  icon: string;
}

// Frecuencia de gastos recurrentes
export type RecurrenceType = 'mensual' | 'semanal' | 'anual' | 'ninguna';

export interface Expense {
  id: string;
  amount: number;                  // en euros/moneda local
  categoryId: string;
  subcategoryId?: string;
  description: string;
  date: string;                    // ISO 8601: "2024-03-15"
  recurrence: RecurrenceType;
  isRecurring: boolean;
  notes?: string;
  // Solo para gastos de vehiculo
  vehicleData?: VehicleExpenseData;
}

export interface VehicleExpenseData {
  km?: number;                     // kilometros al momento del gasto
  liters?: number;                 // litros (si es gasolina)
  pricePerLiter?: number;          // precio por litro
  vehicleId?: string;
}

export interface Vehicle {
  id: string;
  name: string;                    // "Mi Coche", "Moto"
  brand: string;
  model: string;
  year: number;
  licensePlate: string;
  currentKm: number;
  fuelType: 'gasolina' | 'diesel' | 'electrico' | 'hibrido';
  vehicleType?: 'coche' | 'moto' | 'furgoneta';
  // Fechas importantes
  insuranceRenewal?: string;       // ISO date
  itv?: string;                    // ISO date
  lastService?: string;            // ISO date
  nextServiceKm?: number;
}

export interface Budget {
  id: string;
  categoryId: string;
  amount: number;                  // limite mensual
  month: string;                   // "2024-03" formato YYYY-MM
  alertAt: number;                 // porcentaje para alertar (ej: 80)
}

export interface MonthSummary {
  month: string;                   // "2024-03"
  totalSpent: number;
  byCategory: Record<string, number>;
  byGroup: Record<CategoryGroup, number>;
  recurringTotal: number;
  variableTotal: number;
}

// Estado para filtros en pantalla de historial
export interface ExpenseFilters {
  month?: string;
  categoryId?: string;
  group?: CategoryGroup;
  minAmount?: number;
  maxAmount?: number;
  search?: string;
}

// Tipo de grafica
export type ChartType = 'pie' | 'bar' | 'line';
export type ChartPeriod = 'semana' | 'mes' | 'trimestre' | 'año';

// ============================================================
// LIBRO DE CUENTAS
// ============================================================

export type AccountEntryType = 'ingreso' | 'gasto';

export type PaymentMethod = 'efectivo' | 'tarjeta' | 'transferencia' | 'bizum' | 'otro';

export interface AccountEntry {
  id: string;
  type: AccountEntryType;
  amount: number;
  categoryId: string;
  subcategoryId?: string;
  description: string;
  date: string;               // ISO 8601: "2024-03-15"
  recurrence: RecurrenceType;
  isRecurring: boolean;
  paymentMethod?: PaymentMethod;
  notes?: string;
}

export interface AccountMonthSummary {
  month: string;
  totalIngresos: number;
  totalGastos: number;
  balance: number;
  byCategory: Record<string, number>;
}
