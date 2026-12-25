// Datos DE EJEMPLO (inventados) para el mockup. Precios ilustrativos.

const p = (id, nombre, cat, precio, emoji, extra = {}) => ({ id, nombre, cat, precio, emoji, activo: true, ...extra });

export const CATEGORIAS = ['Almacén', 'Lácteos', 'Panadería', 'Carnicería', 'Verdulería', 'Bebidas', 'Limpieza', 'Perfumería'];

export const CATALOGO = [
  p('leche', 'Leche entera 1 L', 'Lácteos', 1500, '🥛', { oferta: { precio: 1250, etiqueta: '2da al 70%' } }),
  p('yogur', 'Yogur bebible frutilla 1 L', 'Lácteos', 2600, '🍓'),
  p('manteca', 'Manteca 200 g', 'Lácteos', 2900, '🧈'),
  p('queso', 'Queso cremoso x kg', 'Lácteos', 9800, '🧀', { porKg: true }),
  p('dulce', 'Dulce de leche 400 g', 'Lácteos', 2700, '🍯', { oferta: { precio: 2150, etiqueta: '-20%' } }),
  p('huevos', 'Huevos x 12', 'Almacén', 3900, '🥚'),
  p('cafe', 'Café molido 500 g', 'Almacén', 8900, '☕', { oferta: { precio: 7400, etiqueta: '-17%' } }),
  p('te', 'Té en saquitos x 50', 'Almacén', 1900, '🍵'),
  p('azucar', 'Azúcar 1 kg', 'Almacén', 1400, '🧂'),
  p('yerba', 'Yerba mate 1 kg', 'Almacén', 5200, '🧉'),
  p('cereal', 'Copos de maíz 400 g', 'Almacén', 3600, '🥣'),
  p('fideos', 'Fideos tirabuzón 500 g', 'Almacén', 1300, '🍝', { oferta: { precio: 990, etiqueta: '3x2' } }),
  p('salsa', 'Puré de tomate 520 g', 'Almacén', 1100, '🥫'),
  p('arroz', 'Arroz largo fino 1 kg', 'Almacén', 1800, '🍚'),
  p('aceite', 'Aceite de girasol 1,5 L', 'Almacén', 3800, '🫗'),
  p('rallado', 'Queso rallado 150 g', 'Lácteos', 2400, '🧀'),
  p('galletitas', 'Galletitas dulces 300 g', 'Almacén', 1700, '🍪'),
  p('mermelada', 'Mermelada de durazno 390 g', 'Almacén', 2300, '🍑'),
  p('pan', 'Pan francés x kg', 'Panadería', 2800, '🥖', { porKg: true }),
  p('lactal', 'Pan lactal grande', 'Panadería', 3100, '🍞'),
  p('medialunas', 'Medialunas x 6', 'Panadería', 3300, '🥐'),
  p('asado', 'Asado de tira x kg', 'Carnicería', 11900, '🥩', { porKg: true, oferta: { precio: 9990, etiqueta: 'Finde' } }),
  p('chorizo', 'Chorizo parrillero x kg', 'Carnicería', 7800, '🌭', { porKg: true }),
  p('picada', 'Carne picada común x kg', 'Carnicería', 7200, '🍖', { porKg: true }),
  p('pollo', 'Pollo entero x kg', 'Carnicería', 3900, '🍗', { porKg: true, pieza: 2.2 }),
  p('carbon', 'Carbón 4 kg', 'Almacén', 4500, '🔥'),
  p('tomate', 'Tomate redondo x kg', 'Verdulería', 2200, '🍅', { porKg: true }),
  p('lechuga', 'Lechuga x unidad', 'Verdulería', 1200, '🥬'),
  p('papa', 'Papa x kg', 'Verdulería', 1100, '🥔', { porKg: true }),
  p('cebolla', 'Cebolla x kg', 'Verdulería', 1000, '🧅', { porKg: true }),
  p('banana', 'Banana x kg', 'Verdulería', 2100, '🍌', { porKg: true, oferta: { precio: 1690, etiqueta: '-20%' } }),
  p('limon', 'Limón x kg', 'Verdulería', 1800, '🍋', { porKg: true }),
  p('gaseosa', 'Gaseosa cola 2,25 L', 'Bebidas', 3400, '🥤'),
  p('agua', 'Agua sin gas 2 L', 'Bebidas', 1300, '💧'),
  p('vino', 'Vino tinto malbec 750 ml', 'Bebidas', 5600, '🍷'),
  p('cerveza', 'Cerveza rubia lata 473 ml', 'Bebidas', 1700, '🍺', { oferta: { precio: 1390, etiqueta: '6x5' } }),
  p('hielo', 'Hielo 2 kg', 'Bebidas', 1500, '🧊', { activo: false }),
  p('detergente', 'Detergente 750 ml', 'Limpieza', 2500, '🧴'),
  p('lavandina', 'Lavandina 1 L', 'Limpieza', 1200, '🫙'),
  p('esponja', 'Esponjas x 3', 'Limpieza', 1600, '🧽'),
  p('rollo', 'Rollo de cocina x 3', 'Limpieza', 2900, '🧻'),
  p('jabonropa', 'Jabón líquido ropa 3 L', 'Limpieza', 9500, '🫧', { oferta: { precio: 7900, etiqueta: '-17%' } }),
  p('papel', 'Papel higiénico x 4', 'Perfumería', 2600, '🧻'),
  p('shampoo', 'Shampoo 400 ml', 'Perfumería', 4300, '🧴'),
  p('pasta', 'Pasta dental 90 g', 'Perfumería', 2100, '🪥'),
];

