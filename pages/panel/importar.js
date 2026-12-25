// Panel · traer la lista del sistema del súper: muestra qué cambia y lo aplica con un toque.
import { $, esc, toast } from '../../ui/dom.js';
import { cambiar } from '../../ui/estado.js';
import { leerCSV, comparar, idNuevo } from '../../lib/importar.js';
import { pesos } from '../../lib/pedido.js';
import { CATEGORIAS } from '../../lib/demo-datos.js';

let ultimo = null;
const rubro = r => CATEGORIAS.find(c => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() === String(r).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()) || 'Almacén';
const hayCambios = r => r.precios.length + r.costos.length + r.sinStock.length + r.conStock.length + r.nuevos.length > 0;

function mostrar(r, archivo) {
  ultimo = r;
  const lista = (t, items, f) => items.length ? `<div class="imp-grupo"><h3>${t} <span class="pill">${items.length}</span></h3><ul>${items.map(f).join('')}</ul></div>` : '';
  $('#impResultado').innerHTML = `
    <p class="imp-resumen"><b>${esc(archivo)}</b>: ${r.leidos} productos leídos${r.errores.length ? `, ${r.errores.length} con error` : ''}.</p>
    ${lista('Precios que cambian', r.precios, x => `<li>${esc(x.nombre)} <span class="muted">${pesos(x.antes)} →</span> <b>${pesos(x.ahora)}</b></li>`)}
    ${lista('Costos que cambian', r.costos, x => `<li>${esc(x.nombre)} <span class="muted">${x.antes ? pesos(x.antes) : 'sin costo'} →</span> <b>${pesos(x.ahora)}</b></li>`)}
    ${lista('Sin stock: se desactivan', r.sinStock, x => `<li>${esc(x.nombre)}</li>`)}
    ${lista('Vuelven a la tienda: hay stock', r.conStock, x => `<li>${esc(x.nombre)}</li>`)}
    ${lista('Productos nuevos', r.nuevos, x => `<li class="imp-nuevo">${x.imagen ? `<img src="${esc(x.imagen)}" alt="" width="48" height="48">` : ''}<span>${esc(x.nombre)} <span class="muted">· ${esc(rubro(x.categoria))}</span></span><b>${pesos(x.precio)}</b></li>`)}
    ${lista('Filas con error', r.errores, x => `<li>Fila ${x.fila}: ${esc(x.motivo)}</li>`)}
    ${hayCambios(r) ? '<button class="btn btn-primario" type="button" id="impAplicar">Aplicar cambios en la tienda</button>' : '<p class="muted">No hay cambios para aplicar.</p>'}`;
}

export function eventosImportar(getCat, repintar) {
  $('#impEjemplo').addEventListener('click', async () => {
    const txt = await (await fetch('datos/lista-sistema-ejemplo.csv')).text();
    mostrar(comparar(leerCSV(txt), getCat()), 'lista-sistema-ejemplo.csv');
  });
  $('#impArchivo').addEventListener('change', async ev => {
    const f = ev.target.files[0];
    if (f) mostrar(comparar(leerCSV(await f.text()), getCat()), f.name);
  });
  $('#importar').addEventListener('click', ev => {
    if (!ev.target.closest('#impAplicar') || !ultimo) return;
    const r = ultimo;
    const pisar = (e, id, campos) => { e.cambios[id] = { ...(e.cambios[id] || {}), ...campos }; };
    cambiar(e => {
      for (const x of r.precios) pisar(e, x.id, { precio: x.ahora });
      for (const x of r.costos) pisar(e, x.id, { costo: x.ahora });
      for (const x of r.sinStock) pisar(e, x.id, { activo: false });
      for (const x of r.conStock) pisar(e, x.id, { activo: true });
      const usados = new Set([...getCat().map(p => p.id), ...(e.importados || []).map(p => p.id)]);
      e.importados = [...(e.importados || []), ...r.nuevos.map(n => ({ id: idNuevo(n, usados), codigo: n.codigo, nombre: n.nombre, cat: rubro(n.categoria), precio: n.precio, costo: n.costo, emoji: '🛒', activo: true, imagen: n.imagen || undefined }))];
    });
    $('#impResultado').innerHTML = `<p class="imp-ok"><b>Listo.</b> ${r.precios.length} precios y ${r.costos.length} costos actualizados, ${r.sinStock.length} sin stock desactivados, ${r.conStock.length} que vuelven a la tienda y ${r.nuevos.length} productos nuevos.</p>`;
    ultimo = null;
    toast('Lista aplicada: la tienda ya la muestra');
    repintar();
  });
}
