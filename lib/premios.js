// Premios por compra: el dueño define grupo, montos y productos de obsequio; la caja recalcula sola. Lógica pura.
import { precioFinal } from './pedido.js';
import { margen } from './rentabilidad.js';

/** Reglas DE EJEMPLO. `activan` vacío = cualquier compra. `pct` 100 = gratis. */
export const PREMIOS_EJEMPLO = [
  { id: 'limpieza', nombre: 'Compra de limpieza', activa: true, activan: ['detergente', 'lavandina', 'esponja', 'rollo', 'jabonropa'], medir: 'ticket', escalas: [{ desde: 30000, pct: 100 }], pool: ['lavandina'], unidades: 1 },
  { id: 'desayuno', nombre: 'Compra de desayuno', activa: true, activan: ['cafe', 'te', 'medialunas', 'manteca', 'mermelada', 'cereal', 'huevos', 'lactal', 'dulce', 'queso'], medir: 'ticket', escalas: [{ desde: 30000, pct: 50 }, { desde: 50000, pct: 100 }], pool: ['leche'], unidades: 1 },
];

const vigente = (r, hoy) => r.activa && (!r.desde || hoy >= r.desde) && (!r.hasta || hoy <= r.hasta);
const enOrden = r => [...r.escalas].sort((a, b) => a.desde - b.desde);

/** Lo gastado que cuenta para la regla, sin las unidades premiadas de `id`. null si no hay compra del grupo. */
function base(lineas, cat, r, id, premiadas) {
  const delGrupo = x => !r.activan.length || r.activan.includes(x);
  let monto = 0, hayGrupo = false;
  for (const l of lineas) {
    const cant = l.cant - (l.id === id ? premiadas : 0);
    if (!cat[l.id] || cant <= 0) continue;
    if (delGrupo(l.id)) hayGrupo = true;
    if (r.medir !== 'grupo' || delGrupo(l.id)) monto += precioFinal(cat[l.id]) * cant;
  }
  return hayGrupo ? monto : null;
}

/**
 * Recalcula el ticket completo. Se llama cada vez que se agrega o se saca un producto.
 * Aplica un solo premio por ticket: el que más le descuenta al cliente.
 * @returns {{subtotal:number,total:number,premio:object|null,avisos:object[],ganancia:number}}
 */
export function calcularPremio(lineas, cat, reglas, { hoy = new Date().toLocaleDateString('sv') } = {}) {
  let subtotal = 0, ganancia = 0;
  for (const l of lineas) if (cat[l.id]) { subtotal += precioFinal(cat[l.id]) * l.cant; ganancia += margen(cat[l.id]) * l.cant; }
  let premio = null;
  const avisos = [];
  for (const r of reglas.filter(x => vigente(x, hoy))) {
    const pool = r.pool.filter(id => cat[id]?.activo);
    if (!pool.length) continue;
    const llevados = pool.filter(id => lineas.some(l => l.id === id && l.cant > 0));
    const escalas = enOrden(r);
    let mejorBase = null;
    for (const id of llevados.length ? llevados : [null]) {
      const cant = id ? Math.min(r.unidades, lineas.filter(l => l.id === id).reduce((s, l) => s + l.cant, 0)) : 0;
      const monto = base(lineas, cat, r, id, cant);
      if (monto === null) continue;
      mejorBase = Math.max(mejorBase ?? 0, monto);
      const e = escalas.filter(x => monto >= x.desde).at(-1);
      if (!e || !id) continue;
      const descuento = Math.round(precioFinal(cat[id]) * cant * e.pct / 100);
      if (descuento > (premio?.descuento ?? 0)) premio = { regla: r.id, nombre: r.nombre, id, cant, pct: e.pct, descuento };
    }
    if (mejorBase === null) continue;
    const alcanzada = escalas.filter(x => mejorBase >= x.desde).at(-1);
    const siguiente = escalas.find(x => mejorBase < x.desde);
    if (alcanzada && !llevados.length) avisos.push({ regla: r.id, falta: 0, ids: pool, pct: alcanzada.pct });
    else if (siguiente) avisos.push({ regla: r.id, falta: siguiente.desde - mejorBase, ids: llevados.length ? llevados : pool, pct: siguiente.pct });
  }
  avisos.sort((a, b) => a.falta - b.falta);
  const descuento = premio?.descuento ?? 0;
  return { subtotal, total: subtotal - descuento, premio, avisos, ganancia: ganancia - descuento };
}

/** Qué arriesga el dueño: el descuento más grande y la venta EXTRA que hace falta para recuperarlo. */
export function costoRegla(r, cat) {
  const pct = Math.max(0, ...r.escalas.map(e => e.pct));
  const pool = r.pool.map(id => cat[id]).filter(Boolean);
  const maximo = Math.max(0, ...pool.map(p => Math.round(precioFinal(p) * r.unidades * pct / 100)));
  const base = (r.activan.length ? r.activan.map(id => cat[id]) : Object.values(cat)).filter(p => p?.costo > 0);
  const venta = base.reduce((s, p) => s + precioFinal(p), 0);
  const m = venta ? base.reduce((s, p) => s + margen(p), 0) / venta : 0;
  return { maximo, ventaExtra: m > 0 ? Math.round(maximo / m) : null, bajoCosto: pool.some(p => p.costo > 0 && precioFinal(p) * (1 - pct / 100) < p.costo) };
}

export function validarRegla(r) {
  const e = [];
  if (!r.nombre?.trim()) e.push({ campo: 'nombre', error: 'Ponele un nombre a la promo.' });
  if (!r.pool?.length) e.push({ campo: 'pool', error: 'Elegí al menos un producto de obsequio.' });
  const es = r.escalas?.length ? enOrden(r) : [];
  if (!es.length || es.some(x => !(x.desde > 0) || !(x.pct > 0 && x.pct <= 100))) e.push({ campo: 'escalas', error: 'Cada monto tiene que ser mayor a cero, con un descuento de 1 a 100 %.' });
  else if (es.some((x, i) => i && (x.desde === es[i - 1].desde || x.pct <= es[i - 1].pct))) e.push({ campo: 'escalas', error: 'A mayor compra, el descuento tiene que ser mayor.' });
  if (!(r.unidades >= 1)) e.push({ campo: 'unidades', error: 'Tiene que ser 1 o más.' });
  if (r.desde && r.hasta && r.hasta < r.desde) e.push({ campo: 'hasta', error: 'Termina antes de empezar.' });
  return e;
}