// Costos DE EJEMPLO: margen típico por sector, con algunos productos de más margen
// (marca propia, panadería, fiambrería) para que el asistente tenga qué empujar.
const MARGEN_SECTOR = { 'Almacén': .24, 'Lácteos': .2, 'Panadería': .45, 'Carnicería': .27, 'Verdulería': .38, 'Bebidas': .3, 'Limpieza': .33, 'Perfumería': .36 };
const MARGEN_PRODUCTO = { leche: .12, azucar: .12, aceite: .15, yerba: .18, cafe: .34, mermelada: .4, queso: .42, rallado: .44, medialunas: .55, chorizo: .38, vino: .42, esponja: .5, galletitas: .35, cereal: .33, lechuga: .5, limon: .48 };
for (const p of CATALOGO) p.costo = Math.round(p.precio * (1 - (MARGEN_PRODUCTO[p.id] ?? MARGEN_SECTOR[p.cat])));

// Título de las sugerencias según el producto que las dispara.
export const MOMENTOS = [
  { titulo: 'Para tu desayuno', emoji: '☕', ids: ['leche', 'cafe', 'te', 'medialunas', 'manteca', 'mermelada', 'cereal', 'huevos', 'lactal', 'dulce'] },
  { titulo: 'Para el asado', emoji: '🔥', ids: ['asado', 'chorizo', 'carbon', 'vino'] },
  { titulo: 'Para la pasta', emoji: '🍝', ids: ['fideos', 'salsa', 'rallado', 'picada'] },
  { titulo: 'Para la limpieza', emoji: '🧽', ids: ['detergente', 'lavandina', 'esponja', 'jabonropa'] },
  { titulo: 'Para el mate', emoji: '🧉', ids: ['yerba', 'galletitas'] },
  { titulo: 'Para el pollo', emoji: '🍗', ids: ['pollo', 'papa'] },
];
export const momentoDe = id => MOMENTOS.find(m => m.ids.includes(id));

// Misiones de compra típicas: qué suele ir junto. Sirven sólo para inventar un historial creíble.
const MISIONES = [
  { peso: 30, base: ['leche'], prob: { cafe: .55, te: .3, huevos: .45, pan: .5, manteca: .4, azucar: .35, medialunas: .3, mermelada: .25, cereal: .25, dulce: .3, lactal: .25 } },
  { peso: 14, base: ['asado'], prob: { chorizo: .7, carbon: .65, pan: .55, vino: .5, gaseosa: .45, cerveza: .4, tomate: .4, lechuga: .45, hielo: .3, limon: .2 } },
  { peso: 16, base: ['fideos'], prob: { salsa: .75, rallado: .6, picada: .35, cebolla: .35, vino: .15, pan: .3 } },
  { peso: 12, base: ['detergente'], prob: { lavandina: .6, esponja: .55, rollo: .45, jabonropa: .35, papel: .3 } },
  { peso: 10, base: ['yerba'], prob: { azucar: .4, galletitas: .55, dulce: .2, medialunas: .2 } },
  { peso: 10, base: ['pollo'], prob: { papa: .6, cebolla: .4, limon: .3, arroz: .35, aceite: .3 } },
  { peso: 8, base: ['papel'], prob: { shampoo: .35, pasta: .45, jabonropa: .2, rollo: .3 } },
];

function rng(semilla) { // mulberry32
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generarHistorial(n, semilla = 1) {
  const r = rng(semilla);
  const ids = CATALOGO.map(x => x.id);
  const totalPeso = MISIONES.reduce((s, m) => s + m.peso, 0);
  const out = [];
  for (let i = 0; i < n; i++) {
    let x = r() * totalPeso, m = MISIONES[0];
    for (const mm of MISIONES) { x -= mm.peso; if (x <= 0) { m = mm; break; } }
    const items = new Set(m.base);
    for (const [id, pr] of Object.entries(m.prob)) if (r() < pr) items.add(id);
    const sueltos = Math.floor(r() * 3); // compras de paso
    for (let k = 0; k < sueltos; k++) items.add(ids[Math.floor(r() * ids.length)]);
    out.push({ items: [...items] });
  }
  return out;
}

// Kits de un toque: pensados para el turista que llega y no quiere perder tiempo.
export const KITS = [
  { id: 'llegada', emoji: '🧳', titulo: 'Primer día en Gesell', detalle: 'Lo que falta en la casa cuando llegás', ids: ['agua', 'cafe', 'leche', 'azucar', 'yerba', 'aceite', 'papel', 'rollo', 'detergente', 'esponja'] },
  { id: 'playa', emoji: '🏖️', titulo: 'Día de playa', detalle: 'Para la conservadora', ids: ['agua', 'gaseosa', 'galletitas', 'banana', 'hielo', 'cerveza'] },
  { id: 'desayuno', emoji: '☕', titulo: 'Desayuno', detalle: 'Para mañana temprano', ids: ['leche', 'cafe', 'medialunas', 'manteca', 'mermelada'] },
  { id: 'asado', emoji: '🔥', titulo: 'Asado', detalle: 'Para la noche', ids: ['asado', 'chorizo', 'carbon', 'pan', 'vino', 'lechuga', 'tomate'] },
];
