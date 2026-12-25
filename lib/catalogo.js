// Catálogo: cambios del panel (activar/desactivar, ofertas) y armado de las diapositivas de la TV.

export function aplicarCambios(catalogo, cambios = {}) {
  return catalogo.map(p => {
    const c = cambios[p.id];
    if (!c) return { ...p };
    const n = { ...p };
    if (typeof c.activo === 'boolean') n.activo = c.activo;
    if (typeof c.precio === 'number' && c.precio > 0) n.precio = c.precio;
    if (typeof c.costo === 'number' && c.costo > 0) n.costo = c.costo;
    if ('oferta' in c) {
      if (c.oferta && c.oferta.precio > 0) n.oferta = { ...c.oferta };
      else delete n.oferta;
    }
    return n;
  });
}

export const visibles = cat => cat.filter(p => p.activo);
export const ofertas = cat => cat.filter(p => p.activo && p.oferta && p.oferta.precio < p.precio);

/**
 * @param {object[]} catalogo
 * @param {{muestra?:'ofertas'|'todo', categoria?:string, porDiapositiva?:number, avisoWhatsApp?:boolean}} cfg
 */
export function diapositivasTV(catalogo, { muestra = 'ofertas', categoria = '', porDiapositiva = 4, avisoWhatsApp = false, video = false, destacados = [] } = {}) {
  if (muestra === 'video') return [{ tipo: 'video', productos: [] }];
  let lista = muestra === 'auto' ? destacados.filter(p => p.activo) : muestra === 'ofertas' ? ofertas(catalogo) : visibles(catalogo);
  if (categoria) lista = lista.filter(p => p.cat === categoria);
  const out = [];
  for (let i = 0; i < lista.length; i += porDiapositiva) {
    out.push({ tipo: 'productos', productos: lista.slice(i, i + porDiapositiva) });
  }
  if (!out.length && !video) out.push({ tipo: 'vacia', productos: [] });
  if (avisoWhatsApp) out.push({ tipo: 'whatsapp', productos: [] });
  if (video) out.push({ tipo: 'video', productos: [] });
  return out;
}
