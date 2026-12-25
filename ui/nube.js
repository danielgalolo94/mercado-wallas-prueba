// Conexión con la nube: sube lo pendiente y trae lo que cambió en otros equipos. Sin internet, se sigue con la copia local.
import { NUBE } from './modo.js';
import { aplicar, encolar, tanda, subirCola, recortar } from '../lib/sincro.js';

const COLA = 'wallace-cola', MARCA = 'wallace-nube2', SUBIDAS = 'wallace-subidas', APARTADOS = 'wallace-apartados', COPIA = 'wallace-demo-v1';
const pagina = /\/(panel|caja|cliente|tv)(\.html)?\/?$/.exec(location.pathname)?.[1] || 'tienda';
const DEL_LOCAL = ['panel', 'caja', 'cliente'].includes(pagina);
const CADA = { panel: 5000, caja: 10000, cliente: 6000, tv: 20000, tienda: 60000 }[pagina];
const json = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const cola = () => json(COLA, {});
let deps, reloj, subiendo = false, trayendo = false, cortada = false, otraPestana = false;

export function borrarCopia() { for (const k of [COPIA, COLA, MARCA]) localStorage.removeItem(k); }
export async function salir() {
  if (Object.keys(cola()).length) return false; // hay cosas sin subir: no se pierden
  await fetch('/api/salir', { method: 'POST' });
  borrarCopia(); location.href = '/entrar';
  return true;
}
const irAEntrar = () => { location.href = `/entrar?ir=${pagina}${encodeURIComponent(location.search)}`; };

function cartel() {
  if (!DEL_LOCAL || pagina === 'cliente') return;
  let c = document.getElementById('estadoNube');
  if (!c) { c = Object.assign(document.createElement('p'), { id: 'estadoNube', className: 'estado-nube' }); c.setAttribute('role', 'status'); document.body.append(c); }
  const n = Object.keys(cola()).length;
  const mal = Object.keys(json(APARTADOS, {})).length;
  c.hidden = !cortada && !mal;
  if (!cortada && mal) { c.textContent = `${mal} ${mal === 1 ? 'cambio no se pudo guardar' : 'cambios no se pudieron guardar'} con esta clave. Avisale al encargado.`; return; }
  c.textContent = `Sin conexión. Podés seguir trabajando${n ? `: ${n} ${n === 1 ? 'cambio' : 'cambios'} por subir` : ''}.`;
}

export function subir(ops) {
  if (!DEL_LOCAL || !ops.length) return;
  localStorage.setItem(COLA, JSON.stringify(encolar(cola(), ops)));
  // El ticket en curso espera un poco y viaja una vez con varios productos; una venta sale enseguida.
  clearTimeout(reloj); reloj = setTimeout(vaciar, ops.every(o => o.s === 'cajas') ? 1500 : 400);
  cartel();
}

async function vaciar() {
  if (!DEL_LOCAL || subiendo) return;
  subiendo = true;
  try {
    const turno = () => subirCola({ // una pestaña por vez
      leer: cola,
      guardar: q => { localStorage.setItem(COLA, JSON.stringify(q)); localStorage.setItem(SUBIDAS, String(Number(localStorage.getItem(SUBIDAS)) + 1)); },
      apartar: (o, motivo) => localStorage.setItem(APARTADOS, JSON.stringify({ ...json(APARTADOS, {}), [`${o.s}/${o.c}`]: { ...o, motivo } })),
      enviar: async ops => {
        const r = await fetch('/api/estado', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ops }) });
        return { status: r.status, j: await r.json().catch(() => null) };
      },
    });
    await (navigator.locks ? navigator.locks.request('wallas-cola', turno) : turno());
    cortada = false;
  } catch (e) { cortada = true; if (e.status === 401) irAEntrar(); } finally { subiendo = false; cartel(); }
}

async function traer() {
  if (trayendo) return;
  trayendo = true;
  try {
    const m = json(MARCA, { rol: '', version: 0 }), subidas = localStorage.getItem(SUBIDAS);
    const pedir = async desde => (await fetch('/api/estado?desde=' + desde, { cache: 'no-store' })).json();
    let r = await pedir(m.version);
    if (DEL_LOCAL && r.rol === 'publico') return irAEntrar();
    const otro = r.rol !== m.rol;
    if (otro || r.version < m.version) r = await pedir(0); // otra clave u otra base: se trae todo
    if (!Array.isArray(r.items)) throw new Error('respuesta');
    // Si mientras tanto subió algo, esta respuesta puede ser anterior y pisaría lo nuevo: se descarta y se pide en la próxima vuelta.
    if (subidas !== localStorage.getItem(SUBIDAS)) return;
    if (otro) {
      localStorage.removeItem(COPIA); // no quedan datos que la clave nueva no puede ver
      if (DEL_LOCAL) { const q = Object.values(json(APARTADOS, {})); localStorage.removeItem(APARTADOS); if (q.length) localStorage.setItem(COLA, JSON.stringify(encolar(cola(), q.map(({ s, c, v }) => ({ s, c, v }))))); }
    }
    if (otro || r.items.length) { deps.guardar(recortar(aplicar(aplicar(deps.leer(), r.items), tanda(cola(), Infinity)), Date.now())); deps.avisar(); }
    localStorage.setItem(MARCA, JSON.stringify({ rol: r.rol, version: r.version }));
    cortada = false;
  } catch { cortada = true; } finally { trayendo = false; cartel(); }
}

/** La pantalla del cliente deja de preguntar si la caja está en la misma PC. */
export const avisoLocal = () => { otraPestana = true; };

export function iniciar(d) {
  if (!NUBE) return;
  deps = d;
  let vuelta = 0;
  setInterval(() => {
    vuelta++;
    if (document.hidden && vuelta % 4) return;
    if (pagina === 'cliente' && otraPestana && vuelta % 20) return;
    vaciar().then(traer);
  }, CADA);
  addEventListener('online', () => vaciar().then(traer));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) traer(); });
  vaciar().then(traer);
}

/** Manda el pedido de la tienda. Devuelve { numero }, { error } si hay algo para corregir, o { sinSenal: true }. */
export async function enviarPedido(pd) {
  for (let i = 0; i < 2; i++) { // un reintento con el mismo uid: si el primero había llegado, vuelve el mismo número
    try {
      const r = await fetch('/api/pedidos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(pd), signal: AbortSignal.timeout(6000) });
      const j = await r.json();
      if (r.ok && j.numero) return j;
      if ([400, 409].includes(r.status) && j.error) return { error: j.error };
      if (r.status === 429) break;
    } catch { /* se reintenta */ }
  }
  return { sinSenal: true };
}
