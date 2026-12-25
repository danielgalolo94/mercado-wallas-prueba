// Qué se mide y qué no. Lógica pura: a Google sólo viaja lo que está en esta lista, nunca nombre, teléfono ni dirección.
import { precioFinal, celularWA } from './pedido.js';

const PERMITIDOS = ['seccion', 'pagina', 'value', 'currency', 'transaction_id', 'items', 'medio', 'productos', 'bonus', 'pct', 'entrega'];
const DE_ITEM = ['item_id', 'item_name', 'item_category', 'price', 'quantity'];
const elegir = (o, claves) => Object.fromEntries(claves.filter(k => o[k] !== undefined && !(typeof o[k] === 'string' && /\d[\d\s().-]{6,}\d/.test(o[k]))).map(k => [k, o[k]]));

export function limpiarEvento(datos = {}) {
  const r = elegir(datos, PERMITIDOS);
  if (r.items) r.items = r.items.map(i => elegir(i, DE_ITEM));
  return r;
}

export const itemsGA = (lineas, mapa) => lineas.filter(l => mapa[l.id]).map(l => {
  const p = mapa[l.id], precio = precioFinal(p);
  return { item_id: p.id, item_name: p.nombre, item_category: p.cat, price: p.porKg ? Math.round(precio * l.cant) : precio, quantity: p.porKg ? 1 : l.cant };
});

/** Clientes que aceptaron recibir ofertas del súper. Vale la respuesta de su último pedido; las pruebas no cuentan. */
export function contactosParaOfertas(pedidos) {
  const m = new Map();
  for (const p of [...pedidos].sort((a, b) => a.numero - b.numero)) {
    const celular = celularWA(p.celular);
    if (!celular || p.prueba) continue;
    m.set(celular, { nombre: p.nombre, celular, pedidos: (m.get(celular)?.pedidos || 0) + 1, acepta: p.promos === true });
  }
  return [...m.values()].filter(c => c.acepta).map(({ acepta, ...c }) => c);
}
