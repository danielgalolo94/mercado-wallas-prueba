// Panel · productos: activar/desactivar y ofertas, con efecto inmediato en tienda y TVs.
import { $, esc, toast } from '../../ui/dom.js';
import { cambiar } from '../../ui/estado.js';
import { pesos } from '../../lib/pedido.js';
import { margen } from '../../lib/rentabilidad.js';
import { foto } from '../../ui/foto.js';

export function pintarProductos(cat) {
  const q = $('#buscarProd').value.trim().toLowerCase();
  const f = $('#filtroProd').value;
  const lista = cat.filter(p =>
    (!q || p.nombre.toLowerCase().includes(q)) &&
    (!f || (f === 'activos' && p.activo) || (f === 'inactivos' && !p.activo) || (f === 'ofertas' && p.oferta)));
  $('#tablaProd').innerHTML = lista.map(fila).join('') || '<p class="muted">No hay productos con ese filtro.</p>';
}

function fila(p) {
  const o = p.oferta;
  return `<div class="fila-prod ${p.activo ? '' : 'apagado'}" role="listitem" data-id="${p.id}">
    ${foto(p, 'em')}
    <span class="nom">${esc(p.nombre)}</span>
    <label class="switch"><input type="checkbox" data-activo="${p.id}" ${p.activo ? 'checked' : ''} aria-label="${esc(p.nombre)} ${p.activo ? 'activo' : 'desactivado'}"><span></span></label>
    <span class="det">${esc(p.cat)} · ${pesos(p.precio)}${p.porKg ? ' el kg' : ''} · deja ${pesos(margen(p))} (${Math.round(margen(p) / p.precio * 100)} %) · ${p.activo ? 'a la venta' : 'no se muestra'}</span>
    <div class="ofe">
      <label><input type="checkbox" data-oferta="${p.id}" ${o ? 'checked' : ''}> Oferta</label>
      <input type="number" inputmode="numeric" min="1" step="10" data-precio="${p.id}" value="${o ? o.precio : Math.round(p.precio * 0.85 / 10) * 10}" aria-label="Precio de oferta de ${esc(p.nombre)}" ${o ? '' : 'disabled'}>
      <input type="text" data-etiqueta="${p.id}" value="${esc(o?.etiqueta || '')}" placeholder="Etiqueta (ej. 3x2)" aria-label="Etiqueta de la oferta de ${esc(p.nombre)}" ${o ? '' : 'disabled'} style="width:130px">
    </div>
  </div>`;
}

export function eventosProductos(cat, repintar) {
  $('#buscarProd').addEventListener('input', () => pintarProductos(cat()));
  $('#filtroProd').addEventListener('change', () => pintarProductos(cat()));
  $('#tablaProd').addEventListener('change', ev => {
    const t = ev.target;
    const id = t.dataset.activo || t.dataset.oferta || t.dataset.precio || t.dataset.etiqueta;
    if (!id) return;
    const filaEl = t.closest('.fila-prod');
    if (t.dataset.activo) {
      cambiar(e => { e.cambios[id] = { ...e.cambios[id], activo: t.checked }; });
      toast(t.checked ? 'Producto activado: ya se ve en la tienda' : 'Producto desactivado: ya no se muestra');
    } else {
      const activa = filaEl.querySelector('[data-oferta]').checked;
      const precio = Number(filaEl.querySelector('[data-precio]').value);
      const etiqueta = filaEl.querySelector('[data-etiqueta]').value.trim();
      cambiar(e => { e.cambios[id] = { ...e.cambios[id], oferta: activa && precio > 0 ? { precio, etiqueta } : null }; });
      if (t.dataset.oferta) toast(activa ? 'Oferta publicada en la tienda y las TVs' : 'Oferta quitada');
    }
    repintar({ productos: false });
    const p = cat().find(x => x.id === id);
    filaEl.outerHTML = fila(p);
  });
}
