// Rentabilidad: sugerir lo que se vende Y lo que deja ganancia, y aprender solo qué acepta la gente.
import { precioFinal } from './pedido.js';

/** Ganancia por unidad con el precio de hoy (si no hay costo cargado, 0: no se inventa). */
export function margen(p) {
  if (!p || !(p.costo > 0)) return 0;
  return precioFinal(p) - p.costo;
}

/**
 * Ordena sugerencias mezclando "lo que más se lleva" con "lo que más deja".
 * @param {{id:string, confianza:number, lift:number}[]} sug
 * @param {Record<string, object>} cat catálogo por id
 * @param {{equilibrio?:number}} op 0 = sólo ventas, 1 = sólo ganancia
 */
export function ordenarRentable(sug, cat, { equilibrio = 0.5 } = {}) {
  const filas = sug.filter(s => cat[s.id]).map(s => ({
    ...s,
    venta: s.confianza * s.lift,
    gananciaEsperada: s.confianza * Math.max(0, margen(cat[s.id])),
  }));
  const maxV = Math.max(1e-9, ...filas.map(f => f.venta));
  const maxG = Math.max(1e-9, ...filas.map(f => f.gananciaEsperada));
  return filas
    .map(f => ({ ...f, puntaje: (1 - equilibrio) * (f.venta / maxV) + equilibrio * (f.gananciaEsperada / maxG) }))
    .sort((a, b) => b.puntaje - a.puntaje);
}

/** Anota si una sugerencia mostrada fue aceptada. Devuelve un objeto nuevo. */
export function registrar(stats, id, aceptada) {
  const prev = stats[id] || { mostradas: 0, aceptadas: 0 };
  return { ...stats, [id]: { mostradas: prev.mostradas + 1, aceptadas: prev.aceptadas + (aceptada ? 1 : 0) } };
}

export function tasaAceptacion(stats, id) {
  const s = stats[id] || { mostradas: 0, aceptadas: 0 };
  return (1 + s.aceptadas) / (2 + s.mostradas);
}

/**
 * Elige qué mostrar con muestreo de Thompson: lo que la gente acepta sube,
 * y lo poco probado igual aparece a veces para seguir aprendiendo.
 */
export function elegirConAprendizaje(sug, cat, stats, { equilibrio = 0.5, rng = Math.random, max = 4 } = {}) {
  return ordenarRentable(sug, cat, { equilibrio })
    .map(f => {
      const s = stats[f.id] || { mostradas: 0, aceptadas: 0 };
      const muestra = beta(1 + s.aceptadas, 1 + s.mostradas - s.aceptadas, rng);
      return { ...f, tasa: tasaAceptacion(stats, f.id), sorteo: (0.2 + f.puntaje) * muestra };
    })
    .sort((a, b) => b.sorteo - a.sorteo)
    .slice(0, max);
}

/** Modo automático de la TV: lo que más ganancia total trae (margen × cuántos lo compran). */
export function destacadosTV(catalogo, popularidad, n = 8) {
  return catalogo
    .filter(p => p.activo && margen(p) > 0)
    .map(p => ({ p, v: margen(p) * (popularidad[p.id] || 0) }))
    .filter(x => x.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, n)
    .map(x => x.p);
}

// --- muestreo Beta (Marsaglia-Tsang) ---
function normal(rng) {
  const u = Math.max(rng(), 1e-12), v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function gamma(k, rng) {
  if (k < 1) return gamma(k + 1, rng) * Math.pow(Math.max(rng(), 1e-12), 1 / k);
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x, v;
    do { x = normal(rng); v = 1 + c * x; } while (v <= 0);
    v = v * v * v;
    const u = rng();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(Math.max(u, 1e-12)) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}
function beta(a, b, rng) {
  const x = gamma(a, rng), y = gamma(b, rng);
  return x / (x + y);
}
