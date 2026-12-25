// Panel · premios por compra: el dueño arma las promos y las prueba en una caja de ejemplo.
import { $, esc, toast } from '../../ui/dom.js';
import { leer, cambiar, porId } from '../../ui/estado.js';
import { calcularPremio, costoRegla, validarRegla } from '../../lib/premios.js';
import { pesos, precioFinal } from '../../lib/pedido.js';
import { margen } from '../../lib/rentabilidad.js';
import { MOMENTOS, CATEGORIAS } from '../../lib/demo-datos.js';

const beneficio = pct => (pct === 100 ? 'gratis' : `con ${pct} % de descuento`);
const EJEMPLOS = {
  limpieza: [['jabonropa', 2], ['detergente', 2], ['rollo', 3], ['esponja', 2], ['lavandina', 1]],
  desayuno: [['cafe', 2], ['medialunas', 2], ['queso', 1], ['leche', 1]],
};
let ticket = [];
let editando = null; // id de la regla abierta en el formulario

const nombres = (ids, m) => ids.map(i => m[i]?.nombre).filter(Boolean).join(', ');

export function pintarPremios(e, cat) {
  const m = porId(cat);
  $('#prLista').innerHTML = e.premios.map(r => {
    const c = costoRegla(r, m);
    const montos = [...r.escalas].sort((a, b) => a.desde - b.desde).map(x => `desde <b>${pesos(x.desde)}</b>, ${beneficio(x.pct)}`).join('; ');
    return `<article class="pr-regla tarjeta${r.activa ? '' : ' apagado'}">
      <div class="pr-cab"><h3>${esc(r.nombre)}</h3><label class="switch"><input type="checkbox" data-pr-activa="${esc(r.id)}" ${r.activa ? 'checked' : ''} aria-label="Activar ${esc(r.nombre)}"><span></span></label></div>
      <p>${esc(nombres(r.pool, m)) || 'Sin producto'}: ${montos}.</p>
      <p class="muted chico">Regalás hasta ${pesos(c.maximo)} por ticket.${c.ventaExtra ? ` Se paga si el cliente compra unos ${pesos(c.ventaExtra)} más de lo que iba a comprar.` : ''}${c.bajoCosto ? ' <span class="pill alerta">Sale bajo el costo</span>' : ''}</p>
      <button class="btn chico" type="button" data-pr-editar="${esc(r.id)}">Editar</button>
    </article>`;
  }).join('') || '<p class="muted">Todavía no hay promos.</p>';
  pintarCaja(e, cat);
}

function pintarCaja(e, cat) {
  const m = porId(cat);
  const r = calcularPremio(ticket, m, e.premios);
  const sel = $('#prProducto');
  if (document.activeElement !== sel) {
    const previo = sel.value;
    sel.innerHTML = cat.filter(p => p.activo).map(p => `<option value="${esc(p.id)}">${esc(p.nombre)} · ${pesos(precioFinal(p))}</option>`).join('');
    if (m[previo]?.activo) sel.value = previo;
  }
  $('#prTicket').innerHTML = ticket.filter(l => m[l.id]).map(l => `<li><span>${esc(m[l.id].nombre)}</span>
    <span class="pr-cant"><button type="button" class="btn chico" data-pr-menos="${esc(l.id)}" aria-label="Sacar un ${esc(m[l.id].nombre)}">−</button><b>${l.cant}</b><button type="button" class="btn chico" data-pr-mas="${esc(l.id)}" aria-label="Agregar un ${esc(m[l.id].nombre)}">+</button></span>
    <span class="n">${pesos(precioFinal(m[l.id]) * l.cant)}</span>
    ${r.premio?.id === l.id ? `<span class="pr-premio">${esc(r.premio.nombre)}: ${r.premio.cant} ${beneficio(r.premio.pct)}</span><span class="n pr-premio">−${pesos(r.premio.descuento)}</span>` : ''}</li>`).join('') || '<li class="muted">Agregá productos o probá un ejemplo.</li>';
  $('#prTotal').textContent = pesos(r.total);
  const a = r.avisos[0];
  $('#prAviso').textContent = !a || !ticket.length ? '' : a.falta
    ? `Al cliente le faltan ${pesos(a.falta)} y lleva ${nombres(a.ids, m)} ${beneficio(a.pct)}.`
    : `Ya puede llevar ${nombres(a.ids, m)} ${beneficio(a.pct)}.`;
  $('#prGanancia').textContent = ticket.length ? `Sólo lo ve el dueño: este ticket deja ${pesos(r.ganancia)}, ya descontado el premio (costos de ejemplo).` : '';
}

const marcados = campo => [...document.querySelectorAll(`#formPremio [name="${campo}"]:checked`)].map(x => x.value);
const filaEscala = (x = {}) => `<div class="pr-escala"><label>Compra desde $<input name="escDesde" type="number" min="1" step="500" inputmode="numeric" value="${x.desde ?? ''}"></label><label>Descuento %<input name="escPct" type="number" min="1" max="100" inputmode="numeric" value="${x.pct ?? ''}"></label><button class="btn chico" type="button" data-pr-quitar aria-label="Quitar este monto">Quitar</button></div>`;

