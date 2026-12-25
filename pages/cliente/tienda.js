// Tienda del cliente: catálogo, ofertas, carrito, sugerencias y envío por WhatsApp.
import { $, esc, ahora, toast } from '../../ui/dom.js';
import { iniciarTema } from '../../ui/tema.js';
import { leer, cambiar, catalogo, porId, escuchar, WA_COMERCIO } from '../../ui/estado.js';
import { CATEGORIAS, KITS } from '../../lib/demo-datos.js';
import { visibles, ofertas } from '../../lib/catalogo.js';
import { calcularPremio, bonusCompra } from '../../lib/premios.js';
import { franjasDelDia, tomaPedidos, HORARIO_WALLAS } from '../../lib/horario.js';
import { totales, pesos, precioFinal, mensajePedido, mensajeListo, faltaParaEnviar, linkWhatsApp, franjasRetiro, agregarKit, siguiente, hayPeso, ticketPedido, textoPct, AVISO_PESO } from '../../lib/pedido.js';
import { medir, midiendo } from '../../ui/medir.js';
import { itemsGA } from '../../lib/medicion.js';
import { NUBE } from '../../ui/modo.js';
import { enviarPedido } from '../../ui/nube.js';
import { tarjeta, control } from './tarjeta.js';
import { mostrarSugerencias, olvidos, miniTarjeta, aceptada } from './sugerencias.js';
import { foto } from '../../ui/foto.js';

iniciarTema($('#tema'));

let cat = catalogo();
let mapa = porId(cat);
let categoria = '';
let carrito = JSON.parse(localStorage.getItem('wallace-carrito') || '[]');

// El total no se muestra mientras compran: sale al tocar "Calcular el total" y se oculta si después cambia el pedido.
let calculado = '', bonusVisto = '';
const huella = () => JSON.stringify(lineasValidas());
const totalALaVista = () => carrito.length > 0 && calculado === huella();
const premioDe = lineas => calcularPremio(lineas, mapa, leer().premios).premio;
const ticketDe = d => ticketPedido(d, mapa, leer().config.descuentoEfectivo, premioDe(d.lineas));

const NOMBRES_FALTA = { total: 'calcular el total', productos: 'elegí productos', hora: 'a qué hora pasás', nombre: 'tu nombre', celular: 'tu celular con característica', direccion: 'la dirección' };
const cantDe = id => carrito.find(l => l.id === id)?.cant || 0;
const lineasValidas = () => carrito.filter(l => mapa[l.id]?.activo);
const guardarCarrito = () => localStorage.setItem('wallace-carrito', JSON.stringify(carrito));

function sumar(id, delta) {
  const antes = cantDe(id);
  const l = carrito.find(x => x.id === id);
  const cant = siguiente(mapa[id], antes, delta);
  if (l) l.cant = cant; else if (cant > 0) carrito.push({ id, cant });
  carrito = carrito.filter(x => x.cant > 0);
  guardarCarrito();
  pintar();
  medir(delta > 0 ? 'add_to_cart' : 'remove_from_cart', { currency: 'ARS', items: itemsGA([{ id, cant: Math.abs(cant - antes) }], mapa) });
  if (antes === 0 && delta > 0) mostrarSugerencias(id, carrito.map(x => x.id), mapa);
}

function pintarKits() {
  $('#kits').innerHTML = KITS.map(k => {
    const ids = k.ids.filter(id => mapa[id]?.activo);
    const total = ids.reduce((s, id) => s + precioFinal(mapa[id]), 0);
    return `<button class="kit" type="button" data-kit="${k.id}"><span class="kit-em" aria-hidden="true">${k.emoji}</span><b>${esc(k.titulo)}</b><span>${esc(k.detalle)} · ${ids.length} productos</span><span class="kit-precio">${pesos(total)}</span></button>`;
  }).join('');
}

