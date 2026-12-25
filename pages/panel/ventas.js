// Panel · Ventas: hoy, qué se vende, financiero y reposición. Datos DE EJEMPLO.
import { $, esc, toast } from '../../ui/dom.js';
import { porId, POPULARIDAD } from '../../ui/estado.js';
import { HORARIO_WALLAS } from '../../lib/horario.js';
import { resumen, porHora, ranking, porMedio, pedidoSugerido, ticketsDeEjemplo, porRubro, comparar, compararRubros, diasDelPeriodo } from '../../lib/ventas.js';
import { pesos } from '../../lib/pedido.js';
import { foto } from '../../ui/foto.js';

// Proveedores DE EJEMPLO por rubro: cada cuántos días entregan y bulto típico.
const PROVEEDOR = {
  'Lácteos': { nombre: 'Distribuidora láctea (ejemplo)', cada: 2, bulto: 12 },
  'Panadería': { nombre: 'Panadería (ejemplo)', cada: 1, bulto: 6 },
  'Almacén': { nombre: 'Mayorista (ejemplo)', cada: 3, bulto: 12 },
  'Carnicería': { nombre: 'Frigorífico (ejemplo)', cada: 2, bulto: 5 },
  'Verdulería': { nombre: 'Mercado frutihortícola (ejemplo)', cada: 2, bulto: 5 },
  'Bebidas': { nombre: 'Distribuidora de bebidas (ejemplo)', cada: 4, bulto: 6 },
  'Limpieza': { nombre: 'Mayorista (ejemplo)', cada: 3, bulto: 12 },
  'Perfumería': { nombre: 'Mayorista (ejemplo)', cada: 3, bulto: 12 },
};
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MEDIOS = { efectivo: 'Efectivo (con descuento)', transferencia: 'Transferencia', tarjeta: 'Tarjeta' };

// Día DE EJEMPLO determinista: temporada fuerte en enero, floja en invierno; findes con más gente; cada año un poco más.
const BASE_MES = [160, 140, 70, 40, 30, 28, 45, 30, 30, 35, 45, 90];
const AÑO = { 2025: 0.85, 2026: 0.92, 2027: 1 };
const memo = new Map();
function diaEjemplo(f, cat, clave) {
  const k = clave + '|' + f.toDateString();
  if (memo.has(k)) return memo.get(k);
  const dom = f.getDay() === 0, finde = f.getDay() === 6 || dom;
  const turnos = dom ? HORARIO_WALLAS.domingo : HORARIO_WALLAS.semana;
  const cantidad = Math.round(BASE_MES[f.getMonth()] * (AÑO[f.getFullYear()] ?? 1) * (finde ? 1.3 : 1) * (dom ? 0.7 : 1));
  const lista = ticketsDeEjemplo({ catalogo: cat, turnos, semilla: f.getFullYear() * 10000 + (f.getMonth() + 1) * 100 + f.getDate(), cantidad, peso: POPULARIDAD });
  const d = { fecha: new Date(f), turnos, lista, ...resumen(lista) };
  memo.set(k, d);
  return d;
}

// Cada tabla en su contenedor con scroll, para que en celular no ensanche la página.
const conScroll = html => html.replace(/<table class="tabla-rent">/g, '<div class="tabla-scroll"><table class="tabla-rent">').replace(/<\/table>/g, '</table></div>');

let cache = null;
function datos(cat) {
  const clave = cat.map(p => p.id + (p.activo ? 1 : 0)).join();
  if (cache && cache.clave === clave) return cache;
  // 14 días de temporada de ejemplo que terminan un sábado; findes con más movimiento.
  const fin = new Date(2027, 0, 16);
  const dias = [];
  for (let k = 13; k >= 0; k--) { const f = new Date(fin); f.setDate(fin.getDate() - k); dias.push(diaEjemplo(f, cat, clave)); }
  return (cache = { clave, dias, cat });
}

