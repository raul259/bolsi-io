import { Category } from '../types';

// ============================================================
// CATEGORIAS PREDEFINIDAS EN ESPAÑOL
// Iconos: Ionicons de @expo/vector-icons
// ============================================================

export const CATEGORIES: Category[] = [
  // ---- VIVIENDA ----
  {
    id: 'alquiler',
    name: 'Alquiler / Hipoteca',
    group: 'vivienda',
    icon: 'home',
    color: '#3F3F46',
    subcategories: [
      { id: 'alquiler_mensual', name: 'Alquiler mensual', icon: 'home-outline' },
      { id: 'hipoteca', name: 'Hipoteca', icon: 'business-outline' },
      { id: 'comunidad', name: 'Comunidad', icon: 'people-outline' },
      { id: 'deposito', name: 'Deposito / Fianza', icon: 'lock-closed-outline' },
    ],
  },
  {
    id: 'suministros',
    name: 'Suministros',
    group: 'vivienda',
    icon: 'flash',
    color: '#F59E0B',
    subcategories: [
      { id: 'luz', name: 'Luz / Electricidad', icon: 'bulb-outline' },
      { id: 'gas', name: 'Gas', icon: 'flame-outline' },
      { id: 'agua', name: 'Agua', icon: 'water-outline' },
      { id: 'internet', name: 'Internet', icon: 'wifi-outline' },
      { id: 'movil', name: 'Movil / Telefono', icon: 'phone-portrait-outline' },
    ],
  },
  {
    id: 'hogar',
    name: 'Hogar',
    group: 'vivienda',
    icon: 'construct',
    color: '#8B5CF6',
    subcategories: [
      { id: 'muebles', name: 'Muebles', icon: 'bed-outline' },
      { id: 'electrodomesticos', name: 'Electrodomesticos', icon: 'tv-outline' },
      { id: 'reparaciones', name: 'Reparaciones', icon: 'hammer-outline' },
      { id: 'limpieza', name: 'Productos limpieza', icon: 'sparkles-outline' },
    ],
  },

  // ---- VEHICULO ----
  {
    id: 'gasolina',
    name: 'Gasolina',
    group: 'vehiculo',
    icon: 'car',
    color: '#EF4444',
    subcategories: [
      { id: 'gasolina_95', name: 'Gasolina 95', icon: 'car-outline' },
      { id: 'gasolina_98', name: 'Gasolina 98', icon: 'car-outline' },
      { id: 'diesel', name: 'Diesel', icon: 'car-outline' },
      { id: 'carga_electrica', name: 'Carga electrica', icon: 'battery-charging-outline' },
    ],
  },
  {
    id: 'seguro_coche',
    name: 'Seguro de Coche',
    group: 'vehiculo',
    icon: 'shield-checkmark',
    color: '#10B981',
    subcategories: [
      { id: 'seguro_todo_riesgo', name: 'Todo riesgo', icon: 'shield-outline' },
      { id: 'seguro_terceros', name: 'Terceros', icon: 'shield-outline' },
    ],
  },
  {
    id: 'mantenimiento_coche',
    name: 'Mantenimiento',
    group: 'vehiculo',
    icon: 'build',
    color: '#F97316',
    subcategories: [
      { id: 'aceite', name: 'Cambio de aceite', icon: 'color-fill-outline' },
      { id: 'neumaticos', name: 'Neumaticos', icon: 'ellipse-outline' },
      { id: 'revision', name: 'Revision / ITV', icon: 'checkmark-circle-outline' },
      { id: 'taller', name: 'Taller / Reparacion', icon: 'hammer-outline' },
      { id: 'lavado', name: 'Lavado', icon: 'water-outline' },
    ],
  },
  {
    id: 'parking',
    name: 'Parking / Multas',
    group: 'vehiculo',
    icon: 'car-sport',
    color: '#6366F1',
    subcategories: [
      { id: 'parking_diario', name: 'Parking diario', icon: 'location-outline' },
      { id: 'parking_mensual', name: 'Abono parking', icon: 'calendar-outline' },
      { id: 'multa', name: 'Multa', icon: 'warning-outline' },
      { id: 'peaje', name: 'Peaje / Autopista', icon: 'arrow-forward-outline' },
    ],
  },

  // ---- ALIMENTACION ----
  {
    id: 'supermercado',
    name: 'Supermercado',
    group: 'alimentacion',
    icon: 'cart',
    color: '#22C55E',
    subcategories: [
      { id: 'alimentacion_basica', name: 'Alimentacion basica', icon: 'basket-outline' },
      { id: 'higiene', name: 'Higiene personal', icon: 'medkit-outline' },
      { id: 'bebidas', name: 'Bebidas', icon: 'wine-outline' },
    ],
  },
  {
    id: 'restaurantes',
    name: 'Restaurantes',
    group: 'alimentacion',
    icon: 'restaurant',
    color: '#FB923C',
    subcategories: [
      { id: 'restaurante', name: 'Restaurante', icon: 'restaurant-outline' },
      { id: 'cafeteria', name: 'Cafeteria / Cafe', icon: 'cafe-outline' },
      { id: 'comida_rapida', name: 'Comida rapida', icon: 'fast-food-outline' },
      { id: 'delivery', name: 'Delivery / Pedido', icon: 'bicycle-outline' },
      { id: 'bar', name: 'Bar / Tapas', icon: 'beer-outline' },
    ],
  },

  // ---- OCIO ----
  {
    id: 'entretenimiento',
    name: 'Entretenimiento',
    group: 'ocio',
    icon: 'game-controller',
    color: '#A855F7',
    subcategories: [
      { id: 'cine', name: 'Cine / Teatro', icon: 'film-outline' },
      { id: 'streaming', name: 'Streaming (Netflix...)', icon: 'tv-outline' },
      { id: 'videojuegos', name: 'Videojuegos', icon: 'game-controller-outline' },
      { id: 'musica', name: 'Musica (Spotify...)', icon: 'musical-notes-outline' },
      { id: 'libros', name: 'Libros / Revistas', icon: 'book-outline' },
    ],
  },
  {
    id: 'viajes',
    name: 'Viajes',
    group: 'ocio',
    icon: 'airplane',
    color: '#06B6D4',
    subcategories: [
      { id: 'vuelos', name: 'Vuelos', icon: 'airplane-outline' },
      { id: 'hotel', name: 'Hotel / Alojamiento', icon: 'bed-outline' },
      { id: 'transporte_viaje', name: 'Transporte', icon: 'bus-outline' },
      { id: 'actividades', name: 'Actividades / Excursiones', icon: 'compass-outline' },
    ],
  },
  {
    id: 'deporte',
    name: 'Deporte',
    group: 'ocio',
    icon: 'fitness',
    color: '#84CC16',
    subcategories: [
      { id: 'gimnasio', name: 'Gimnasio', icon: 'barbell-outline' },
      { id: 'equipamiento', name: 'Equipamiento deportivo', icon: 'football-outline' },
      { id: 'clases', name: 'Clases / Entrenos', icon: 'people-outline' },
    ],
  },

  // ---- SALUD ----
  {
    id: 'salud',
    name: 'Salud',
    group: 'salud',
    icon: 'medkit',
    color: '#EC4899',
    subcategories: [
      { id: 'medico', name: 'Medico / Consulta', icon: 'medical-outline' },
      { id: 'farmacia', name: 'Farmacia / Medicamentos', icon: 'bandage-outline' },
      { id: 'dentista', name: 'Dentista', icon: 'happy-outline' },
      { id: 'optica', name: 'Optica / Gafas', icon: 'glasses-outline' },
      { id: 'seguro_salud', name: 'Seguro medico', icon: 'heart-outline' },
    ],
  },

  // ---- ROPA ----
  {
    id: 'ropa',
    name: 'Ropa y Calzado',
    group: 'ropa',
    icon: 'shirt',
    color: '#F472B6',
    subcategories: [
      { id: 'ropa_casual', name: 'Ropa casual', icon: 'shirt-outline' },
      { id: 'calzado', name: 'Calzado', icon: 'footsteps-outline' },
      { id: 'accesorios', name: 'Accesorios', icon: 'watch-outline' },
      { id: 'ropa_deporte', name: 'Ropa deportiva', icon: 'fitness-outline' },
    ],
  },

  // ---- TECNOLOGIA ----
  {
    id: 'tecnologia',
    name: 'Tecnologia',
    group: 'tecnologia',
    icon: 'laptop',
    color: '#3B82F6',
    subcategories: [
      { id: 'movil_compra', name: 'Movil / Tablet', icon: 'phone-portrait-outline' },
      { id: 'ordenador', name: 'Ordenador', icon: 'laptop-outline' },
      { id: 'accesorios_tech', name: 'Accesorios', icon: 'headset-outline' },
      { id: 'software', name: 'Software / Apps', icon: 'apps-outline' },
    ],
  },

  // ---- OTROS ----
  {
    id: 'educacion',
    name: 'Educacion',
    group: 'otros',
    icon: 'school',
    color: '#0EA5E9',
    subcategories: [
      { id: 'cursos', name: 'Cursos / Formacion', icon: 'book-outline' },
      { id: 'universidad', name: 'Universidad / Matricula', icon: 'school-outline' },
      { id: 'material', name: 'Material escolar', icon: 'pencil-outline' },
    ],
  },
  {
    id: 'mascotas',
    name: 'Mascotas',
    group: 'otros',
    icon: 'paw',
    color: '#A78BFA',
    subcategories: [
      { id: 'comida_mascota', name: 'Comida', icon: 'fast-food-outline' },
      { id: 'veterinario', name: 'Veterinario', icon: 'medical-outline' },
      { id: 'accesorios_mascota', name: 'Accesorios', icon: 'bag-outline' },
    ],
  },
  {
    id: 'otros',
    name: 'Otros',
    group: 'otros',
    icon: 'ellipsis-horizontal-circle',
    color: '#94A3B8',
  },
];