function pintarCatalogo() {
  pintarKits();
  const q = $('#buscar').value.trim().toLowerCase();
  const ofs = ofertas(cat);
  $('#ofertas').innerHTML = ofs.map(p => tarjeta(p, cantDe(p.id))).join('');
  $('#cuantasOfertas').textContent = `${ofs.length} productos`;
  $('#pmPromos').innerHTML = ofs.slice(0, 3).map((p, i) => `<li style="--i:${i}"><span>${esc(p.nombre)}</span><b>${pesos(p.oferta.precio)}</b><small>antes ${pesos(p.precio)}</small></li>`).join('');
  $('#chips').innerHTML = ['', ...CATEGORIAS].map(c => `<button class="chip" type="button" data-cat="${c}" aria-pressed="${c === categoria}">${c || 'Todo'}</button>`).join('');
  const lista = visibles(cat).filter(p => (!categoria || p.cat === categoria) && (!q || p.nombre.toLowerCase().includes(q)));
  $('#grilla').innerHTML = lista.map(p => tarjeta(p, cantDe(p.id))).join('');
  $('#sinResultados').hidden = lista.length > 0;
}

function datosForm() {
  const f = new FormData($('#datos'));
  const fr = $('#franja');
  return { lineas: lineasValidas(), franja: fr.value ? fr.selectedOptions[0].textContent : '', entrega: f.get('entrega'), direccion: f.get('direccion'), reemplazo: f.get('reemplazo'), pago: f.get('pago'), nombre: f.get('nombre'), celular: f.get('celular'), promos: f.has('promos') };
}

function pintarCarrito() {
  const t = totales(lineasValidas(), mapa);
  pintarBonus();
  $('#lineas').innerHTML = carrito.length ? carrito.map(l => {
    const p = mapa[l.id];
    if (!p) return '';
    return `<div class="linea">${foto(p, 'em')}<div class="info"><b>${esc(p.nombre)}</b>${p.activo ? (p.porKg ? 'aprox. ' : '') + pesos(precioFinal(p) * l.cant) : '<span class="tag-oferta">Sin stock hoy</span>'}</div>${control(p, l.cant)}</div>`;
  }).join('') : '<p class="muted vacio">Todavía no agregaste nada. Mirá las ofertas 👆</p>';
  const cfg = leer().config;
  const estimado = hayPeso(lineasValidas(), mapa);
  const c = ticketDe(datosForm()), ver = totalALaVista();
  $('#total').hidden = !ver;
  $('#calcular').hidden = ver || !lineasValidas().length;
  $('#calcular').textContent = calculado ? 'Recalcular el total' : 'Calcular el total';
  $('#total').innerHTML = `<span>${estimado ? 'Total estimado' : 'Total'}${estimado ? `<small class="por-peso">${AVISO_PESO}</small>` : ''}${t.ahorro > 0 ? `<small>Ahorrás ${pesos(t.ahorro)} en ofertas</small>` : ''}${c.premio ? `<small>Tu bonus: ${esc(c.premio.nombre)} ${textoPct(c.premio.pct)} −${pesos(c.premio.descuento)}</small>` : ''}${c.descuento ? `<small>Pagando en efectivo: −${pesos(c.descuento)} (${cfg.descuentoEfectivo} %)</small>` : ''}</span><span>${estimado ? '≈ ' : ''}${pesos(c.total)}</span>`;
  const ol = carrito.length ? olvidos(carrito.map(x => x.id), mapa) : [];
  $('#olvido').hidden = !ol.length;
  $('#olvidoLista').innerHTML = ol.map(s => miniTarjeta(s, mapa[s.id])).join('');
  $('#abrirCarrito').hidden = !carrito.length;
  $('#barraCant').textContent = t.unidades;
  actualizarEnvio();
}