function barras(filas, { alto = 140, etiqueta, valor, cerrado }) {
  const max = Math.max(1, ...filas.map(valor));
  return `<div class="vt-barras" role="img" aria-label="Gráfico de barras">${filas.map(f => {
    const c = cerrado && cerrado(f);
    const h = c ? alto : Math.max(2, Math.round(valor(f) / max * alto));
    return `<div class="vt-col${c ? ' cerrado' : ''}" title="${esc(etiqueta(f))}: ${c ? 'cerrado' : pesos(valor(f))}">
      <i style="height:${h}px"></i><small>${esc(etiqueta(f))}</small>${c ? '<em>cerrado</em>' : ''}</div>`;
  }).join('')}</div>`;
}

export function pintarVentas(e, cat) {
  if (!$('#sec-ventas')) return;
  const m = porId(cat);
  const { dias } = datos(cat);
  const hoy = dias.at(-1), semanaPasada = dias.at(-8);
  const dif = semanaPasada.ventas ? (hoy.ventas / semanaPasada.ventas - 1) : 0;

  $('#vtHoy').innerHTML = [
    [pesos(hoy.ventas), `vendido hoy · ${dif >= 0 ? '+' : ''}${Math.round(dif * 100)} % vs. el sábado pasado`],
    [pesos(hoy.ganancia), `ganancia (${Math.round(hoy.margen * 100)} % de margen)`],
    [hoy.tickets.toLocaleString('es-AR'), 'tickets'],
    [pesos(hoy.ticketPromedio), 'ticket promedio'],
  ].map(([n, t]) => `<div class="kpi"><b>${n}</b><span>${t}</span></div>`).join('');

  $('#vtHoras').innerHTML = barras(porHora(hoy.lista, hoy.turnos), {
    etiqueta: f => f.hora + ' h', valor: f => f.total, cerrado: f => !f.abierto,
  });
  $('#vtDias').innerHTML = barras(dias, {
    alto: 110, etiqueta: d => `${DIAS[d.fecha.getDay()]} ${d.fecha.getDate()}`, valor: d => d.ventas,
  });

  const todos = dias.flatMap(d => d.lista);
  const fila = r => m[r.id] ? `<tr><td><span class="vt-prod">${foto(m[r.id], 'em')}<span>${esc(m[r.id].nombre)}</span></span></td><td class="n">${r.unidades.toLocaleString('es-AR')}</td><td class="n">${pesos(r.pesos)}</td><td class="n"><b>${pesos(r.ganancia)}</b></td></tr>` : '';
  const orden = $('#vtOrden').value;
  const abiertos = new Set([...document.querySelectorAll('#vtRubros details[open]')].map(d => d.dataset.rubro));
  const rubros = porRubro(todos, m, orden);
  const total = rubros.reduce((s, x) => s + x[orden], 0) || 1;
  const fmt = x => orden === 'unidades' ? x.toLocaleString('es-AR') : pesos(x);
  $('#vtRubros').innerHTML = rubros.map(x => `<details data-rubro="${esc(x.rubro)}"${abiertos.has(x.rubro) ? ' open' : ''}>
      <summary><span class="vt-rub">${esc(x.rubro)}</span>
        <span class="vt-rub-barra" aria-hidden="true"><i style="width:${Math.round(x[orden] / total * 100)}%"></i></span>
        <span class="n">${Math.round(x[orden] / total * 100)} %</span>
        <span class="n"><b>${fmt(x[orden])}</b></span>
        <small class="muted">${x.productos.length} productos · ${x.unidades.toLocaleString('es-AR')} u. · ${pesos(x.pesos)} · gana ${pesos(x.ganancia)}</small></summary>
      <div class="tabla-scroll"><table class="tabla-rent"><thead><tr><th>Producto</th><th class="n">Unidades</th><th class="n">Vendido</th><th class="n">Ganancia</th></tr></thead>
      <tbody>${x.productos.map(fila).join('')}</tbody></table></div></details>`).join('')
    + `<div class="vt-total"><span>Total 14 días</span><b>${fmt(total)}</b></div>`;
  const vendidos = new Set(ranking(todos).map(r => r.id));
  const quietos = cat.filter(p => p.activo && !vendidos.has(p.id));
  $('#vtQuietos').textContent = quietos.length ? `Sin movimiento en 14 días: ${quietos.map(p => p.nombre).join(', ')}.` : 'Todos los productos activos se vendieron en los últimos 14 días.';

  const r14 = resumen(todos);
  const medios = porMedio(todos);
  const descuentoEf = Math.round((medios.efectivo || 0) * 0.10);   // 10 % en efectivo (de la configuración de ejemplo)
  $('#vtFinanciero').innerHTML = conScroll(`
    <table class="tabla-rent"><tbody>
      <tr><td>Ventas (14 días)</td><td class="n"><b>${pesos(r14.ventas)}</b></td></tr>
      <tr><td>Costo de mercadería</td><td class="n">− ${pesos(r14.costo)}</td></tr>
      <tr><td>Ganancia bruta</td><td class="n"><b>${pesos(r14.ganancia)}</b> (${Math.round(r14.margen * 100)} %)</td></tr>
      <tr><td>Lo que costó el descuento en efectivo</td><td class="n">− ${pesos(descuentoEf)}</td></tr>
    </tbody></table>
    <table class="tabla-rent"><thead><tr><th>Medio de pago</th><th class="n">Vendido</th><th class="n">Parte</th></tr></thead><tbody>
      ${Object.entries(medios).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${MEDIOS[k] || k}</td><td class="n">${pesos(v)}</td><td class="n">${Math.round(v / r14.ventas * 100)} %</td></tr>`).join('')}
    </tbody></table>`);

  // Reposición: venta diaria = promedio de 14 días; stock de ejemplo = 2 días de venta (determinista).
  const grupos = {};
  for (const r of ranking(todos)) {
    const p = m[r.id]; if (!p) continue;
    const prov = PROVEEDOR[p.cat] || PROVEEDOR['Almacén'];
    const ventaDiaria = r.unidades / 14;
    const stock = Math.round(ventaDiaria * (1.2 + (r.id.length % 4) * 0.4));
    const top = r.unidades >= ranking(todos)[Math.min(9, vendidos.size - 1)].unidades;
    const cant = pedidoSugerido({ ventaDiaria, diasHastaEntrega: prov.cada, diasSeguridad: top ? 1 : 0.5, stock, bulto: prov.bulto });
    if (!cant) continue;
    (grupos[prov.nombre] ||= []).push({ p, cant, stock, ventaDiaria, cubre: stock / ventaDiaria });
  }
  $('#vtPedido').innerHTML = Object.entries(grupos).map(([prov, items]) => `
    <div class="vt-prov"><h3>${esc(prov)}</h3><table class="tabla-rent"><thead><tr><th>Producto</th><th class="n">Hay</th><th class="n">Alcanza</th><th class="n">Pedir</th></tr></thead><tbody>
    ${items.sort((x, y) => x.cubre - y.cubre).slice(0, 8).map(i => `<tr><td>${esc(i.p.nombre)}<br><small class="muted">salen ${i.ventaDiaria.toFixed(1).replace('.', ',')} por día</small></td><td class="n">${i.stock}</td>
      <td class="n">${i.cubre < 1.5 ? '<span class="pill alerta">⚠ ' : ''}${i.cubre.toFixed(1).replace('.', ',')} días${i.cubre < 1.5 ? '</span>' : ''}</td><td class="n"><b>${i.cant}</b></td></tr>`).join('')}
    </tbody></table>${items.length > 8 ? `<p class="muted chico">y ${items.length - 8} productos más en el mensaje</p>` : ''}
    <button type="button" class="btn" data-wa-prov="${esc(prov)}">Preparar mensaje para ${esc(prov.replace(' (ejemplo)', ''))}</button></div>`).join('');
  cache.grupos = grupos;
  if ($('#h2hA') && !$('#h2hA').value) tipoH2H(); else pintarH2H();
}

// Head to head: valores por defecto según el tipo de período.
const H2H = { dia: ['2027-01-16', '2026-01-17'], mes: ['2027-01', '2026-01'], anio: ['2026', '2025'] };
const ETIQ = { ventas: 'Ventas', ganancia: 'Ganancia', tickets: 'Tickets', ticketPromedio: 'Ticket promedio' };
function nombrePeriodo(tipo, v) {
  const d = diasDelPeriodo(tipo, v)[0];
  if (tipo === 'dia') return `${DIAS[d.getDay()]} ${d.toLocaleDateString('es-AR')}`;
  if (tipo === 'mes') return d.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
  return String(d.getFullYear());
}
function periodo(tipo, v, cat, clave, m) {
  const dias = diasDelPeriodo(tipo, v).map(f => diaEjemplo(f, cat, clave));
  const lista = dias.flatMap(d => d.lista);
  return { res: resumen(lista), rubros: porRubro(lista, m, 'pesos') };
}
export function pintarH2H() {
  if (!cache) return;
  const tipo = $('#h2hTipo').value, a = $('#h2hA').value, b = $('#h2hB').value;
  if (!a || !b) return;
  const m = porId(cache.cat);
  const A = periodo(tipo, a, cache.cat, cache.clave, m), B = periodo(tipo, b, cache.cat, cache.clave, m);
  const pct = x => x == null ? '—' : `${x >= 0 ? '▲ +' : '▼ '}${Math.round(x * 100)} %`;
  const val = (k, x) => k === 'tickets' ? x.toLocaleString('es-AR') : pesos(x);
  const cab = `<thead><tr><th></th><th class="n">${esc(nombrePeriodo(tipo, a))}</th><th class="n">${esc(nombrePeriodo(tipo, b))}</th><th class="n">Diferencia</th></tr></thead>`;
  $('#h2hTabla').innerHTML = conScroll(`<table class="tabla-rent">${cab}<tbody>${comparar(A.res, B.res).map(f => `<tr><td>${ETIQ[f.clave]}</td><td class="n"><b>${val(f.clave, f.a)}</b></td><td class="n">${val(f.clave, f.b)}</td>
      <td class="n"><span class="vt-dif ${f.dif >= 0 ? 'sube' : 'baja'}">${pct(f.pct)}</span></td></tr>`).join('')}</tbody></table>
    <table class="tabla-rent">${cab.replace('<th></th>', '<th>Rubro</th>')}<tbody>${compararRubros(A.rubros, B.rubros).map(f => `<tr><td>${esc(f.rubro)}</td><td class="n">${pesos(f.a)}</td><td class="n">${pesos(f.b)}</td>
      <td class="n"><span class="vt-dif ${f.dif >= 0 ? 'sube' : 'baja'}">${pct(f.pct)}</span></td></tr>`).join('')}</tbody></table>`);
}
function tipoH2H() {
  const t = $('#h2hTipo').value;
  const input = { dia: 'date', mes: 'month', anio: 'number' }[t];
  for (const [id, v] of [['#h2hA', H2H[t][0]], ['#h2hB', H2H[t][1]]]) {
    const el = $(id); el.type = input; el.value = v;
    if (t === 'anio') { el.min = 2025; el.max = 2027; } else { el.removeAttribute('min'); el.removeAttribute('max'); }
  }
  pintarH2H();
}

export function eventosVentas(cat) {
  $('#vtOrden')?.addEventListener('change', () => pintarVentasDesde(cat));
  $('#h2hTipo')?.addEventListener('change', tipoH2H);
  $('#h2hA')?.addEventListener('change', pintarH2H);
  $('#h2hB')?.addEventListener('change', pintarH2H);
  $('#vtPedido')?.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-wa-prov]'); if (!b || !cache?.grupos) return;
    const items = cache.grupos[b.dataset.waProv] || [];
    const texto = `Hola, soy de Mercado Wallas. Pedido para la próxima entrega:\n${items.map(i => `• ${i.p.nombre}: ${i.cant}`).join('\n')}\nGracias`;
    try { await navigator.clipboard.writeText(texto); toast('Mensaje copiado: revisalo y mandalo vos por WhatsApp'); }
    catch { toast('Mensaje listo (demo): revisalo antes de mandarlo'); }
  });
}
function pintarVentasDesde(cat) { const c = cat(); pintarVentas(null, c); }
