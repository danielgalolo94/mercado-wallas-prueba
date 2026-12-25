// Pantalla del cliente: su compra se acomoda en la góndola y avanza hasta el premio. Sin costos ni ganancia.
import { $, esc } from '../../ui/dom.js';
import { escuchar } from '../../ui/estado.js';
import { foto } from '../../ui/foto.js';
import { metaPremio } from '../../lib/caja.js';
import { vigente } from '../../lib/premios.js';
import { pesos, precioFinal } from '../../lib/pedido.js';
import { situacion, cantidad, conCantidad, beneficio, corto } from '../caja/datos.js';

const NRO = Math.min(4, Math.max(1, Number(new URLSearchParams(location.search).get('caja')) || 1));
const cartel = pct => (pct === 100 ? 'Gratis' : `${pct} % menos`);
let anterior = '';

const cab = `<header class="cl-cab"><img src="img/logo-wallas.png" alt="Mercado Wallas" width="64" height="64"><span>Caja ${NRO}</span></header>`;

/** El estante: tus productos a la izquierda, el premio al final. */
function gondola(caja, mapa, m) {
  const mios = caja.lineas.filter(l => !(m.estado === 'ganado' && l.id === m.id)).slice(-7);
  const listo = m.estado !== 'falta';
  return `<div class="cl-gondola ${m.estado}" style="--avance:${m.avance.toFixed(3)}">
    <div class="cl-estante">
      <div class="cl-mios">${mios.map((l, i) => `<span class="cl-prod" style="--i:${mios.length > 1 ? i / (mios.length - 1) : 1}">${foto(mapa[l.id], 'cl-foto')}</span>`).join('')}</div>
      <div class="cl-premio">${foto(mapa[m.id], 'cl-foto')}<b class="cl-cartel">${cartel(m.pct)}</b></div>
    </div>
    <div class="cl-riel" role="progressbar" aria-label="Camino al premio" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(m.avance * 100)}"><i></i>${listo ? '' : `<span class="cl-meta">${pesos(m.desde)}</span>`}</div>
  </div>`;
}

function mensaje(m, mapa) {
  const p = mapa[m.id], n = corto(p);
  if (m.estado === 'ganado') return m.pct === 100 ? `Wallas te regala ${conCantidad(p, m.cant, n)}.` : `${conCantidad(p, m.cant, n)}: ${m.pct} % de descuento.`;
  if (m.estado === 'elegir') return `Llegaste. Pedí ${n} ${beneficio(m.pct)}.`;
  return `Te faltan ${pesos(m.falta)}${m.donde ? ` en ${m.donde.toLowerCase()}` : ''} y llevás ${n} ${beneficio(m.pct)}.`;
}

function espera({ premios, mapa }) {
  const r = premios.filter(x => vigente(x) && x.pool.some(id => mapa[id]?.activo)).slice(0, 3);
  return `${cab}<section class="cl-hola"><h1>${r.length ? 'Hoy tu compra tiene premio' : 'Hola. Ya te atendemos.'}</h1>
    <ul>${r.map(x => { const id = x.pool.find(i => mapa[i]?.activo), e = [...x.escalas].sort((a, b) => a.desde - b.desde)[0];
      return `<li><div class="cl-premio">${foto(mapa[id], 'cl-foto')}<b class="cl-cartel">${cartel(e.pct)}</b></div><p><strong>${esc(corto(mapa[id]))}</strong>${esc(x.nombre)} desde ${pesos(e.desde)}</p></li>`; }).join('')}</ul></section>`;
}

function gracias({ caja, mapa }) {
  const c = caja.cierre;
  return `${cab}<section class="cl-fin"><h1>Gracias por tu compra</h1>
    <p class="cl-monto">${c.vuelto ? `<span>Tu vuelto</span><b>${pesos(c.vuelto)}</b>` : `<span>Pagaste</span><b>${pesos(c.total)}</b>`}</p>
    ${c.premio && mapa[c.premio.id] ? `<p>Te llevás ${esc(corto(mapa[c.premio.id]))} ${beneficio(c.premio.pct)}. Ahorraste ${pesos(c.premio.descuento)}.</p>` : ''}</section>`;
}

function venta(s) {
  const { caja, mapa, ticket } = s;
  const ult = mapa[caja.ultimo] && caja.lineas.find(l => l.id === caja.ultimo);
  const m = metaPremio(ticket, s.premios);
  const otras = caja.lineas.filter(l => l !== ult).slice(-3).reverse();
  const fila = l => `<li><span>${mapa[l.id].porKg ? `${cantidad(mapa[l.id], l.cant)} de ${esc(corto(mapa[l.id]))}` : `${cantidad(mapa[l.id], l.cant)} × ${esc(mapa[l.id].nombre)}`}</span><b>${pesos(precioFinal(mapa[l.id]) * l.cant)}</b></li>`;
  const cobro = caja.fase === 'cobro';
  return `${cab}<section class="cl-venta">
    <div class="cl-compra">${ult ? `<div class="cl-ultimo">${foto(mapa[ult.id], 'cl-foto')}<p><strong>${esc(mapa[ult.id].nombre)}</strong><b>${pesos(precioFinal(mapa[ult.id]) * ult.cant)}</b></p></div>` : ''}
      <ul>${otras.map(fila).join('')}</ul></div>
    <div class="cl-total"><span>${cobro ? 'A pagar' : 'Tu total'}</span><b>${pesos(cobro ? caja.cierre.total : ticket.total)}</b>${ticket.premio ? `<small>Ahorrás ${pesos(ticket.premio.descuento)} con el premio</small>` : ''}</div>
  </section>${m ? `<section class="cl-camino"><h2>${esc(mensaje(m, mapa))}</h2>${gondola(caja, mapa, m)}</section>` : ''}`;
}

function pintar() {
  const s = situacion(NRO);
  const html = s.caja.lineas.length ? venta(s) : s.caja.fase === 'gracias' && s.caja.cierre ? gracias(s) : espera(s);
  if (html === anterior) return;
  const ganaba = anterior.includes('cl-gondola ganado'), avance = $('.cl-gondola')?.style.getPropertyValue('--avance');
  anterior = html;
  $('#pantalla').innerHTML = html;
  const g = $('.cl-gondola');
  if (!g) return;
  const nuevo = g.style.getPropertyValue('--avance');
  if (avance) { g.style.setProperty('--avance', avance); g.getBoundingClientRect(); g.style.setProperty('--avance', nuevo); } // avanza desde donde estaba
  if (g.classList.contains('ganado') && !ganaba) g.classList.add('recien');
}

$('#completa').addEventListener('click', () => document.documentElement.requestFullscreen?.());
escuchar(pintar);
pintar();