function pintarBonus() {
  const b = bonusCompra(lineasValidas(), mapa, leer().premios), caja = $('#bonus');
  caja.hidden = !b;
  $('#barraBonus').textContent = b ? '🎁 Tenés un bonus' : '';
  if (!b) { bonusVisto = ''; return; }
  const que = b.ids.map(id => mapa[id].nombre).join(' o '), monto = `Compraste más de ${pesos(b.desde)}${b.grupo ? ` en ${b.grupo}` : ''}`;
  caja.innerHTML = `<b>${esc(monto)}: ¡tenés un bonus!</b><span>${esc(que)} ${textoPct(b.pct)}.${b.estado === 'ganado' ? ' Ya está en tu pedido.' : ''}</span>`
    + (b.estado === 'elegir' ? b.ids.slice(0, 3).map(id => `<button class="btn" type="button" data-accion="mas" data-id="${esc(id)}">Agregar ${esc(mapa[id].nombre)} ${textoPct(b.pct)}</button>`).join('') : '');
  const marca = `${b.regla}/${b.pct}`;
  if (marca !== bonusVisto) { bonusVisto = marca; if (listo) { toast(`${monto}. ¡Tenés un bonus!`); medir('bonus_alcanzado', { bonus: b.regla, pct: b.pct }); } }
}
let listo = false; // al abrir la página con el carrito ya cargado no se repite el aviso

function actualizarEnvio() {
  const d = datosForm();
  $('#campoDir').hidden = d.entrega !== 'envio';
  $('#campoFranja').hidden = d.entrega !== 'retiro';
  const falta = loQueFalta(d), toma = pedidosAhora();
  $('#sinPedidos').hidden = toma.abierto;
  $('#sinPedidosTexto').textContent = toma.texto;
  const btn = $('#enviar');
  btn.setAttribute('aria-disabled', String(falta.length > 0 || !toma.abierto));
  const cfg = leer().config;
  btn.href = falta.length || !toma.abierto ? '#' : linkWhatsApp(cfg.whatsapp || WA_COMERCIO, mensajePedido({ ...d, numero: NUBE ? undefined : leer().proximo }, mapa, cfg, premioDe(d.lineas)));
  $('#aliasInfo').hidden = d.pago !== 'transferencia' || !cfg.alias;
  $('#aliasInfo').textContent = cfg.alias ? `Alias para transferir: ${cfg.alias}${cfg.titular ? ' · ' + cfg.titular : ''}. ${hayPeso(d.lineas, mapa) ? 'Transferí cuando te confirmemos el total final.' : 'Lo vas a tener también en el mensaje.'}` : '';
  $('#falta').textContent = !toma.abierto ? '' : falta.length ? 'Para enviar falta: ' + falta.map(x => NOMBRES_FALTA[x]).join(', ') + '.' : 'Se abre WhatsApp con el pedido armado: sólo tocás enviar.';
}

const loQueFalta = d => [...faltaParaEnviar(d), ...(d.lineas.length && !totalALaVista() ? ['total'] : [])];

function pintar() { pintarCatalogo(); pintarCarrito(); }

// Eventos
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-accion]');
  if (b && b.dataset.sugerido) aceptada(b.dataset.id);
  if (b) sumar(b.dataset.id, b.dataset.accion === 'mas' ? 1 : -1);
  const k = ev.target.closest('[data-kit]');
  if (k) {
    const kit = KITS.find(x => x.id === k.dataset.kit);
    const antes = carrito.length;
    carrito = agregarKit(carrito, kit.ids, id => mapa[id]?.activo);
    guardarCarrito(); pintar();
    toast(`Sumamos ${carrito.length - antes} productos. Podés quitar lo que no quieras.`);
  }
  const c = ev.target.closest('[data-cat]');
  if (c) { categoria = c.dataset.cat; pintarCatalogo(); }
});
$('#buscar').addEventListener('input', pintarCatalogo);
$('#datos').addEventListener('input', actualizarEnvio);
$('#datos').addEventListener('change', pintarCarrito);
$('#calcular').addEventListener('click', () => { calculado = huella(); pintarCarrito(); const d = datosForm(); medir('begin_checkout', { currency: 'ARS', value: ticketDe(d).total, items: itemsGA(d.lineas, mapa) }); $('#total').scrollIntoView({ block: 'nearest' }); });
$('#cerrarSug').addEventListener('click', () => { $('#hojaSug').hidden = true; });
// La hoja de sugerencias no estorba: se va sola si el cliente sigue bajando o toca afuera.
let scrollAlMostrar = 0;
new MutationObserver(() => { if (!$('#hojaSug').hidden) scrollAlMostrar = scrollY; }).observe($('#hojaSug'), { attributes: true, attributeFilter: ['hidden'] });
addEventListener('scroll', () => { if (!$('#hojaSug').hidden && Math.abs(scrollY - scrollAlMostrar) > 250) $('#hojaSug').hidden = true; }, { passive: true });
document.addEventListener('pointerdown', ev => {
  if (!$('#hojaSug').hidden && !ev.target.closest('#hojaSug, [data-accion]')) $('#hojaSug').hidden = true;
});
$('#abrirCarrito').addEventListener('click', () => { $('#carrito').classList.add('abierto'); medir('view_cart'); $('#hojaSug').hidden = true; $('#cerrarCarrito').focus(); });
$('#cerrarCarrito').addEventListener('click', () => { $('#carrito').classList.remove('abierto'); $('#abrirCarrito').focus(); });
addEventListener('keydown', ev => { if (ev.key === 'Escape') { $('#carrito').classList.remove('abierto'); $('#hojaSug').hidden = true; } });

