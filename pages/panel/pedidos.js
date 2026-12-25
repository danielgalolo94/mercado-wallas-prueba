// Panel · pedidos: tablero Nuevo → Armando → Listo y aviso por WhatsApp al cliente.
import { $, esc, toast } from '../../ui/dom.js';
import { cambiar, porId } from '../../ui/estado.js';
import { totales, pesos, mensajeListo, linkWhatsApp, celularWA } from '../../lib/pedido.js';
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
  const facturado = e.pedidos.reduce((s, p) => s + totales(p.lineas, mapa).total, 0);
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
  const t = cobro(totales(p.lineas, mapa).total, p.pago, cfg.descuentoEfectivo);
  // Un solo toque: "Listo y avisar" pasa el pedido a Listos y abre WhatsApp con el teléfono que lo pidió.
  const wa = (texto, clase) => `<a class="btn ${clase}" data-avisar="${p.numero}" href="${linkWhatsApp(celularWA(p.celular), mensajeListo(p, cfg))}" target="_blank" rel="noopener">${texto}</a>`;
  const aviso = c.id !== 'listo' ? '' : p.avisado ? `<span class="ok-avisado">✔ Cliente avisado</span>${wa('Avisar de nuevo', '')}` : wa('Avisar por WhatsApp', 'btn-wa');
  const seguir = c.id === 'armando' ? wa('Listo y avisar', 'btn-wa')
    : `<button class="btn ${c.id === 'listo' ? '' : 'btn-primario'}" type="button" data-mover="${p.numero}" data-a="${c.sig}">${c.accion}</button>`;
  return `<article class="ped">
    <div class="ped-cab"><b>#${p.numero} · ${esc(p.nombre)}</b><span class="muted">${esc(p.hora)}</span></div>
    <ul>${p.lineas.map(l => `<li>${l.cant} × ${esc(mapa[l.id]?.nombre || l.id)}</li>`).join('')}</ul>
    <div class="meta"><b>${pesos(t.total)}</b><span>${ENTREGA[p.entrega] || ''}${p.entrega === 'retiro' && p.franja ? ' · ' + esc(p.franja) : ''}</span><span>Avisar al ${esc(p.celular)}</span><span>${PAGO[p.pago] || ''}</span><span>${REEMPLAZO[p.reemplazo] || ''}</span></div>
    ${p.entrega === 'envio' && p.direccion ? `<div class="meta">${esc(p.direccion)}</div>` : ''}
    <div class="acciones">${aviso}${seguir}</div>
  </article>`;
}

export function eventosPedidos(repintar) {
  $('#tablero').addEventListener('click', ev => {
    const m = ev.target.closest('[data-mover]');
    if (m) {
      const n = Number(m.dataset.mover);
      cambiar(e => { const p = e.pedidos.find(x => x.numero === n); if (p) p.estado = m.dataset.a; });
      repintar();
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
