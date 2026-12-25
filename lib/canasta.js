// Análisis de canasta (reglas de asociación "si lleva A, también lleva B").
// Lógica pura, sin DOM: la usan la tienda, el panel y los tests.

/**
 * @param {{items:string[]}[]} pedidos historial de pedidos
 * @param {{minVeces?:number}} opciones minVeces: cuántas veces mínimo tiene que aparecer el par
 * @returns {{si:string, entonces:string, veces:number, soporte:number, confianza:number, lift:number}[]}
 */
export function reglas(pedidos, { minVeces = 3 } = {}) {
  const n = pedidos.length;
  if (!n) return [];
  const solo = new Map();
  const pares = new Map();
  for (const p of pedidos) {
    const items = [...new Set(p.items)];
    for (const a of items) {
      solo.set(a, (solo.get(a) || 0) + 1);
      for (const b of items) {
        if (a === b) continue;
        const k = a + '\u0000' + b;
        pares.set(k, (pares.get(k) || 0) + 1);
      }
    }
  }
  const out = [];
  for (const [k, veces] of pares) {
    if (veces < minVeces) continue;
    const [si, entonces] = k.split('\u0000');
    const confianza = veces / solo.get(si);
    const lift = confianza / (solo.get(entonces) / n);
    out.push({ si, entonces, veces, soporte: veces / n, confianza, lift });
  }
  return out.sort((x, y) => y.lift * y.confianza - x.lift * x.confianza);
}

/**
 * Qué proponerle al cliente según lo que ya tiene en el carrito.
 * @param {string[]} carrito ids en el carrito
 * @param {ReturnType<typeof reglas>} rs reglas aprendidas
 * @param {{max?:number, activo?:(id:string)=>boolean}} opciones
 * @returns {{id:string, porque:string, confianza:number, lift:number}[]}
 */
export function sugerir(carrito, rs, { max = 4, activo = () => true } = {}) {
  const tiene = new Set(carrito);
  const mejor = new Map();
  for (const r of rs) {
    if (!tiene.has(r.si) || tiene.has(r.entonces) || r.lift <= 1 || !activo(r.entonces)) continue;
    const puntaje = r.confianza * r.lift;
    const prev = mejor.get(r.entonces);
    if (!prev || puntaje > prev.puntaje) {
      mejor.set(r.entonces, { id: r.entonces, porque: r.si, confianza: r.confianza, lift: r.lift, puntaje });
    }
  }
  return [...mejor.values()]
    .sort((a, b) => b.puntaje - a.puntaje)
    .slice(0, max)
    .map(({ puntaje, ...s }) => s);
}
