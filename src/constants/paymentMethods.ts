import { PaymentMethod } from '../types';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  tarjeta: 'Tarjeta',
  transferencia: 'Transferencia',
  efectivo: 'Efectivo',
  bizum: 'Bizum',
  otro: 'Otro',
};

// Etiqueta legible de un metodo de pago (si no se conoce, devuelve el id)
export function paymentMethodLabel(method: string): string {
  return PAYMENT_METHOD_LABELS[method as PaymentMethod] ?? method;
}
