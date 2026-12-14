import { sampleRates, type Rates } from './planning';

export type CommercialSettings = {
  company: string; signature: string; terms: string; validity: number; horizon: number; rates: Rates;
};

export const defaults: CommercialSettings = {
  company: 'Cluster', signature: 'Equipo Cluster', terms: '', validity: 15, horizon: 1, rates: sampleRates,
};

export function addDays(day: string, days: number) {
  return new Date(Date.parse(day) + days * 86400000).toISOString().slice(0,10);
}

export type QuoteItem = { title: string; quantity: number; cents: number };
export type DocumentData = {
  company: string; customer: string; email: string; title: string; issued: string; expires: string;
  items: QuoteItem[]; discount: number; terms: string; scope: string;
};
export type Quote = {
  id: string; number: string; opportunity: string; state: string; revision: number; document: DocumentData;
};

export function totals(items: QuoteItem[], discount: number) {
  const subtotal = items.reduce((sum,item) => sum + item.quantity * item.cents,0);
  const reduction = Math.round(subtotal * discount / 100);
  return { subtotal, reduction, total: subtotal - reduction };
}

export function price(value: string) {
  const input = value.trim().replace(',','.');
  return /^\d{1,7}(\.\d{1,2})?$/.test(input) ? Math.round(Number(input)*100) : -1;
}

export function parseItems(data: FormData): QuoteItem[] | null {
  const titles = data.getAll('line');
  const quantities = data.getAll('qty');
  const prices = data.getAll('price');
  if (!titles.length || titles.length > 30 || quantities.length !== titles.length || prices.length !== titles.length) return null;
  const items = titles.map((line,i) => ({
    title: String(line).trim(), quantity: Number(quantities[i]), cents: price(String(prices[i])),
  }));
  if (items.some(line => !line.title || line.title.length > 160 || !Number.isInteger(line.quantity) ||
    line.quantity < 1 || line.quantity > 9999 || line.cents < 0)) return null;
  return items;
}

export const events: Record<string,string> = {
  nota:'Nota añadida', oportunidad:'Oportunidad creada', seguimiento:'Seguimiento actualizado', tarea:'Tarea creada',
  move:'Tarea reprogramada', finish:'Tarea completada', reopen:'Tarea reabierta',
  borrador:'Cotización guardada', emitida:'Cotización emitida', anulada:'Cotización anulada',
  resuelta:'Conversación resuelta', abierta:'Conversación reabierta', correo:'Respuesta por correo',
  ajustes:'Preferencias comerciales actualizadas',
};

export function channelLabel(channel: string | null) {
  const key = channel?.toLowerCase();
  return key === 'email' || key === 'correo' ? 'Correo' : key === 'whatsapp' ? 'WhatsApp' : key === 'sms' ? 'SMS' : channel || 'Otro';
}