export const CATEGORY_GROUPS: Record<string, { name: string; icon: string; color: string }> = {
  vivienda: { name: 'Vivienda', icon: 'home', color: '#3F3F46' },
  vehiculo: { name: 'Vehiculo', icon: 'car', color: '#EF4444' },
  alimentacion: { name: 'Alimentacion', icon: 'restaurant', color: '#22C55E' },
  ocio: { name: 'Ocio', icon: 'game-controller', color: '#A855F7' },
  salud: { name: 'Salud', icon: 'medkit', color: '#EC4899' },
  ropa: { name: 'Ropa', icon: 'shirt', color: '#F472B6' },
  tecnologia: { name: 'Tecnologia', icon: 'laptop', color: '#3B82F6' },
  otros: { name: 'Otros', icon: 'ellipsis-horizontal-circle', color: '#94A3B8' },
};

// Presupuesto general: limite mensual para el total de gastos (no es una categoria de gasto)
export const GENERAL_BUDGET_ID = 'general';

export const GENERAL_CATEGORY: Category = {
  id: GENERAL_BUDGET_ID,
  name: 'General',
  group: 'otros',
  icon: 'wallet-outline',
  color: '#0F766E',
};

export const isGeneralBudget = (b: { categoryId: string }): boolean => b.categoryId === GENERAL_BUDGET_ID;

