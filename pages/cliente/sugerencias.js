// "Agente" del lado del cliente: al agregar un producto propone lo que suelen llevar con él,
// priorizando lo que deja más ganancia y aprendiendo qué sugerencias acepta la gente.
import { $, esc } from '../../ui/dom.js';
import { sugerir } from '../../lib/canasta.js';
import { elegirConAprendizaje, ordenarRentable, registrar } from '../../lib/rentabilidad.js';
import { momentoDe } from '../../lib/demo-datos.js';
import { pesos, precioFinal } from '../../lib/pedido.js';
import { REGLAS, leer, cambiar } from '../../ui/estado.js';
import { foto } from '../../ui/foto.js';

const deCada10 = c => Math.max(1, Math.round(c * 10));

export function miniTarjeta(s, p) {
  return `<div class="mini">${foto(p, 'em')}
    <div class="info"><b>${esc(p.nombre)}</b>${pesos(precioFinal(p))}${p.oferta ? ' <span class="tag-oferta">' + esc(p.oferta.etiqueta || 'Oferta') + '</span>' : ''}
    <div class="pct">${deCada10(s.confianza)} de cada 10 lo llevan</div></div>
    <button type="button" data-accion="mas" data-id="${p.id}" data-sugerido="1" aria-label="Agregar ${esc(p.nombre)}">+</button></div>`;
}

/** Candidatos por canasta → orden por rentabilidad + aprendizaje → anota que se mostraron. */
function elegir(base, carritoIds, cat, max) {
  const activo = x => cat[x] && cat[x].activo;
  const candidatos = sugerir(base, REGLAS, { max: 10, activo }).filter(x => !carritoIds.includes(x.id));
  const e = leer();
  const elegidos = elegirConAprendizaje(candidatos, cat, e.aprendizaje || {}, { equilibrio: e.equilibrio ?? 0.6, max });
  cambiar(est => { for (const s of elegidos) est.aprendizaje = registrar(est.aprendizaje || {}, s.id, false); });
  return elegidos;
}

/** Muestra la hoja de sugerencias después de agregar `id`. */
export function mostrarSugerencias(id, carritoIds, cat) {
  const hoja = $('#hojaSug');
  const s = elegir([id], carritoIds, cat, 4);
  if (!s.length) { hoja.hidden = true; return; }
  const m = momentoDe(id);
  $('#sugTitulo').textContent = m ? `${m.emoji} ${m.titulo}` : `Con ${cat[id].nombre} suelen llevar`;
  const top = [...s].sort((a, b) => b.confianza - a.confianza)[0];
  $('#sugPorque').textContent = `${deCada10(top.confianza)} de cada 10 clientes que llevan ${cat[id].nombre} también llevan ${cat[top.id].nombre}.`;
  $('#sugLista').innerHTML = s.map(x => miniTarjeta(x, cat[x.id])).join('');
  hoja.hidden = false;
}

/** Bloque "¿Te olvidaste algo?" dentro del carrito, según todo lo que hay. */
// Sin sorteo ni registro: se repinta seguido y no tiene que saltar ni inflar el aprendizaje.
export function olvidos(carritoIds, cat) {
  const activo = x => cat[x] && cat[x].activo;
  const candidatos = sugerir(carritoIds, REGLAS, { max: 10, activo });
  return ordenarRentable(candidatos, cat, { equilibrio: leer().equilibrio ?? 0.6 }).slice(0, 3);
}

/** El cliente aceptó una sugerencia: suma al aprendizaje. */
export function aceptada(id) {
  cambiar(e => {
    const a = e.aprendizaje || (e.aprendizaje = {});
    const s = a[id] || (a[id] = { mostradas: 1, aceptadas: 0 });
    s.aceptadas = Math.min(s.mostradas, s.aceptadas + 1);
  });
}
