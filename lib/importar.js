// Importar la lista del sistema que el súper ya usa (exportada a CSV / Excel guardado como CSV). Lógica pura.

/** Lee un CSV con ; o , (el que aparezca en el encabezado), con comillas. Devuelve objetos por fila. */
export function leerCSV(texto) {
  const lineas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  if (!lineas.length) return [];
  const sep = (lineas[0].match(/;/g) || []).length >= (lineas[0].match(/,/g) || []).length ? ';' : ',';
  const partir = l => {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (ch === sep && !q) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.map(x => x.trim());
  };
  const cab = partir(lineas[0]);
  return lineas.slice(1).map(l => { const v = partir(l); return Object.fromEntries(cab.map((c, i) => [c, v[i] ?? ''])); });
}

const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const SINONIMOS = {
  codigo: ['codigo', 'cod', 'codbarra', 'codigodebarras', 'ean', 'sku', 'plu', 'id'],
  nombre: ['nombre', 'descripcion', 'producto', 'articulo', 'detalle'],
  precio: ['precio', 'pventa', 'precioventa', 'preciofinal', 'pvp', 'importe'],
  costo: ['costo', 'pcosto', 'preciocosto', 'costounitario', 'costoneto', 'ultimocosto', 'pcompra', 'preciocompra'],
  categoria: ['categoria', 'rubro', 'seccion', 'familia', 'departamento'],
  stock: ['stock', 'existencia', 'cantidad', 'disponible'],
  imagen: ['imagen', 'foto', 'url', 'imagenurl', 'urlimagen'],
};

/** Encuentra qué columna del archivo es cada dato. */
export function mapearColumnas(columnas) {
  const m = {};
  for (const [campo, nombres] of Object.entries(SINONIMOS)) {
    const c = columnas.find(col => nombres.includes(norm(col)));
    if (c) m[campo] = c;
  }
  return m;
}

/** "1.500,00" -> 1500 · "3200" -> 3200 · "9.800" -> 9800 · texto -> NaN */
export function aNumero(s) {
  let t = String(s || '').replace(/[$\s]/g, '');
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(/[.,](?=\d{3}(\D|$))/g, '');
  return t === '' ? NaN : Number(t);
}

/**
 * Compara el archivo con el catálogo: precios y costos que cambian, productos que se quedan sin stock
 * o lo recuperan, nuevos y filas con error. Sin columna de costo o de stock, esos datos no se tocan.
 */
export function comparar(filas, catalogo) {
  const m = mapearColumnas([...new Set(filas.flatMap(f => Object.keys(f)))]);
  const porCodigo = new Map(catalogo.filter(p => p.codigo).map(p => [String(p.codigo), p]));
  const porNombre = new Map(catalogo.map(p => [norm(p.nombre), p]));
  const r = { leidos: filas.length, precios: [], costos: [], sinStock: [], conStock: [], nuevos: [], errores: [] };
  filas.forEach((f, i) => {
    const nombre = f[m.nombre] || '', precio = aNumero(f[m.precio]);
    if (!nombre || !(precio > 0)) { r.errores.push({ fila: i + 2, motivo: 'Sin nombre o sin precio' }); return; }
    const p = porCodigo.get(String(f[m.codigo] || '')) || porNombre.get(norm(nombre));
    const stock = m.stock ? aNumero(f[m.stock]) : NaN;
    const costo = m.costo ? aNumero(f[m.costo]) : NaN;
    if (!p) {
      r.nuevos.push({ codigo: f[m.codigo] || '', nombre, precio, categoria: f[m.categoria] || '', imagen: f[m.imagen] || '', costo: costo > 0 ? costo : undefined });
      return;
    }
    if (precio !== p.precio) r.precios.push({ id: p.id, nombre: p.nombre, antes: p.precio, ahora: precio });
    if (costo > 0 && costo !== p.costo) r.costos.push({ id: p.id, nombre: p.nombre, antes: p.costo, ahora: costo });
    if (stock <= 0 && p.activo) r.sinStock.push({ id: p.id, nombre: p.nombre });
    if (stock > 0 && !p.activo) r.conStock.push({ id: p.id, nombre: p.nombre });
  });
  return r;
}

/**
 * Id para un producto nuevo: el nombre de su imagen, si no su código, si no su nombre.
 * Nunca repite uno de `usados` (se le suma el nuevo id, así que sirve para todo un lote).
 */
export function idNuevo(n, usados) {
  const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const base = (n.imagen || '').match(/([\w-]+)\.\w+$/)?.[1]
    || (n.codigo ? 'imp' + slug(n.codigo) : 'imp-' + (slug(n.nombre) || 'producto'));
  let id = base;
  for (let k = 2; usados.has(id); k++) id = `${base}-${k}`;
  usados.add(id);
  return id;
}