function abrir(r, cat) {
  const f = $('#formPremio');
  editando = r.id;
  f.elements.nombre.value = r.nombre;
  f.elements.unidades.value = r.unidades;
  f.elements.desde.value = r.desde || '';
  f.elements.hasta.value = r.hasta || '';
  f.elements.medir.value = r.medir;
  $('#prEscalas').innerHTML = r.escalas.map(filaEscala).join('');
  const porMargen = [...cat].sort((a, b) => margen(b) / precioFinal(b) - margen(a) / precioFinal(a));
  const op = (p, campo, on, det = '') => `<label class="promo-op"><input type="checkbox" name="${campo}" value="${esc(p.id)}" ${on ? 'checked' : ''}><span>${esc(p.nombre)}${det}</span></label>`;
  $('#prActivan').innerHTML = cat.map(p => op(p, 'activan', r.activan.includes(p.id))).join('');
  $('#prPool').innerHTML = porMargen.map(p => op(p, 'pool', r.pool.includes(p.id), ` <small class="muted">deja ${Math.round(margen(p) / precioFinal(p) * 100)} %${p.activo ? '' : ' · desactivado'}</small>`)).join('');
  f.querySelectorAll('.error').forEach(x => { x.textContent = ''; });
  $('#prBorrar').hidden = !leer().premios.some(x => x.id === r.id);
  f.hidden = false;
  f.scrollIntoView({ block: 'start' });
  f.elements.nombre.focus({ preventScroll: true });
}

function leerForm() {
  const f = $('#formPremio');
  return {
    id: editando, nombre: f.elements.nombre.value.trim(), activa: leer().premios.find(x => x.id === editando)?.activa ?? true,
    activan: marcados('activan'), pool: marcados('pool'), medir: f.elements.medir.value, unidades: Number(f.elements.unidades.value),
    desde: f.elements.desde.value, hasta: f.elements.hasta.value,
    escalas: [...document.querySelectorAll('.pr-escala')].map(d => ({ desde: Number($('[name=escDesde]', d).value), pct: Number($('[name=escPct]', d).value) })),
  };
}

const sumar = (id, n) => {
  const l = ticket.find(x => x.id === id);
  if (l) l.cant += n; else if (n > 0) ticket.push({ id, cant: n });
  ticket = ticket.filter(x => x.cant > 0);
};

export function eventosPremios(getCat, repintar) {
  const f = $('#formPremio');
  $('#prGrupo').innerHTML = '<option value="">Marcar un grupo entero…</option>'
    + MOMENTOS.map((x, i) => `<option value="m${i}">${esc(x.titulo)}</option>`).join('')
    + CATEGORIAS.map(c => `<option value="c${esc(c)}">Rubro ${esc(c)}</option>`).join('');
  $('#prGrupo').addEventListener('change', ev => {
    const v = ev.target.value;
    const ids = v[0] === 'm' ? MOMENTOS[Number(v.slice(1))].ids : getCat().filter(p => p.cat === v.slice(1)).map(p => p.id);
    f.querySelectorAll('[name="activan"]').forEach(x => { if (ids.includes(x.value)) x.checked = true; });
    ev.target.value = '';
  });
  $('#prNueva').addEventListener('click', () => abrir({ id: 'p' + Date.now(), nombre: '', activan: [], pool: [], medir: 'ticket', unidades: 1, escalas: [{ desde: 30000, pct: 50 }] }, getCat()));
  $('#prOtroMonto').addEventListener('click', () => $('#prEscalas').insertAdjacentHTML('beforeend', filaEscala()));
  $('#prCancelar').addEventListener('click', () => { f.hidden = true; });
  $('#prBorrar').addEventListener('click', () => {
    cambiar(e => { e.premios = e.premios.filter(x => x.id !== editando); });
    f.hidden = true; toast('Promo borrada'); repintar();
  });
  f.addEventListener('input', ev => { const x = $('.error', ev.target.closest('fieldset, label') || f); if (x) x.textContent = ''; });
  f.addEventListener('submit', ev => {
    ev.preventDefault();
    const r = leerForm();
    const errores = validarRegla(r);
    f.querySelectorAll('.error').forEach(x => { x.textContent = ''; });
    for (const x of errores) $(`#err-pr-${x.campo}`).textContent = x.error;
    if (errores.length) { $(`#err-pr-${errores[0].campo}`).scrollIntoView({ block: 'center' }); return; }
    cambiar(e => { const i = e.premios.findIndex(x => x.id === r.id); if (i < 0) e.premios.push(r); else e.premios[i] = r; });
    f.hidden = true; toast('Promo guardada: la caja de prueba ya la usa'); repintar();
  });
  $('#sec-premios').addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.prEditar) abrir(leer().premios.find(x => x.id === d.prEditar), getCat());
    else if ('prQuitar' in d) b.closest('.pr-escala').remove();
    else if (d.prEjemplo !== undefined) { ticket = (EJEMPLOS[d.prEjemplo] || []).map(([id, cant]) => ({ id, cant })); pintarCaja(leer(), getCat()); }
    else if (d.prMas || d.prMenos) {
      const id = d.prMas || d.prMenos;
      sumar(id, d.prMas ? 1 : -1); pintarCaja(leer(), getCat());
      $(`[data-pr-${d.prMas ? 'mas' : 'menos'}="${id}"]`)?.focus();
    }
  });
  $('#sec-premios').addEventListener('change', ev => {
    const id = ev.target.dataset.prActiva;
    if (!id) return;
    cambiar(e => { e.premios.find(x => x.id === id).activa = ev.target.checked; });
    repintar();
  });
  $('#prAgregar').addEventListener('click', () => { sumar($('#prProducto').value, 1); pintarCaja(leer(), getCat()); });
}
