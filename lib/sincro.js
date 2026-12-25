// Qué viaja a la nube y cómo se aplica lo que llega. Lógica pura.
// Cada cambio es { s: sección, c: clave, v: valor } y v null significa borrado.
const LISTAS = { premios: 'id', redes: 'id', importados: 'id', pedidos: 'numero', ventasCaja: 'id', anulaciones: 'id' };
const MAPAS = ['cambios', 'tv', 'cajas'];
const UNICOS = ['config', 'equilibrio'];
const SOLO_SUMAN = ['pedidos', 'ventasCaja', 'anulaciones']; // recortar la copia local no borra el registro
const ARRIBA = ['pedidos', 'redes'];
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const propio = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined);

export function diferencias(antes, despues) {
  const ops = [];
  const comparar = (s, a, b) => {
    for (const c of Object.keys(b)) if (!igual(propio(a, c), b[c])) ops.push({ s, c, v: b[c] });
    if (!SOLO_SUMAN.includes(s)) for (const c of Object.keys(a)) if (!Object.hasOwn(b, c)) ops.push({ s, c, v: null });
  };
  for (const [s, k] of Object.entries(LISTAS)) {
    const mapa = e => Object.fromEntries((e[s] || []).map(x => [String(x[k]), x]));
    comparar(s, mapa(antes), mapa(despues));
  }
  for (const s of MAPAS) comparar(s, antes[s] || {}, despues[s] || {});
  for (const s of UNICOS) if (!igual(antes[s], despues[s])) ops.push({ s, c: '', v: despues[s] });
  return ops;
}

/** pendientes: claves "sección/clave" que este equipo cambió y todavía no subió; no se pisan. */
export function aplicar(estado, items, pendientes = new Set()) {
  const e = { ...estado };
  for (const { s, c, v } of items) {
    if (pendientes.has(`${s}/${c}`) || c === '__proto__') continue;
    if (UNICOS.includes(s)) { if (v !== null) e[s] = v; }
    else if (MAPAS.includes(s)) {
      e[s] = { ...e[s] };
      if (v === null) delete e[s][c]; else e[s][c] = v;
    } else if (Object.hasOwn(LISTAS, s)) {
      const lista = [...(e[s] || [])], i = lista.findIndex(x => String(x[LISTAS[s]]) === c);
      if (v === null) { if (i >= 0) lista.splice(i, 1); }
      else if (i >= 0) lista[i] = v;
      else if (ARRIBA.includes(s)) lista.unshift(v);
      else lista.push(v);
      if (s === 'pedidos') lista.sort((a, b) => b.numero - a.numero);
      e[s] = lista;
    }
  }
  return e;
}

// Cola de lo que falta subir: { "sección/clave": { s, c, v, n } }. n crece siempre: dice si cambió mientras viajaba.
export function encolar(cola, ops) {
  const q = { ...cola };
  let n = Math.max(0, ...Object.values(q).map(x => x.n));
  for (const o of ops) q[`${o.s}/${o.c}`] = { ...o, n: ++n };
  return q;
}
export const tanda = (cola, max) => Object.values(cola).sort((a, b) => a.n - b.n).slice(0, max);
export const confirmar = (cola, lote) => Object.fromEntries(Object.entries(cola).filter(([k, x]) => !lote.some(l => `${l.s}/${l.c}` === k && l.n === x.n)));

const RECHAZOS = [400, 403, 413]; // con { error } propio: el servidor entendió y dijo que no
/** Sube la cola en tandas. Sólo sale de la cola lo que el servidor confirmó o rechazó con motivo; lo demás es un corte y lanza error.
 *  enviar(ops) → { status, j }; apartar(op, motivo) guarda lo rechazado: nunca se tira. */
export async function subirCola({ leer, guardar, enviar, apartar }) {
  const limpio = l => l.map(({ s, c, v }) => ({ s, c, v }));
  for (let lote; (lote = tanda(leer(), 100)).length;) {
    const probar = async parte => {
      const { status, j } = await enviar(limpio(parte));
      if (status === 200 && j?.ok === true) { guardar(confirmar(leer(), parte)); return; }
      if (!RECHAZOS.includes(status) || !j?.error) throw Object.assign(new Error('sin confirmar'), { status });
      if (parte.length > 1) { for (const x of parte) await probar([x]); return; }
      apartar(limpio(parte)[0], j.error);
      guardar(confirmar(leer(), parte));
    };
    await probar(lote);
  }
}

/** Tope de la copia local. La base guarda todo; el equipo, lo reciente. */
export function recortar(estado, ahoraMs) {
  const limite = new Date(ahoraMs - 90 * 864e5).toISOString().slice(0, 10), e = { ...estado };
  for (const [s, n] of [['ventasCaja', 2000], ['anulaciones', 2000]]) if (e[s]?.length > n) e[s] = e[s].slice(-n);
  if (e.pedidos) e.pedidos = e.pedidos.filter(p => !p.dia || p.dia >= limite);
  return e;
}
