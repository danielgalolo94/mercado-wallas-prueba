// Panel · pedidos: tablero Nuevo → Armando → Listo y aviso por WhatsApp al cliente.
import { $, esc, toast, ahora } from '../../ui/dom.js';
import { leer, cambiar, catalogo, porId } from '../../ui/estado.js';
import { totales, pesos, mensajeListo, linkWhatsApp, celularWA, ticketPedido } from '../../lib/pedido.js';
import { cobro } from '../../lib/config.js';
let cfg = {};

const COLS = [
  { id: 'nuevo', t: 'Nuevos', sig: 'armando', accion: 'Empezar a armar' },
  { id: 'armando', t: 'Armando', sig: 'listo', accion: 'Marcar listo' },
  { id: 'listo', t: 'Listos', sig: 'entregado', accion: 'Entregado' },
];
const ENTREGA = { retiro: 'Retira sin fila', envio: 'Envío' };
const PAGO = { efectivo: 'Efectivo', transferencia: 'Transferencia', mp: 'Mercado Pago', debito: 'Débito' };
const REEMPLAZO = { similar: 'Si falta: similar', llamar: 'Si falta: avisar', nada: 'Si falta: no reemplazar' };

export function pintarPedidos(e, cat) {
  cfg = e.config || {};
  const mapa = porId(cat);
  const activos = e.pedidos.filter(p => p.estado !== 'entregado');
  const facturado = e.pedidos.reduce((s, p) => s + (p.ticket?.total ?? totales(p.lineas, mapa).total), 0);
  $('#kpis').innerHTML = [
    [e.pedidos.length, 'pedidos hoy'],
    [activos.filter(p => p.estado !== 'listo').length, 'por armar'],
    [activos.filter(p => p.estado === 'listo').length, 'listos para entregar'],
    [pesos(facturado), 'vendido por WhatsApp'],
  ].map(([n, t]) => `<div class="kpi"><b>${n}</b><span>${t}</span></div>`).join('');

  $('#tablero').innerHTML = COLS.map(c => {
    const ps = activos.filter(p => p.estado === c.id);
    return `<div class="col"><h3><span>${c.t}</span><span>${ps.length}</span></h3>${ps.map(p => tarjetaPedido(p, c, mapa)).join('') || '<p class="muted chico" style="margin:4px">Sin pedidos</p>'}</div>`;
  }).join('');
  const nuevos = activos.filter(p => p.estado === 'nuevo').length;
  $('#badgeNuevos').hidden = !nuevos;
  $('#badgeNuevos').textContent = nuevos;
}

function tarjetaPedido(p, c, mapa) {
  const t = p.ticket || cobro(totales(p.lineas, mapa).total, p.pago, cfg.descuentoEfectivo);
  // Un solo toque: "Listo y avisar" pasa el pedido a Listos y abre WhatsApp con el teléfono que lo pidió.
  const wa = (texto, clase) => `<a class="btn ${clase}" data-avisar="${p.numero}" href="${linkWhatsApp(celularWA(p.celular), mensajeListo(p, cfg))}" target="_blank" rel="noopener">${texto}</a>`;
  const aviso = c.id !== 'listo' ? '' : p.avisado ? `<span class="ok-avisado">✔ Cliente avisado</span>${wa('Avisar de nuevo', '')}` : wa('Avisar por WhatsApp', 'btn-wa');
  const seguir = c.id === 'armando' ? wa('Listo y avisar', 'btn-wa')
    : `<button class="btn ${c.id === 'listo' ? '' : 'btn-primario'}" type="button" data-mover="${p.numero}" data-a="${c.sig}">${c.accion}</button>`;
  return `<article class="ped">
    <div class="ped-cab"><b>#${p.numero} · ${esc(p.nombre)}${p.prueba ? ' (prueba)' : ''}</b><span class="muted">${esc(p.hora)}</span></div>
    <ul>${p.lineas.map(l => `<li>${l.cant} × ${esc(mapa[l.id]?.nombre || l.id)}</li>`).join('')}</ul>
    <div class="meta"><b>${pesos(t.total)}</b><span>${ENTREGA[p.entrega] || ''}${p.entrega === 'retiro' && p.franja ? ' · ' + esc(p.franja) : ''}</span><span>Avisar al ${esc(p.celular)}</span><span>${PAGO[p.pago] || ''}</span><span>${REEMPLAZO[p.reemplazo] || ''}</span></div>
    ${p.entrega === 'envio' && p.direccion ? `<div class="meta">${esc(p.direccion)}</div>` : ''}
    <div class="acciones">${aviso}${seguir}<button class="btn" type="button" data-ticket="${p.numero}">Ticket</button>${p.pagado ? '' : `<button class="btn" type="button" data-cobrar="${p.numero}">Registrar pago</button>`}</div>
    ${p.pagado ? `<p class="ok-avisado">✔ Pagado ${esc(p.pagado.hora)}${p.pagado.comprobante ? ' · comprobante ' + esc(p.pagado.comprobante) : ''}</p>` : ''}
  </article>`;
}

