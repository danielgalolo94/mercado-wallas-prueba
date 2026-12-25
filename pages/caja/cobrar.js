// Cobro: medio de pago, vuelto y cierre de la venta.
import { $, esc } from '../../ui/dom.js';
import { cerrarVenta, leerMonto, MEDIOS, billetes } from '../../lib/caja.js';
import { cobro } from '../../lib/config.js';
import { pesos } from '../../lib/pedido.js';
import { situacion, actualizar, hora, dia } from './datos.js';
import { medir } from '../../ui/medir.js';
import { abrirDialogo } from './dialogos.js';

const monto = () => leerMonto($('#recibido').value);
let repintar = null;
/** La caja avisa que algo cambió en otra pestaña (promo, producto) mientras se cobra. */
export const refrescarCobro = () => repintar?.();
const medio = () => $('[name=medio]:checked').value;

export function cobrar(nro, alCerrar) {
  const { pct } = situacion(nro);
  $('#medios').innerHTML = '<legend>Cómo paga</legend>' + Object.entries(MEDIOS).map(([k, t], i) =>
    `<label><input type="radio" name="medio" value="${k}" ${i ? '' : 'checked'}><span>${esc(t)}${k === 'efectivo' && pct ? `<small>${pct} % menos</small>` : ''}</span></label>`).join('');
  $('#recibido').value = '';

  let mostrado = null, escrito = '';
  const pintar = () => {
    const s = situacion(nro);
    const total = cobro(s.ticket.total, medio(), s.pct).total;
    const efectivo = medio() === 'efectivo';
    $('#cobroTotal').textContent = pesos(total);
    $('#efectivo').hidden = !efectivo;
    $('#billetes').innerHTML = billetes(total).map((b, i) => `<button class="btn" type="button" data-billete="${b}">${i ? pesos(b) : 'Justo'}</button>`).join('');
    const m = monto();
    $('#vuelto').textContent = m !== null && m >= total ? pesos(Math.floor(m - total)) : '–';
    mostrado = total;
    const clave = `${total} ${medio()}`; // sólo se escribe si cambió: dos pestañas no se contestan sin fin
    if (clave !== escrito) { escrito = clave; actualizar(nro, () => ({ fase: 'cobro', cierre: { total, medio: medio() } })); }
  };

  const d = abrirDialogo('#dlgCobro', () => {
    const s = situacion(nro);
    const v = cerrarVenta({ lineas: s.caja.lineas, cat: s.mapa, premios: s.premios, medio: medio(), recibido: monto(), pctEfectivo: s.pct, mostrado });
    if (v.error) { pintar(); return v.error; }
    actualizar(nro, () => ({ lineas: [], ultimo: null, fase: 'gracias', cierre: { total: v.total, medio: v.medio, vuelto: v.vuelto, premio: v.premio } }),
      e => { e.ventasCaja = [...(e.ventasCaja || []), { ...v, id: crypto.randomUUID(), caja: nro, dia: dia(), hora: hora() }].slice(-2000); });
    medir('caja_venta', { medio: v.medio, productos: v.lineas.length, bonus: v.premio?.regla });
  }, () => {
    repintar = null;
    actualizar(nro, c => (c.fase === 'cobro' ? { fase: 'venta', cierre: null } : {}));
    alCerrar();
  });
  $('#medios').onchange = () => { pintar(); $('.cj-error', d).textContent = ''; if (medio() === 'efectivo') $('#recibido').focus(); };
  $('#recibido').oninput = () => {
    const v = $('#recibido').value.replace(/[.\s$]/g, '');
    if (/^\d{1,8}$/.test(v)) $('#recibido').value = Number(v).toLocaleString('es-AR');
    pintar();
  };
  // El punto del teclado numérico vale como coma: si no, 1500.50 se leería 150.050.
  $('#recibido').onbeforeinput = ev => { if (ev.data === '.') { ev.preventDefault(); $('#recibido').setRangeText(',', $('#recibido').selectionStart, $('#recibido').selectionEnd, 'end'); } };
  $('#billetes').onclick = ev => {
    const b = ev.target.closest('[data-billete]');
    if (b) { $('#recibido').value = Number(b.dataset.billete).toLocaleString('es-AR'); pintar(); $('[type=submit]', d).focus(); }
  };
  repintar = pintar;
  pintar();
  $('#recibido').focus();
}
