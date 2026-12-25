// Caja (POS): todo se puede hacer con lector y teclado.
import { $, esc } from '../../ui/dom.js';
import { iniciarTema } from '../../ui/tema.js';
import { escuchar } from '../../ui/estado.js';
import { leerEntrada, buscar, agregar, quitar, metaPremio } from '../../lib/caja.js';
import { pesos, precioFinal } from '../../lib/pedido.js';
import { situacion, actualizar, hora, dia, cantidad, beneficio, corto } from './datos.js';
import { pedirPeso, pedirPermiso, mostrarResumen, hayDialogo, MAX_KG } from './dialogos.js';
import { cobrar, refrescarCobro } from './cobrar.js';

const NRO = Math.min(4, Math.max(1, Number(new URLSearchParams(location.search).get('caja')) || 1));
const RAPIDOS = ['pan', 'queso', 'asado', 'chorizo', 'picada', 'pollo', 'tomate', 'papa', 'cebolla', 'banana', 'limon', 'lechuga'];
const EJEMPLO = [['jabonropa', 2], ['detergente', 2], ['rollo', 1], ['esponja', 1], ['lavandina', 1]];
const entrada = $('#entrada');
let hallados = [], elegido = 0, cantPedida = null;

const conMouse = matchMedia('(pointer:fine)');
const volver = () => { if (!hayDialogo() && conMouse.matches) entrada.focus(); }; // en táctil no abre el teclado solo
const avisar = (texto, mal = false) => { $('#aviso').textContent = texto; $('#aviso').classList.toggle('mal', mal); };

function pintar() {
  const { caja, mapa, ticket } = situacion(NRO);
  $('#lineas').innerHTML = caja.lineas.map(l => {
    const p = mapa[l.id];
    const premio = ticket.premio?.id === l.id ? ticket.premio : null;
    return `<li class="${l.id === caja.ultimo ? 'ultimo' : ''}">
      <span class="cant">${cantidad(p, l.cant)}</span>
      <span class="nom">${esc(p.nombre)}<small>${pesos(precioFinal(p))}${p.porKg ? ' el kg' : ' c/u'}</small></span>
      <span class="imp">${pesos(precioFinal(p) * l.cant)}</span>
      <button type="button" class="btn" data-quitar="${esc(l.id)}" aria-label="Quitar ${esc(p.nombre)}">Quitar</button>
      ${premio ? `<span class="premio">${esc(premio.nombre)}: ${cantidad(p, premio.cant)} ${beneficio(premio.pct)}</span><span class="premio imp">−${pesos(premio.descuento)}</span>` : ''}
    </li>`;
  }).reverse().join('') || '<li class="vacio">Pasá el primer producto por el lector.</li>';
  $('#lineas .ultimo')?.scrollIntoView({ block: 'nearest' });
  const n = caja.lineas.reduce((s, l) => s + (mapa[l.id].porKg ? 1 : l.cant), 0);
  $('#unidades').textContent = n === 1 ? '1 producto' : `${n} productos`;
  $('#total').textContent = pesos(ticket.total);
  $('#detalle').textContent = ticket.premio ? `${pesos(ticket.subtotal)} menos ${pesos(ticket.premio.descuento)} de premio` : '';
  const m = metaPremio(ticket, situacion(NRO).premios);
  const decir = m && (m.estado === 'elegir' ? `Ya puede llevar ${corto(mapa[m.id])} ${beneficio(m.pct)}. ¿Lo agregamos?`
    : m.estado === 'falta' && m.avance >= 0.5 ? `Con ${pesos(m.falta)} más${m.donde ? ` en ${m.donde.toLowerCase()}` : ''}, lleva ${corto(mapa[m.id])} ${beneficio(m.pct)}.` : '');
  $('#decile').hidden = !decir;
  $('#decile').innerHTML = decir ? `<span>Decile:</span> ${esc(decir)}` : '';
  $('#txtEspera').textContent = caja.espera ? 'Traer el que espera' : 'Dejar en espera';
  const vacio = !caja.lineas.length;
  $('[data-hacer=cobrar]').disabled = vacio;
  $('[data-hacer=anular]').disabled = vacio;
  $('[data-hacer=esperar]').disabled = vacio && !caja.espera;
}

