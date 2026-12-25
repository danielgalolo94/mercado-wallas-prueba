// Configuración del comercio: WhatsApp de pedidos, reclamos, alias y descuento en efectivo.
import { $, esc, toast } from '../../ui/dom.js';
import { cambiar } from '../../ui/estado.js';
import { validarConfig, cobro, WA_DG } from '../../lib/config.js';
import { mensajePedido, pesos, linkWhatsApp } from '../../lib/pedido.js';
import { contactosParaOfertas } from '../../lib/medicion.js';
import { textoHorario, HORARIO_WALLAS } from '../../lib/horario.js';

const aHora = n => `${String(Math.floor(n)).padStart(2, '0')}:${String(Math.round(n % 1 * 60)).padStart(2, '0')}`;
const deHora = s => { if (!s) return null; const [h, m] = s.split(':').map(Number); return h + m / 60; };
const PARES = [['m1', 'm2'], ['t1', 't2'], ['d1', 'd2']];

const CAMPOS = ['whatsapp', 'reclamos', 'alias', 'titular', 'descuentoEfectivo', 'horario'];

function pintarCombo(e) {
  const n = contactosParaOfertas(e.pedidos).length;
  $('#comboClientes').textContent = n ? `Hoy tenés ${n} ${n === 1 ? 'cliente que aceptó' : 'clientes que aceptaron'} recibir ofertas.` : 'Se arma sola con los clientes que acepten recibir ofertas al hacer su pedido.';
  $('#comboPedir').href = linkWhatsApp(WA_DG, 'Hola Daniel, quiero información del combo de información para Mercado Wallas.');
}

export function pintarConfiguracion(e, cat) {
  pintarCombo(e);
  const f = $('#formConfig');
  if (f.contains(document.activeElement)) return; // no pisar lo que se está escribiendo
  for (const c of CAMPOS) f.elements[c].value = e.config[c] ?? '';
  const t = e.config.turnos || HORARIO_WALLAS;
  const val = [t.semana[0], t.semana[1], t.domingo[0]];
  PARES.forEach(([a, b], i) => { f.elements[a].value = val[i] ? aHora(val[i][0]) : ''; f.elements[b].value = val[i] ? aHora(val[i][1]) : ''; });
  $('#horarioTexto').textContent = textoHorario(t);
  vista(e.config, cat);
}

function leerForm() {
  const f = $('#formConfig');
  const c = Object.fromEntries(CAMPOS.map(k => [k, f.elements[k].value.trim()]));
  c.descuentoEfectivo = c.descuentoEfectivo === '' ? 0 : Number(c.descuentoEfectivo);
  const tr = PARES.map(([a, b]) => [deHora(f.elements[a].value), deHora(f.elements[b].value)]).map(x => (x[0] === null || x[1] === null ? null : x));
  c.turnos = { semana: [tr[0], tr[1]].filter(Boolean), domingo: tr[2] ? [tr[2]] : [] };
  c.horario = textoHorario(c.turnos);
  return c;
}

function vista(cfg, cat) {
  const ej = { numero: 1050, nombre: 'Sofía (ejemplo)', entrega: 'retiro', franja: 'De 19 a 20 h', reemplazo: 'similar', pago: 'efectivo', lineas: [{ id: 'leche', cant: 2 }, { id: 'cafe', cant: 1 }] };
  const mapa = Object.fromEntries(cat.map(p => [p.id, p]));
  $('#vistaEfectivo').textContent = mensajePedido(ej, mapa, cfg);
  $('#vistaTransf').textContent = mensajePedido({ ...ej, pago: 'transferencia' }, mapa, cfg);
  const ejemplo = cobro(10000, 'efectivo', cfg.descuentoEfectivo);
  $('#ejemploDescuento').textContent = ejemplo.descuento ? `Un pedido de ${pesos(10000)} pagado en efectivo queda en ${pesos(ejemplo.total)}.` : 'Sin descuento por efectivo.';
}

export function eventosConfiguracion(getCat) {
  const f = $('#formConfig');
  f.addEventListener('input', () => { const c = leerForm(); vista(c, getCat()); $('#horarioTexto').textContent = c.horario; });
  f.addEventListener('submit', ev => {
    ev.preventDefault();
    const c = leerForm();
    const errores = validarConfig(c);
    f.querySelectorAll('.error').forEach(x => { x.textContent = ''; });
    f.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    for (const e of errores) {
      f.elements[e.campo]?.setAttribute('aria-invalid', 'true');
      $(`#err-${e.campo}`).textContent = e.error;
    }
    if (errores.length) { (f.elements[errores[0].campo] || f.elements.m1).focus(); return; }
    cambiar(e => { e.config = c; });
    toast('Configuración guardada. La tienda ya la usa.');
  });
}