let enviando = false;
// El mismo pedido lleva el mismo uid hasta que vuelve con número: reintentar no lo duplica, ni recargando la página.
function uidDe(d) {
  const que = JSON.stringify(d);
  let g = null; try { g = JSON.parse(sessionStorage.getItem('wallas-envio')); } catch { /* primero */ }
  if (g?.que !== que) sessionStorage.setItem('wallas-envio', JSON.stringify(g = { que, uid: crypto.randomUUID() }));
  return g.uid;
}
async function enviarALaNube(d) {
  if (enviando) return;
  enviando = true;
  const uid = uidDe(d);
  const q = new URLSearchParams(location.search);
  const ventana = q.has('sinwa') ? null : open('', '_blank'); // se abre en el toque: después de esperar, el celular la bloquearía
  $('#falta').textContent = 'Enviando el pedido…';
  const r = await enviarPedido({ ...d, uid, mostrado: ticketDe(d).total, prueba: q.has('hora') });
  enviando = false;
  if (r.error) { ventana?.close(); $('#falta').textContent = r.error; return; }
  const cfg = leer().config, url = linkWhatsApp(cfg.whatsapp || WA_COMERCIO, mensajePedido({ ...d, numero: r.numero, codigo: uid.slice(0, 4).toUpperCase() }, mapa, cfg, premioDe(d.lineas)));
  if (r.numero) sessionStorage.removeItem('wallas-envio');
  confirmado(d, r.numero);
  if (ventana) { ventana.opener = null; ventana.location.href = url; } else if (!q.has('sinwa')) location.href = url;
}

$('#enviar').addEventListener('click', ev => {
  const d = datosForm();
  if (!pedidosAhora().abierto || loQueFalta(d).length) { ev.preventDefault(); return; }
  if (NUBE) { ev.preventDefault(); enviarALaNube(d); return; }
  let numero;
  cambiar(e => { numero = e.proximo++; e.pedidos.unshift({ ...d, ticket: ticketDe(d), numero, estado: 'nuevo', hora: ahora() }); });
  confirmado(d, numero);
  // En el mockup no hace falta abrir WhatsApp de verdad.
  if (new URLSearchParams(location.search).has('sinwa')) ev.preventDefault();
});

function confirmado(d, numero) {
  medir('purchase', { transaction_id: numero ? String(numero) : 'sin-numero-' + Date.now().toString(36), currency: 'ARS', value: ticketDe(d).total, medio: d.pago, entrega: d.entrega, items: itemsGA(d.lineas, mapa) });
  localStorage.setItem('wallace-ultimo', JSON.stringify(carrito));
  $('#burbujaListo').textContent = mensajeListo({ ...d, numero }, leer().config);
  $('#codigoRetiro').innerHTML = !numero ? '<span>No hubo señal</span><b>Mandá el WhatsApp</b><small>Con ese mensaje tu pedido llega igual. El número te lo pasamos ahí.</small>' : d.entrega === 'retiro' ? `<span>Tu número de retiro</span><b>#${numero}</b><small>${esc(d.franja)}</small>` : `<span>Pedido</span><b>#${numero}</b><small>Te avisamos cuando sale</small>`;
  $('#datos').hidden = true;
  $('#enviado').hidden = false;
}
$('#nuevo').addEventListener('click', () => {
  carrito = []; calculado = ''; guardarCarrito();
  $('#datos').hidden = false; $('#enviado').hidden = true;
  pintar(); revisarRepetir();
});

