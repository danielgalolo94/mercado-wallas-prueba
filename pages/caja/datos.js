// Estado de cada caja. Se relee del almacenamiento en cada operación: dos pestañas no se pisan.
import { leer, cambiar, catalogo, porId } from '../../ui/estado.js';
import { conCodigos } from '../../lib/caja.js';
export { corto } from '../../lib/caja.js';
import { calcularPremio, PREMIOS_EJEMPLO } from '../../lib/premios.js';

export const VACIA = { lineas: [], fase: 'venta', ultimo: null, espera: null, cierre: null };

export function situacion(nro, e = leer()) {
  const cat = conCodigos(catalogo(e));
  const mapa = porId(cat);
  const caja = { ...VACIA, ...(e.cajas?.[nro]) };
  caja.lineas = caja.lineas.filter(l => mapa[l.id]);
  const premios = e.premios || PREMIOS_EJEMPLO;
  return { e, cat, mapa, caja, premios, pct: Number(e.config.descuentoEfectivo) || 0, ticket: calcularPremio(caja.lineas, mapa, premios) };
}

/** fn recibe la caja recién leída y devuelve sólo lo que cambia. */
export function actualizar(nro, fn, extra) {
  cambiar(e => {
    const caja = { ...VACIA, ...(e.cajas?.[nro]) };
    e.cajas = { ...e.cajas, [nro]: { ...caja, ...fn(caja) } };
    extra?.(e);
  });
}

export const dia = () => new Date().toLocaleDateString('sv');
export const hora = () => new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
export const cantidad = (p, cant) => (p.porKg ? cant.toLocaleString('es-AR', { minimumFractionDigits: 3 }) + ' kg' : String(Number(cant)));
export const beneficio = pct => (pct === 100 ? 'gratis' : `con ${pct} % de descuento`);
/** "Lavandina", "2 × Lavandina" o "1,500 kg de Queso cremoso". */
export const conCantidad = (p, cant, nombre) => (p.porKg ? `${cantidad(p, cant)} de ${nombre}` : cant > 1 ? `${cant} × ${nombre}` : nombre);
