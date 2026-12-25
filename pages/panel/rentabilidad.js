// Panel · rentabilidad: equilibrio ventas/ganancia y lo que el asistente aprendió.
import { $, esc, toast } from '../../ui/dom.js';
import { cambiar, leer, porId, REGLAS, POPULARIDAD } from '../../ui/estado.js';
import { sugerir } from '../../lib/canasta.js';
import { margen, elegirConAprendizaje, registrar, tasaAceptacion } from '../../lib/rentabilidad.js';
import { pesos } from '../../lib/pedido.js';
import { foto } from '../../ui/foto.js';

const textoEquilibrio = v => v <= 0.2 ? 'Sugiere lo que más se lleva, aunque deje poco.'
  : v >= 0.8 ? 'Sugiere sobre todo lo que más ganancia deja (sin dejar de lado lo que la gente busca).'
  : 'Mezcla lo que la gente suele llevar con lo que más ganancia deja.';

export function pintarRentabilidad(e, cat) {
  const m = porId(cat);
  const eq = e.equilibrio ?? 0.6;
  if (document.activeElement !== $('#equilibrio')) $('#equilibrio').value = Math.round(eq * 100);
  $('#equilibrioTxt').textContent = textoEquilibrio(eq);
  const a = e.aprendizaje || {};
  const filas = Object.entries(a).filter(([id]) => m[id]).map(([id, s]) => ({ p: m[id], ...s, extra: s.aceptadas * margen(m[id]) }));
  const mostradas = filas.reduce((x, f) => x + f.mostradas, 0);
  const aceptadas = filas.reduce((x, f) => x + f.aceptadas, 0);
  const extra = filas.reduce((x, f) => x + f.extra, 0);
  $('#rentResumen').innerHTML = [
    [mostradas.toLocaleString('es-AR'), 'sugerencias mostradas'],
    [mostradas ? Math.round(aceptadas / mostradas * 100) + ' %' : '—', 'las aceptan'],
    [pesos(extra), 'ganancia extra por sugerencias'],
  ].map(([n, t]) => `<div class="kpi"><b>${n}</b><span>${t}</span></div>`).join('');
  const top = filas.sort((x, y) => y.extra - x.extra).slice(0, 10);
  const prom = mostradas ? (aceptadas + 1) / (mostradas + 2) : 0.5;
  $('#rentTabla').innerHTML = top.length ? top.map(f => `<tr>
      <td>${foto(f.p, 'em')} ${esc(f.p.nombre)}</td>
      <td class="n">${pesos(margen(f.p))}</td><td class="n">${f.mostradas}</td>
      <td class="n">${Math.round(tasaAceptacion(a, f.p.id) * 100)} %</td><td class="n"><b>${pesos(f.extra)}</b></td>
      <td>${f.mostradas < 15 ? '<span class="pill">aprendiendo</span>' : tasaAceptacion(a, f.p.id) > prom * 1.15 ? '<span class="pill sube">↑ lo muestra más</span>' : tasaAceptacion(a, f.p.id) < prom * 0.85 ? '<span class="pill">lo muestra menos</span>' : '<span class="pill">estable</span>'}</td></tr>`).join('')
    : '<tr><td colspan="6" class="muted">Todavía no hay datos. Usá la tienda o tocá «Simular 200 clientes».</td></tr>';
}

// Qué tan atractivo es cada producto "de verdad" para la simulación (el asistente no lo sabe: lo descubre).
const GUSTO = { medialunas: 1.5, queso: 1.3, cafe: 1.3, mermelada: 1.2, chorizo: 1.3, vino: 0.7, rallado: 1.2, carbon: 1.2, galletitas: 1.2, esponja: 0.6, limon: 1.1 };

function simular(n, cat) {
  const m = porId(cat);
  const activo = x => m[x] && m[x].activo;
  const ids = Object.keys(POPULARIDAD).filter(activo);
  const total = ids.reduce((s, i) => s + POPULARIDAD[i], 0);
  const eq = leer().equilibrio ?? 0.6;
  let stats = { ...(leer().aprendizaje || {}) };
  for (let k = 0; k < n; k++) {
    let x = Math.random() * total, base = ids[0];
    for (const i of ids) { x -= POPULARIDAD[i]; if (x <= 0) { base = i; break; } }
    const cand = sugerir([base], REGLAS, { max: 10, activo });
    for (const s of elegirConAprendizaje(cand, m, stats, { equilibrio: eq, max: 3 })) {
      const acepta = Math.random() < Math.min(0.95, s.confianza * 0.6 * (GUSTO[s.id] ?? 0.9));
      stats = registrar(stats, s.id, acepta);
    }
  }
  cambiar(e => { e.aprendizaje = stats; });
}

export function eventosRentabilidad(cat, repintar) {
  $('#equilibrio').addEventListener('input', ev => {
    const v = Number(ev.target.value) / 100;
    $('#equilibrioTxt').textContent = textoEquilibrio(v);
  });
  $('#equilibrio').addEventListener('change', ev => {
    cambiar(e => { e.equilibrio = Number(ev.target.value) / 100; });
    toast('Listo: la tienda ya sugiere con este criterio');
    repintar();
  });
  $('#simular').addEventListener('click', () => { simular(200, cat()); toast('200 clientes simulados'); repintar(); });
}