function sumar(p, cant) {
  if (cant === null && p.porKg) { pedirPeso(p, kg => sumar(p, kg), volver); return; }
  const c = cant ?? 1;
  if (!p.porKg && !Number.isInteger(c)) { avisar(`${p.nombre} se vende por unidad.`, true); return; }
  if (p.porKg && c > MAX_KG) { avisar(`Son ${c.toLocaleString('es-AR')} kg. Se cargan hasta ${MAX_KG} por vez.`, true); return; }
  actualizar(NRO, x => ({ lineas: agregar(x.lineas, p.id, c), ultimo: p.id, fase: 'venta', cierre: null }));
  avisar(p.porKg ? `Entró: ${cantidad(p, c)} de ${corto(p)}` : `Entró: ${c} × ${p.nombre}`);
  pintar();
}

function opciones(lista) {
  hallados = lista; elegido = 0;
  const u = $('#opciones');
  u.hidden = !lista.length;
  entrada.setAttribute('aria-expanded', String(Boolean(lista.length)));
  u.innerHTML = lista.map((p, i) => `<li role="option" id="op${i}" data-op="${i}" aria-selected="${i === 0}"><span>${esc(p.nombre)}</span><b>${pesos(precioFinal(p))}</b></li>`).join('');
  marcar();
}
function marcar() {
  document.querySelectorAll('#opciones li').forEach((li, i) => { li.setAttribute('aria-selected', String(i === elegido)); if (i === elegido) li.scrollIntoView({ block: 'nearest' }); });
  if (hallados.length) entrada.setAttribute('aria-activedescendant', 'op' + elegido); else entrada.removeAttribute('aria-activedescendant');
}
function tomar(p) {
  const cant = cantPedida;
  entrada.value = ''; opciones([]); cantPedida = null;
  sumar(p, cant); volver();
}

$('#lector').addEventListener('submit', ev => {
  ev.preventDefault();
  if (hallados.length) { tomar(hallados[elegido]); return; }
  const x = leerEntrada(entrada.value);
  if (!x) return;
  if (x.error) { avisar(x.error, true); return; }
  const lista = buscar(situacion(NRO).cat, x.clave);
  cantPedida = x.cant;
  if (!lista.length) { avisar(`No está "${x.clave}". Revisá el código o buscalo por nombre.`, true); entrada.select(); }
  else if (lista.length === 1) tomar(lista[0]);
  else { opciones(lista); avisar('Elegí con las flechas y Enter.'); entrada.select(); }
});
entrada.addEventListener('input', () => { if (hallados.length) opciones([]); });
entrada.addEventListener('keydown', ev => {
  if (!hallados.length) return;
  if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); elegido = (elegido + (ev.key === 'ArrowDown' ? 1 : -1) + hallados.length) % hallados.length; marcar(); }
  if (ev.key === 'Escape') { opciones([]); avisar(''); }
});
$('#opciones').addEventListener('click', ev => { const li = ev.target.closest('[data-op]'); if (li) tomar(hallados[Number(li.dataset.op)]); });

/** Toda baja queda anotada con caja, hora y monto. */
const anotar = (que, monto) => e => { e.anulaciones = [...(e.anulaciones || []), { id: crypto.randomUUID(), caja: NRO, dia: dia(), hora: hora(), que, monto }].slice(-2000); };

