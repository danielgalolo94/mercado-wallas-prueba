// Ventanas de la caja: peso, permiso del encargado y resumen.
import { $, esc } from '../../ui/dom.js';
import { leer } from '../../ui/estado.js';
import { leerEntrada, resumenCaja, MEDIOS } from '../../lib/caja.js';
import { pesos } from '../../lib/pedido.js';
import { dia } from './datos.js';

export const MAX_KG = 30;
const CLAVE_EJEMPLO = '1234'; // sólo para la maqueta: en producción valida el servidor

let cerradoEn = -1e9;
// El segundo clic de un doble clic en "Cerrar venta" caería sobre lo que quedó debajo.
document.addEventListener('click', ev => { if (ev.detail > 1 && performance.now() - cerradoEn < 500) { ev.stopPropagation(); ev.preventDefault(); } }, true);

export const hayDialogo = () => Boolean(document.querySelector('dialog[open]'));

// Al cerrar una ventana, Chrome y Edge devuelven el foco al campo pero sin cursor: se ve activo y no escribe. Soltarlo obliga a enfocar de nuevo.
const soltarFoco = () => document.activeElement?.blur();

export function abrirDialogo(id, alEnviar, alCerrar) {
  const d = $(id), f = $('form', d), err = $('.cj-error', d);
  if (err) err.textContent = '';
  f.onsubmit = ev => {
    ev.preventDefault();
    const error = alEnviar?.();
    if (error) { err.textContent = error; $('input:not([type=radio])', d)?.select(); }
    else { d.onclose = null; d.close(); soltarFoco(); cerradoEn = performance.now(); alCerrar?.(); } // en el acto: el evento close llega tarde y se perdería un escaneo
  };
  d.onclose = alCerrar;
  d.showModal();
  return d;
}

export function pedirPeso(p, listo, alCerrar) {
  $('#pesoTit').textContent = `${p.nombre}`;
  $('#peso').value = '';
  abrirDialogo('#dlgPeso', () => {
    const x = leerEntrada(`${$('#peso').value.trim()}*x`);
    if (!x || x.error || !x.cant) return 'Escribí los kilos. Por ejemplo, 0,750.';
    if (x.cant > MAX_KG) return `Son ${x.cant.toLocaleString('es-AR')} kg. Se cargan hasta ${MAX_KG} por vez.`;
    listo(x.cant);
  }, alCerrar);
  $('#peso').focus();
}

export function pedirPermiso(titulo, listo, alCerrar) {
  $('#permisoTit').textContent = titulo;
  $('#clave').value = '';
  abrirDialogo('#dlgPermiso', () => {
    if ($('#clave').value !== CLAVE_EJEMPLO) return 'La clave no coincide.';
    listo();
  }, alCerrar);
  $('#clave').focus();
}

export function mostrarResumen(nro, alCerrar) {
  const e = leer();
  const r = resumenCaja(e.ventasCaja || [], e.anulaciones || [], nro, dia());
  $('#cierreTit').textContent = `Caja ${nro}, hoy`;
  const fila = (a, b) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`;
  $('#cierre').innerHTML = fila('Vendido', pesos(r.total)) + fila('Tickets', r.tickets) + fila('Ticket promedio', pesos(r.promedio))
    + Object.entries(r.medios).map(([m, v]) => fila(MEDIOS[m], pesos(v))).join('')
    + fila(`Premios entregados (${r.premios.cantidad})`, pesos(r.premios.monto))
    + fila(`Anulado con permiso (${r.anulaciones.cantidad})`, pesos(r.anulaciones.monto));
  abrirDialogo('#dlgCierre', null, alCerrar);
}
