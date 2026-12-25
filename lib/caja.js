// Caja (POS): entrada del lector, ticket, cobro y cierre. Lógica pura. No factura.
import { calcularPremio } from './premios.js';
import { cobro } from './config.js';
import { pesos } from './pedido.js';

export const MEDIOS = { efectivo: 'Efectivo', debito: 'Débito', credito: 'Crédito', qr: 'QR', transferencia: 'Transferencia' };

const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const redondear = n => Math.round(n * 1000) / 1000;

/** "3*lavandina" o "0,750*queso" → cantidad y producto. Sin cantidad, `cant` es null. */
export function leerEntrada(texto) {
  const t = String(texto).trim();
  if (!t) return null;
  const x = t.match(/^(\d{1,3}(?:[.,]\d{1,3})?)\s*\*\s*(.+)$/);
  if (!x) return { cant: null, clave: t };
  const cant = Number(x[1].replace(',', '.'));
  return cant > 0 ? { cant, clave: x[2].trim() } : { error: 'La cantidad tiene que ser mayor a cero.' };
}

/** Lo que se tipea al pagar. "1.500" o "1500,50" → número; vacío → 0; si no es un monto (un código escaneado) → null. */
export function leerMonto(texto) {
  const t = String(texto).replace(/[$\s.]/g, '');
  if (!t) return 0;
  return /^\d{1,8}(,\d{1,2})?$/.test(t) ? Number(t.replace(',', '.')) : null;
}

/** Nombre sin la medida del final: "Lavandina 1 L" → "Lavandina". */
export const corto = p => p.nombre.replace(/\s+(x\s+(\d+([.,]\d+)?(\s*\p{L}{1,3})?|kg|unidad)|\d+([.,]\d+)?\s*(l|lt|ml|cc|g|gr|kg|m))$/iu, '');

/** Códigos de barras DE EJEMPLO para lo que no trae el del sistema. */
export function conCodigos(catalogo) {
  return catalogo.map((p, i) => {
    if (p.codigo) return p;
    const base = '779000000' + String(i + 1).padStart(3, '0');
    const s = [...base].reduce((t, d, k) => t + Number(d) * (k % 2 ? 3 : 1), 0);
    return { ...p, codigo: base + (10 - s % 10) % 10 };
  });
}

export function buscar(catalogo, clave, max = 30) {
  const exacto = catalogo.find(p => String(p.codigo) === clave);
  if (exacto) return [exacto];
  const palabras = norm(clave).split(/\s+/).filter(Boolean);
  if (!palabras.length) return [];
  const empieza = p => palabras.every(w => (' ' + norm(p.nombre)).includes(' ' + w));
  return catalogo.filter(p => { const n = norm(p.nombre); return palabras.every(w => n.includes(w)); })
    .sort((a, b) => empieza(b) - empieza(a)).slice(0, max);
}

export function agregar(lineas, id, cant = 1) {
  return lineas.some(l => l.id === id)
    ? lineas.map(l => (l.id === id ? { id, cant: redondear(l.cant + cant) } : l))
    : [...lineas, { id, cant }];
}

/** Saca `cant` unidades; sin cantidad, el renglón entero. */
export function quitar(lineas, id, cant = Infinity) {
  return lineas.map(l => (l.id === id ? { id, cant: redondear(l.cant - cant) } : l)).filter(l => l.cant > 0);
}

/** Primero el premio y después el descuento por efectivo. Devuelve la venta o { error }. */
export function cerrarVenta({ lineas, cat, premios, medio, recibido = 0, pctEfectivo = 0, mostrado, hoy }) {
  if (!lineas.length) return { error: 'El ticket está vacío.' };
  const r = calcularPremio(lineas, cat, premios, hoy ? { hoy } : {});
  const c = cobro(r.total, medio, pctEfectivo);
  if (mostrado !== undefined && mostrado !== c.total) return { error: `El total cambió a ${pesos(c.total)}. Revisalo y volvé a confirmar.`, total: c.total };
  if (medio === 'efectivo' && (recibido === null || recibido > c.total + 200000)) return { error: 'Revisá el monto: no parece lo que entregó el cliente.', total: c.total };
  if (medio === 'efectivo' && recibido < c.total) return { error: `Faltan ${pesos(c.total - recibido)}.`, total: c.total };
  return { lineas, medio, subtotal: r.subtotal, premio: r.premio, descuentoEfectivo: c.descuento, total: c.total, recibido: medio === 'efectivo' ? recibido : c.total, vuelto: medio === 'efectivo' ? Math.floor(recibido - c.total) : 0 };
}

/**
 * Qué premio mostrar en la pantalla del cliente.
 * ganado: ya está descontado · elegir: llegó y todavía no lo tomó · falta: cuánto queda. null si no hay ninguno en camino.
 */
export function metaPremio(r, reglas) {
  if (r.premio) return { estado: 'ganado', id: r.premio.id, cant: r.premio.cant, pct: r.premio.pct, descuento: r.premio.descuento, avance: 1 };
  const a = r.avisos[0];
  if (!a) return null;
  const donde = a.medir === 'grupo' ? a.nombre : '';
  if (!a.falta) return { estado: 'elegir', id: a.ids[0], ids: a.ids, pct: a.pct, avance: 1 };
  const desde = reglas.find(x => x.id === a.regla).escalas.find(e => e.pct === a.pct).desde;
  return { estado: 'falta', id: a.ids[0], ids: a.ids, pct: a.pct, falta: a.falta, donde, desde, avance: (desde - a.falta) / desde };
}

export function resumenCaja(ventas, anulaciones, caja, dia) {
  const esta = x => x.caja === caja && (!dia || x.dia === dia);
  const v = ventas.filter(esta), a = anulaciones.filter(esta);
  const suma = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
  const medios = {};
  for (const x of v) medios[x.medio] = (medios[x.medio] || 0) + x.total;
  const conPremio = v.filter(x => x.premio);
  const total = suma(v, x => x.total);
  return {
    tickets: v.length, total, promedio: v.length ? Math.round(total / v.length) : 0, medios,
    premios: { cantidad: conPremio.length, monto: suma(conPremio, x => x.premio.descuento) },
    anulaciones: { cantidad: a.length, monto: suma(a, x => x.monto) },
  };
}

/** Con cuánto suele pagar: justo, y redondeado a los billetes de 1.000, 2.000, 10.000 y 20.000. */
export const billetes = total => [...new Set([total, ...[1000, 2000, 10000, 20000].map(b => Math.ceil(total / b) * b)])].sort((a, b) => a - b);
