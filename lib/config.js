import { HORARIO_WALLAS, textoHorario } from './horario.js';

// Configuración del comercio (como en Luna Roja): WhatsApp de pedidos, reclamos, alias y descuento en efectivo. Lógica pura.

const WHATSAPP_VIEJO = '+54 9 2255 00-0000';
/** Datos de ejemplo, salvo el WhatsApp: mientras se prueba, los pedidos le llegan a Daniel (lo pidió el 25/12/2026). */
export const CONFIG_EJEMPLO = {
  whatsapp: '+54 9 11 4536-7458',
  reclamos: '2255 00-0001',
  alias: 'wallas.ejemplo',
  titular: 'Mercado Wallas (ejemplo)',
  descuentoEfectivo: 10,
  turnos: HORARIO_WALLAS,
  horario: textoHorario(HORARIO_WALLAS),
};

/** Los navegadores que ya abrieron la demo tienen guardado el número de ejemplo: se cambia; uno cargado a mano se respeta. */
export const sinNumeroViejo = c => (c.whatsapp === WHATSAPP_VIEJO ? { ...c, whatsapp: CONFIG_EJEMPLO.whatsapp } : c);

const digitos = s => String(s || '').replace(/\D/g, '');

export function validarConfig(c) {
  const e = [];
  if (digitos(c.whatsapp).length < 10) e.push({ campo: 'whatsapp', error: 'Cargá el número completo, con característica (ej.: +54 9 2255 …).' });
  if (c.reclamos && digitos(c.reclamos).length < 8) e.push({ campo: 'reclamos', error: 'El teléfono de reclamos está incompleto.' });
  if (c.alias && !/^[a-z0-9.-]{6,20}$/i.test(c.alias)) e.push({ campo: 'alias', error: 'El alias va de 6 a 20 letras, números, puntos o guiones, sin espacios.' });
  const d = Number(c.descuentoEfectivo);
  if (!Number.isInteger(d) || d < 0 || d > 30) e.push({ campo: 'descuentoEfectivo', error: 'El descuento va de 0 a 30 %.' });
  const t = c.turnos ? [...(c.turnos.semana || []), null, ...(c.turnos.domingo || [])] : [];
  let previo = null, mal = false;
  for (const x of t) {
    if (!x) { previo = null; continue; }
    const [a, b] = x;
    if (!(a >= 0 && b <= 24 && b > a) || (previo && a < previo[1])) mal = true;
    previo = x;
  }
  if (mal) e.push({ campo: 'turnos', error: 'Revisá los horarios: cada turno cierra después de abrir y la tarde empieza después de la mañana.' });
  return e;
}

/** El descuento sólo se aplica pagando en efectivo. */
export function cobro(subtotal, pago, pct = 0) {
  const descuento = pago === 'efectivo' && pct > 0 ? Math.round(subtotal * pct / 100) : 0;
  return { subtotal, descuento, total: subtotal - descuento };
}

/** Contacto de DG Soluciones IT para pedir servicios: no cambia aunque el súper ponga su propio WhatsApp. */
export const WA_DG = '+54 9 11 4536-7458';