// Gasto que cuenta para un presupuesto: el total del mes si es el general, o el de su categoria
export const budgetSpent = (
  categoryId: string,
  summary: { totalSpent: number; byCategory: Record<string, number> }
): number => (categoryId === GENERAL_BUDGET_ID ? summary.totalSpent : summary.byCategory[categoryId] ?? 0);

export const getCategoryById = (id: string): Category | undefined =>
  id === GENERAL_BUDGET_ID
    ? GENERAL_CATEGORY
    : CATEGORIES.find((c) => c.id === id) ?? INCOME_CATEGORIES.find((c) => c.id === id);

// ============================================================
// CATEGORIAS DE INGRESO (para el Libro de Cuentas)
// ============================================================

export const INCOME_CATEGORIES: Category[] = [
  {
    id: 'salario',
    name: 'Salario / Nomina',
    group: 'otros',
    icon: 'briefcase',
    color: '#22C55E',
    subcategories: [
      { id: 'salario_mensual', name: 'Nomina mensual', icon: 'briefcase-outline' },
      { id: 'extra', name: 'Paga extra', icon: 'gift-outline' },
      { id: 'bonus', name: 'Bonus / Prima', icon: 'star-outline' },
    ],
  },
  {
    id: 'freelance',
    name: 'Freelance / Autonomo',
    group: 'otros',
    icon: 'laptop',
    color: '#3B82F6',
    subcategories: [
      { id: 'proyecto', name: 'Proyecto', icon: 'code-slash-outline' },
      { id: 'consultoria', name: 'Consultoria', icon: 'people-outline' },
      { id: 'factura', name: 'Factura cliente', icon: 'document-text-outline' },
    ],
  },
  {
    id: 'alquiler_ingreso',
    name: 'Alquiler recibido',
    group: 'otros',
    icon: 'home',
    color: '#F59E0B',
    subcategories: [
      { id: 'alquiler_larga', name: 'Larga estancia', icon: 'home-outline' },
      { id: 'alquiler_vacacional', name: 'Vacacional (Airbnb)', icon: 'bed-outline' },
    ],
  },
  {
    id: 'inversiones',
    name: 'Inversiones',
    group: 'otros',
    icon: 'trending-up',
    color: '#8B5CF6',
    subcategories: [
      { id: 'dividendos', name: 'Dividendos', icon: 'pie-chart-outline' },
      { id: 'venta_acciones', name: 'Venta de acciones', icon: 'trending-up-outline' },
      { id: 'cripto', name: 'Criptomonedas', icon: 'logo-bitcoin' },
      { id: 'intereses', name: 'Intereses / Deposito', icon: 'cash-outline' },
    ],
  },
  {
    id: 'venta',
    name: 'Venta',
    group: 'otros',
    icon: 'pricetag',
    color: '#EF4444',
    subcategories: [
      { id: 'venta_objeto', name: 'Objeto / Segunda mano', icon: 'cube-outline' },
      { id: 'venta_coche', name: 'Vehiculo', icon: 'car-outline' },
    ],
  },
  {
    id: 'transferencia_in',
    name: 'Transferencia recibida',
    group: 'otros',
    icon: 'swap-horizontal',
    color: '#06B6D4',
  },
  {
    id: 'subsidio',
    name: 'Subsidio / Ayuda',
    group: 'otros',
    icon: 'shield-checkmark',
    color: '#10B981',
    subcategories: [
      { id: 'paro', name: 'Prestacion desempleo', icon: 'person-outline' },
      { id: 'beca', name: 'Beca', icon: 'school-outline' },
      { id: 'pension', name: 'Pension', icon: 'people-outline' },
    ],
  },
  {
    id: 'otro_ingreso',
    name: 'Otro ingreso',
    group: 'otros',
    icon: 'add-circle',
    color: '#94A3B8',
  },
];