const limpiar = () => { entrada.value = ''; opciones([]); cantPedida = null; };
const HACER = {
  cobrar: () => { limpiar(); if (situacion(NRO).caja.lineas.length) cobrar(NRO, () => { pintar(); const c = situacion(NRO).caja; if (c.fase === 'gracias') avisar(`Venta cerrada: ${pesos(c.cierre.total)}.${c.cierre.vuelto ? ` Vuelto ${pesos(c.cierre.vuelto)}.` : ''}`); volver(); }); },
  esperar: () => {
    limpiar();
    actualizar(NRO, c => ({ lineas: c.espera || [], espera: c.lineas.length ? c.lineas : null, ultimo: null, fase: 'venta', cierre: null }));
    avisar(''); pintar();
  },
  anular: () => {
    limpiar();
    const { ticket, caja } = situacion(NRO);
    if (!caja.lineas.length) return;
    pedirPermiso(`Anular el ticket de ${pesos(ticket.total)}`, () => {
      const total = situacion(NRO).ticket.total;
      actualizar(NRO, () => ({ lineas: [], ultimo: null, fase: 'venta', cierre: null }), anotar('Ticket entero', total));
      avisar('Ticket anulado.'); pintar();
    }, volver);
  },
  cierre: () => mostrarResumen(NRO, volver),
  ejemplo: () => {
    actualizar(NRO, c => ({ lineas: EJEMPLO.reduce((l, [id, n]) => agregar(l, id, n), c.lineas), ultimo: 'lavandina', fase: 'venta', cierre: null }));
    avisar('Compra de ejemplo cargada. Sumá productos y mirá el premio.'); pintar();
  },
};

document.addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  if ('cerrar' in b.dataset) { b.closest('dialog').close(); return; }
  if (b.dataset.hacer) { HACER[b.dataset.hacer](); volver(); }
  if (b.dataset.rapido) { sumar(situacion(NRO).mapa[b.dataset.rapido], null); volver(); }
  if (b.dataset.quitar) {
    const id = b.dataset.quitar, p = situacion(NRO).mapa[id], cant = p.porKg ? undefined : 1;
    pedirPermiso(`Quitar ${p.porKg ? '' : '1 '}${p.nombre}`, () => {
      const l = situacion(NRO).caja.lineas.find(x => x.id === id);
      if (!l) return;
      // Se anota el precio de lista: si era el premio, el total no baja pero la baja existe igual.
      actualizar(NRO, c => ({ lineas: quitar(c.lineas, id, cant), ultimo: null }), anotar(p.nombre, Math.round(precioFinal(p) * (cant ?? l.cant))));
      avisar(`Se quitó ${p.nombre}.`); pintar();
    }, volver);
  }
});
// El lector escribe como un teclado: si el foco quedó en otro lado, lo que llega va igual al campo.
document.addEventListener('keydown', ev => {
  if (hayDialogo() || ev.ctrlKey || ev.altKey || ev.metaKey || ev.key.length !== 1 || ev.key === ' ') return;
  if (document.activeElement !== entrada) entrada.focus();
});
document.addEventListener('keydown', ev => {
  const h = { F2: 'cobrar', F4: 'esperar', F8: 'anular' }[ev.key];
  if (!h || ev.altKey || ev.ctrlKey) return;
  ev.preventDefault();
  if (!hayDialogo() && !ev.repeat) HACER[h]();
});

const RAP = situacion(NRO).mapa;
$('#rapidos').innerHTML = RAPIDOS.filter(id => RAP[id]).map(id => `<button class="btn" type="button" data-rapido="${id}">${esc(corto(RAP[id]))}</button>`).join('');
$('#cajaNro').value = String(NRO);
$('#cajaNro').addEventListener('change', ev => { location.search = '?caja=' + ev.target.value; });
$('#abrirCliente').href = 'cliente.html?caja=' + NRO;
iniciarTema($('#tema'));
actualizar(NRO, c => (c.fase === 'cobro' ? { fase: 'venta', cierre: null } : {})); // si se cerró a mitad de un cobro
escuchar(() => { pintar(); refrescarCobro(); });
pintar();
volver();