function abrirTicket(p, mapa) {
  const t = p.ticket || ticketPedido(p, mapa, cfg.descuentoEfectivo), d = $('#dlgTicket');
  const fila = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
  $('#ticket').innerHTML = `<h2>Mercado Wallas</h2><p><b>Pedido #${p.numero}</b><br>${esc([p.dia?.split('-').reverse().join('/'), p.hora].filter(Boolean).join(' '))}</p>
    <p>${esc(p.nombre)}<br>Cel. ${esc(p.celular)}${p.codigo ? `<br>Código de envío ${esc(p.codigo)}` : ''}<br>${p.entrega === 'envio' ? 'Envío: ' + esc(p.direccion) : 'Retira: ' + esc(p.franja || '')}</p>
    <table>${t.lineas.map(l => fila(`${esc(l.cant)} × ${esc(l.nombre)}`, pesos(l.importe))).join('')}
    ${t.descuento ? fila('Subtotal', pesos(t.subtotal)) + fila('Descuento en efectivo', '−' + pesos(t.descuento)) : ''}<tr class="tk-total"><td>Total</td><td>${pesos(t.total)}</td></tr></table>
    <p>${PAGO[p.pago] || 'Pago a convenir'}: ${p.pagado ? `pagado ${esc(p.pagado.hora)}${p.pagado.comprobante ? `<br>Comprobante ${esc(p.pagado.comprobante)}` : ''}` : 'a cobrar'}</p><p class="tk-nota">No válido como factura</p>`;
  d.showModal();
}

export function eventosPedidos(repintar) {
  $('#tkImprimir').addEventListener('click', () => print());
  let cobrando = null;
  $('#formPago').addEventListener('submit', () => {
    const comprobante = $('#comprobante').value.trim().slice(0, 40), n = cobrando;
    cambiar(e => { const p = e.pedidos.find(x => x.numero === n); if (p) p.pagado = { hora: ahora(), comprobante }; });
    toast(`Pago del pedido #${n} registrado`); repintar();
  });
  $('#tablero').addEventListener('click', ev => {
    const m = ev.target.closest('[data-mover]');
    if (m) {
      const n = Number(m.dataset.mover);
      cambiar(e => { const p = e.pedidos.find(x => x.numero === n); if (p) p.estado = m.dataset.a; });
      repintar();
    }
    const k = ev.target.closest('[data-ticket]'), c = ev.target.closest('[data-cobrar]');
    if (k) { const e = leer(); abrirTicket(e.pedidos.find(x => x.numero === Number(k.dataset.ticket)), porId(catalogo(e))); }
    if (c) {
      const p = leer().pedidos.find(x => x.numero === Number(c.dataset.cobrar));
      cobrando = p.numero; $('#pagoTitulo').textContent = `Pago del pedido #${p.numero}: ${PAGO[p.pago] || ''}`; $('#comprobante').value = ''; $('#dlgPago').showModal();
    }
    const a = ev.target.closest('[data-avisar]');
    if (a) {
      const n = Number(a.dataset.avisar);
      cambiar(e => { const p = e.pedidos.find(x => x.numero === n); if (p) { p.avisado = true; if (p.estado === 'armando') p.estado = 'listo'; } });
      if (new URLSearchParams(location.search).has('sinwa')) ev.preventDefault();
      setTimeout(repintar, 50);
    }
  });
}