function revisarRepetir() {
  const ultimo = JSON.parse(localStorage.getItem('wallace-ultimo') || 'null');
  $('#repetir').hidden = !(ultimo && ultimo.length);
}
$('#repetir').addEventListener('click', () => {
  const ultimo = JSON.parse(localStorage.getItem('wallace-ultimo') || '[]');
  for (const l of ultimo) if (mapa[l.id]?.activo && !cantDe(l.id)) carrito.push({ ...l });
  guardarCarrito(); pintar(); toast('Cargamos tu último pedido');
});

// Cambios en vivo desde el panel (activar/desactivar, ofertas)
escuchar(() => { cat = catalogo(); mapa = porId(cat); pintarFranjas(); pintar(); pintarContacto(); });

function pintarContacto() {
  const cfg = leer().config;
  $('#efectivoLabel').textContent = cfg.descuentoEfectivo ? `Efectivo (${cfg.descuentoEfectivo} % menos)` : 'Efectivo';
  $('#contacto').innerHTML = [cfg.horario && esc(cfg.horario), cfg.reclamos && `Reclamos: <a href="tel:${esc(cfg.reclamos.replace(/[^\d+]/g, ''))}">${esc(cfg.reclamos)}</a>`].filter(Boolean).join('<br>');
}
pintarContacto();

// Hora simulada para la demo y el video: tienda.html?hora=11:40 (y &dia=3 para domingo)
function ahoraDemo() {
  const q = new URLSearchParams(location.search), d = new Date();
  if (q.get('dia')) { const dia = Number(q.get('dia')); d.setDate(d.getDate() + ((dia - d.getDay() + 7) % 7)); }
  if (q.get('hora')) { const [h, m] = q.get('hora').split(':').map(Number); d.setHours(h, m || 0, 0, 0); }
  return d;
}
function pedidosAhora() { return tomaPedidos(ahoraDemo(), leer().config.turnos || HORARIO_WALLAS); }
// Con la tienda abierta un rato largo, las horas que ya pasaron se van solas.
setInterval(() => { pintarFranjas(); actualizarEnvio(); }, 60000);
function pintarFranjas() {
  const turnos = leer().config.turnos || HORARIO_WALLAS;
  const sel = $('#franja'), previa = sel.value;
  sel.innerHTML = '<option value="">Elegí la hora</option>' + franjasDelDia(ahoraDemo(), turnos).map(f => `<option value="${f.id}">${f.texto}</option>`).join('');
  if ([...sel.options].some(o => o.value === previa)) sel.value = previa;
  const corte = (turnos.semana || []).length > 1 ? `De ${turnos.semana[0][1]} a ${turnos.semana[1][0]} h el súper cierra: elegí antes o después.` : '';
  $('#franjaNota').textContent = ['Te avisamos por WhatsApp cuando está listo.', corte].filter(Boolean).join(' ');
}
pintarFranjas();
revisarRepetir();
pintar();
listo = true;
$('#avisoMedicion').hidden = !midiendo;

// Portada: mientras bajás, la foto se acerca y las promos entran. Sólo transform (no mueve el layout).
(function portadaQueSeMueve() {
  const sec = $('#portadaMov');
  if (!sec) return;
  const alto = () => document.documentElement.style.setProperty('--cab-h', getComputedStyle($('.cab')).position === 'sticky' ? $('.cab').offsetHeight + 'px' : '0px');
  alto(); addEventListener('resize', alto);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let pedido = false;
  const mover = () => {
    pedido = false;
    const r = sec.getBoundingClientRect(), recorrido = Math.max(1, r.height - innerHeight * 0.6);
    sec.style.setProperty('--p', Math.min(1, Math.max(0, -r.top / recorrido)).toFixed(3));
  };
  addEventListener('scroll', () => { if (!pedido) { pedido = true; requestAnimationFrame(mover); } }, { passive: true });
  mover();
})();
